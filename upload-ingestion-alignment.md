# Upload Pipeline Alignment

This document outlines the frozen official upload ingestion pipeline flow for Universal Robot Management Portal documents and media files. It details how the existing REST upload services will transition to a background queue system (using BullMQ) to feed into the vector indexing and AI ingestion pipeline.

---

## 1. The Official Upload Ingestion Flow

To allow scalability when processing large document volumes, training videos, and PDF manuals, file uploads are processed asynchronously. The pipeline flow is frozen as follows:

```
+------------------+     +--------------------+     +------------------------+
|    Upload API    | --> | Knowledge Service  | --> |      BullMQ Job        |
|  (Multer disk)   |     | (Metadata Entry)   |     | (Queue: 'knowledge')   |
+------------------+     +--------------------+     +------------------------+
                                                                |
                                                                v
+------------------+     +--------------------+     +------------------------+
|  Vector Indexing | <-- | Ingestion Pipeline | <-- |      BullMQ Worker     |
| (Qdrant/Pinecone)|     | (Chunking & Embed) |     |  (Background Processor)|
+------------------+     +--------------------+     +------------------------+
```

1.  **Upload API (REST)**: Client uploads a PDF, TXT, or Video using `POST /api/robots/:id/knowledge`. Multer captures the multipart stream and saves the file to disk in `/uploads/knowledge`.
2.  **Knowledge Service**: Creates a MongoDB metadata entry in the `KnowledgeBase` collection with status set to `'processing'`.
3.  **BullMQ Job Dispatch**: A BullMQ job is dispatched containing the database record ID, file type, robot ID, and absolute disk filepath.
4.  **Ingestion Pipeline**: The background worker picks up the job:
    *   **PDFs**: Extracts text and metadata structure from the document.
    *   **TXTs**: Reads raw characters directly.
    *   **Videos**: (Future) Runs speech-to-text transcripts or visual frame extraction.
5.  **Chunking & Embedding**: Text is chunked with page/paragraph overlaps, and translated into high-dimensional vector embeddings using an LLM API (e.g. OpenAI, Claude, or local sentence-transformers).
6.  **Vector Indexing**: The embeddings are written to a Vector database, mapped directly to the parent robot UUID to construct the robot's local RAG (Retrieval-Augmented Generation) knowledge base.
7.  **Finalize**: Updates MongoDB status to `'completed'` and notifies the client via WebSocket rooms.

---

## 2. Transition Plan & Code Integration Points

To implement this without breaking the existing REST API or deleting files prematurely, the following modifications will be made during the execution phase:

### 2.1. Knowledge Controller (`knowledge.controller.js`)
*   **Current State**: Synchronously parses the file, extracts text for `.txt` files in the service layer, saves it to MongoDB, and returns a response.
*   **Proposed Modification**: Keep the path validation and Multer middleware. Upon successful validation, register the metadata entry and return a `202 Accepted` response with the processing ID. Do not read or parse file contents synchronously in the API thread.

### 2.2. Knowledge Service (`knowledge.service.js`)
*   **Current State**: Synchronously unlinks TXT files and reads content.
*   **Proposed Modification**:
    *   Initialize a Mongoose schema status attribute (`status: 'processing' | 'completed' | 'failed'`).
    *   Initialize BullMQ connection and export a `knowledgeQueue` handle.
    *   Add a job `knowledge-process` to the queue containing payload parameters.

### 2.3. Ingestion Worker (`src/workers/ingestion.worker.js`)
*   **Responsibilities**:
    *   Connect to Redis as the backend for BullMQ.
    *   Process file parsing asynchronously.
    *   Delete the temporary local files from `/uploads/knowledge` only *after* vector indexing succeeds to ensure reliability.
    *   Update MongoDB status and trigger an internal event to notify the user.

---

## 3. Queue Architecture Specifications

*   **Redis Host**: Parsed from environment configuration (`REDIS_URL`).
*   **Queue Name**: `knowledge-ingestion`
*   **Job Concurrency**: 2 (to prevent high memory consumption during text extraction and embedding generation).
*   **Error Handling**: Retry policy with exponential backoff (3 attempts, 5s initial delay).
*   **Storage Management**: If processing fails, keep the file on disk under a quarantined directory for analysis. If it succeeds, delete the file immediately.
