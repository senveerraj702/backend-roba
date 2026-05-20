# Robot Control Platform - Architecture & Conventions

## 1. Naming Conventions

### Folder Naming
- Use lowercase with hyphens for directories: `face-vault`, `ai-providers`.
- Core layers should be singular: `api`, `service`, `model`, `provider`.

### File Naming
- Types and Schemas: `[entity].ts` (e.g., `ai.ts`, `user.ts`).
- Services: `[name].service.ts` (e.g., `ai.service.ts`).
- Controllers: `[name].controller.ts`.
- Routes: `[name].routes.ts`.
- Middleware: `[name].middleware.ts`.

### Code Naming
- **Interfaces/Types**: PascalCase (e.g., `AIProvider`, `LLMConfig`).
- **Variables/Functions**: camelCase.
- **Constants/Enums**: UPPER_SNAKE_CASE.
- **Classes**: PascalCase.

### Event Naming
- **WebSocket Events**: `CATEGORY_ACTION_STATUS` (e.g., `AI_STREAM_START`, `INTEGRATION_SYNC_COMPLETE`).

## 2. Scalability Architecture

### Modular Service Separation
Each major feature is isolated into its own directory under `src/`. For example, `face-vault` contains its own logic, models (if specific), and services. This allows for:
- Independent testing.
- Easy migration to microservices if needed.
- Clear ownership of code.

### Plugin Architecture for Providers
AI providers and External Integrations use an Interface-based approach. Adding a new LLM provider only requires implementing the `AIProvider` interface and registering it in the orchestrator.

### Queue & Worker System
Long-running tasks (embedding generation, large file processing, batch integration sync) are pushed to a Redis-backed queue (e.g., BullMQ). Workers pick up these jobs, ensuring the main API thread remains responsive for real-time robot commands.

### Horizontal Scaling Strategy
- **Stateless API**: All session data is in Redis/DB, allowing multiple API instances.
- **WebSocket Scaling**: Use a Redis adapter for Socket.io to sync events across multiple instances.
- **Vector DB**: Pinecone/Weaviate are managed services that scale independently.

## 3. Security Architecture

### Credential Management
- Sensitive keys are never hardcoded; they are managed via `src/config/env.ts` which validates them at startup.
- Production uses secrets management (e.g., AWS Secrets Manager, HashiCorp Vault).

### OAuth & Token Handling
- Integration tokens are encrypted at rest using AES-256-GCM.
- Scoped permissions are used for all third-party integrations (e.g., Gmail read-only).

### API & WebSocket Security
- All endpoints use JWT-based authentication.
- Helmet.js for security headers.
- Rate limiting on AI and Integration endpoints.
- WebSocket connections are authenticated during the handshake.

### Data Validation
- Every input (API request or WebSocket event) is validated using Zod schemas before processing.

## 4. AI Provider System

### Lifecycle & Flow
1. **Request**: Client sends a message via REST or WebSocket.
2. **Orchestration**: `AIOrchestrator` receives the message, retrieves the conversation context, and selects the configured provider.
3. **Provider Execution**: 
   - `AIProviderFactory` returns a singleton instance of `OpenAIProvider` or `ClaudeProvider`.
   - The provider maps the internal `Message` format to the specific SDK format.
4. **Error Handling**: Any SDK errors are caught and mapped to internal `AIProviderError` types.
5. **Response**: 
   - **Standard**: A unified `AIResponse` is returned.
   - **Streaming**: An `AsyncIterable` yields content chunks in real-time, which are then piped to WebSocket events.

### Dynamic Switching
The `AIOrchestrator` allows runtime switching of providers. This is crucial for:
- Falling back to a secondary provider if the primary is down.
- Using cheaper models for routine tasks and premium models for complex reasoning.
- A/B testing different models on the fly.

## 5. Memory System

### Layers of Memory
1. **Short-Term (Conversation History)**: Managed by `ConversationService`. Keeps the last N messages for immediate context.
2. **Medium-Term (Summarization)**: Long conversations are summarized to preserve key facts while saving tokens.
3. **Long-Term (Semantic Vector Memory)**: Managed by `VectorService`. Encodes messages and documents into embeddings for retrieval-augmented generation (RAG).

### Retrieval Pipeline (RAG)
When a message is received:
1. The user's query is converted to an embedding.
2. `VectorService` searches the vector database for semantically similar historical messages or documents.
3. `RetrievalService` ranks and injects these "memories" into the AI's system prompt as additional context.
4. The AI generates a response informed by both the immediate history and long-term memories.

### Scalability
- **Repository Pattern**: Persistence is decoupled via `IConversationRepository`, allowing for seamless switching from in-memory to PostgreSQL/MongoDB.
- **Async Indexing**: New messages are indexed into the vector database asynchronously to avoid blocking the real-time response loop.

## 6. Knowledge Ingestion Pipeline

### Upload Lifecycle
1. **Upload**: User uploads a document (PDF, TXT, MD) via the `/api/uploads` endpoint.
2. **Validation**: `UploadService` validates file type and size.
3. **Queueing**: The file metadata and path are pushed to the `ingestion-queue` via `QueueService` (BullMQ).
4. **Processing**: `IngestionWorker` picks up the job.
5. **Extraction**: `DocumentProcessorService` extracts raw text and metadata from the document.
6. **Chunking**: Text is split into overlapping chunks for optimal semantic search.
7. **Embedding & Indexing**: Each chunk is converted to an embedding and stored in the `VectorService` with source metadata.

### Scalability
- **Worker Isolation**: The `IngestionWorker` can run on separate dedicated hardware to handle high-volume document processing without impacting API latency.
- **Retry Mechanism**: Failed ingestions are automatically retried with exponential backoff.
- **Multi-Format Support**: The processing pipeline is modular, allowing for new format extractors (e.g., Word, Excel) to be added without changing the core workflow.

## 8. Real-time WebSocket Bridge

### Scalable Gateway Architecture
- **Distributed Events**: Uses the `@socket.io/redis-adapter` to synchronize events across multiple API instances, enabling horizontal scaling.
- **Secure Handshake**: Every WebSocket connection is authenticated using JWT during the handshake phase, ensuring only authorized users/robots can connect.
- **Room-Based Routing**: Clients are organized into rooms (e.g., `user:[id]`, `robot:[id]`), allowing for targeted event propagation without unnecessary broadcasting.

### AI Streaming & Telemetry
- **Token-by-Token Streaming**: AI responses are piped directly from the `AIOrchestrator` to the client's WebSocket, providing a "live typing" experience.
- **Bi-directional Telemetry**: Robots stream live status updates (battery, position, sensors) to the server, which are then broadcast to all connected dashboard instances in real-time.
- **Integration & Ingestion Feedback**: Background tasks (Gmail sync, PDF ingestion) emit progress events, allowing the frontend to show live status indicators (e.g., "Indexing 50%...").

### Event-Driven Reliability
- **Central Event Registry**: All events are strictly typed in `src/models/events.ts`, ensuring contract consistency between backend and frontend.
- **Global Socket Service**: A singleton `SocketService` allows any part of the application (Services, Workers, Controllers) to emit real-time notifications with a single line of code.


## 7. Integration Hub System

### Security-First Design
- **Encrypted Token Storage**: All OAuth tokens (Access & Refresh) are encrypted at rest using AES-256-GCM before being persisted in the database.
- **Provider Abstraction**: Third-party services are integrated via a unified `BaseIntegration` interface, ensuring consistent error handling and sync cycles.

### Automated Knowledge Sync
1. **Connection**: User authenticates via OAuth 2.0.
2. **Synchronization**: `SyncService` coordinates periodic background syncs via the `sync-queue`.
3. **Semantic Indexing**: Synced content (e.g., email summaries, calendar events) is automatically pushed to the `VectorService` to be included in the robot's long-term memory.
4. **Real-time Notifications**: New incoming messages (WhatsApp, Gmail) trigger WebSocket events to the dashboard and the robot's active control session.

### Horizontal Scalability
- **Worker Isolation**: The `SyncWorker` runs independently, allowing the platform to manage thousands of integration syncs without impacting the performance of the real-time AI orchestrator.




