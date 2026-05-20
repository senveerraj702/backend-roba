# Robot Management Portal - API Documentation

This document describes all the REST endpoints, WebSocket event flows, and WebRTC signaling events for the Robot Management Portal backend.

---

## Table of Contents
1. [Authentication APIs](#1-authentication-apis)
2. [Robot Management APIs](#2-robot-management-apis)
3. [Integration Hub APIs](#3-integration-hub-apis)
4. [Face Vault APIs](#4-face-vault-apis)
5. [Knowledge Base APIs](#5-knowledge-base-apis)
6. [Realtime Events (Socket.IO)](#6-realtime-events-socketio)
7. [WebRTC Signaling Events](#7-webrtc-signaling-events)

---

## 1. Authentication APIs

### Register User
Creates a new user account and returns access and refresh JWT tokens.

* **Method + URL**: `POST /api/auth/register`
* **Auth Required**: No
* **Headers**:
  * `Content-Type: application/json`
* **Request Body**:
  ```json
  {
    "email": "user@example.com",
    "password": "password123",
    "name": "Jane Doe"
  }
  ```
* **Response (201 Created)**:
  ```json
  {
    "user": {
      "id": "123e4567-e89b-12d3-a456-426614174000",
      "email": "user@example.com",
      "name": "Jane Doe",
      "is_verified": false
    },
    "tokens": {
      "access": {
        "token": "eyJhbGciOiJIUzI1NiIsIn...",
        "expires": "2026-05-20T10:19:18.000Z"
      },
      "refresh": {
        "token": "eyJhbGciOiJIUzI1NiIsIn...",
        "expires": "2026-06-19T09:49:18.000Z"
      }
    }
  }
  ```

---

### Login (Email + Password)
Authenticates user using email and password.

* **Method + URL**: `POST /api/auth/login`
* **Auth Required**: No
* **Headers**:
  * `Content-Type: application/json`
* **Request Body**:
  ```json
  {
    "email": "user@example.com",
    "password": "password123"
  }
  ```
* **Response (200 OK)**:
  ```json
  {
    "user": {
      "id": "123e4567-e89b-12d3-a456-426614174000",
      "email": "user@example.com",
      "name": "Jane Doe",
      "is_verified": false
    },
    "tokens": {
      "access": {
        "token": "eyJhbGciOiJIUzI1NiIsIn...",
        "expires": "2026-05-20T10:19:18.000Z"
      },
      "refresh": {
        "token": "eyJhbGciOiJIUzI1NiIsIn...",
        "expires": "2026-06-19T09:49:18.000Z"
      }
    }
  }
  ```

---

### Login (Request OTP)
Generates and sends a 6-digit OTP code to the user's email address.

* **Method + URL**: `POST /api/auth/otp/request`
* **Auth Required**: No
* **Headers**:
  * `Content-Type: application/json`
* **Request Body**:
  ```json
  {
    "email": "user@example.com"
  }
  ```
* **Response (204 No Content)**: Empty body.

---

### Login (Verify OTP)
Verifies the OTP code sent to the email and returns authentication tokens.

* **Method + URL**: `POST /api/auth/otp/verify`
* **Auth Required**: No
* **Headers**:
  * `Content-Type: application/json`
* **Request Body**:
  ```json
  {
    "email": "user@example.com",
    "code": "123456"
  }
  ```
* **Response (200 OK)**:
  ```json
  {
    "user": {
      "id": "123e4567-e89b-12d3-a456-426614174000",
      "email": "user@example.com",
      "name": "Jane Doe",
      "is_verified": true
    },
    "tokens": {
      "access": {
        "token": "eyJhbGciOiJIUzI1NiIsIn...",
        "expires": "2026-05-20T10:19:18.000Z"
      },
      "refresh": {
        "token": "eyJhbGciOiJIUzI1NiIsIn...",
        "expires": "2026-06-19T09:49:18.000Z"
      }
    }
  }
  ```

---

### Refresh Tokens
Generates a new set of access and refresh tokens using a valid refresh token.

* **Method + URL**: `POST /api/auth/refresh-tokens`
* **Auth Required**: No
* **Headers**:
  * `Content-Type: application/json`
* **Request Body**:
  ```json
  {
    "refreshToken": "eyJhbGciOiJIUzI1NiIsIn..."
  }
  ```
* **Response (200 OK)**:
  ```json
  {
    "access": {
      "token": "eyJhbGciOiJIUzI1NiIsIn...",
      "expires": "2026-05-20T10:19:18.000Z"
    },
    "refresh": {
      "token": "eyJhbGciOiJIUzI1NiIsIn...",
      "expires": "2026-06-19T09:49:18.000Z"
    }
  }
  ```

---

### Logout
Invalidates the active refresh token.

* **Method + URL**: `POST /api/auth/logout`
* **Auth Required**: No
* **Headers**:
  * `Content-Type: application/json`
* **Request Body**:
  ```json
  {
    "refreshToken": "eyJhbGciOiJIUzI1NiIsIn..."
  }
  ```
* **Response (204 No Content)**: Empty body.

---

### Get Current User Profile
Retrieves the profile details of the authenticated user.

* **Method + URL**: `GET /api/auth/me`
* **Auth Required**: Yes
* **Headers**:
  * `Authorization: Bearer <access_token>`
* **Response (200 OK)**:
  ```json
  {
    "id": "123e4567-e89b-12d3-a456-426614174000",
    "email": "user@example.com",
    "name": "Jane Doe",
    "is_verified": true
  }
  ```

---

## 2. Robot Management APIs

### Create/Register Robot
Registers a new robot into the portal.

* **Method + URL**: `POST /api/robots`
* **Auth Required**: Yes
* **Headers**:
  * `Authorization: Bearer <access_token>`
  * `Content-Type: application/json`
* **Request Body**:
  ```json
  {
    "name": "Terminator-T800",
    "type": "humanoid"
  }
  ```
* **Response (201 Created)**:
  ```json
  {
    "id": "876e5432-d98b-21d3-b456-426614174999",
    "name": "Terminator-T800",
    "type": "humanoid",
    "status": "registered",
    "owner_id": null,
    "created_at": "2026-05-20T09:49:18.000Z",
    "updated_at": "2026-05-20T09:49:18.000Z"
  }
  ```

---

### Get All Robots
Retrieves list of all registered robots.

* **Method + URL**: `GET /api/robots`
* **Auth Required**: Yes
* **Headers**:
  * `Authorization: Bearer <access_token>`
* **Response (200 OK)**:
  ```json
  [
    {
      "id": "876e5432-d98b-21d3-b456-426614174999",
      "name": "Terminator-T800",
      "type": "humanoid",
      "status": "registered",
      "owner_id": null,
      "created_at": "2026-05-20T09:49:18.000Z",
      "updated_at": "2026-05-20T09:49:18.000Z"
    }
  ]
  ```

---

### Get Robot By ID
Retrieves details of a specific robot by its UUID.

* **Method + URL**: `GET /api/robots/:id`
* **Auth Required**: Yes
* **Headers**:
  * `Authorization: Bearer <access_token>`
* **Response (200 OK)**:
  ```json
  {
    "id": "876e5432-d98b-21d3-b456-426614174999",
    "name": "Terminator-T800",
    "type": "humanoid",
    "status": "registered",
    "owner_id": null,
    "created_at": "2026-05-20T09:49:18.000Z",
    "updated_at": "2026-05-20T09:49:18.000Z"
  }
  ```

---

### Send Command to Robot
Dispatches a control command (e.g. movement, camera pans) to the robot.

* **Method + URL**: `POST /api/robots/:id/command`
* **Auth Required**: Yes
* **Headers**:
  * `Authorization: Bearer <access_token>`
  * `Content-Type: application/json`
* **Request Body**:
  ```json
  {
    "commandType": "move",
    "payload": {
      "x": 5.0,
      "y": -2.5,
      "speed": 1.2
    }
  }
  ```
* **Response (200 OK)**:
  ```json
  {
    "success": true,
    "result": {
      "status": "queued",
      "commandId": "cmd_987654"
    }
  }
  ```

---

## 3. Integration Hub APIs

### Connect Integration
Connects or updates a third-party channel config. Supported types: `whatsapp`, `google-calendar`, `google-drive`, `dropbox`, `gmail`.

* **Method + URL**: `POST /api/integrations/:type/connect`
* **Auth Required**: Yes
* **Headers**:
  * `Authorization: Bearer <access_token>`
  * `Content-Type: application/json`
* **Request Body**:
  ```json
  {
    "config": {
      "apiKey": "whatsapp_secure_token",
      "sandbox": true
    }
  }
  ```
* **Response (200 OK)**:
  ```json
  {
    "_id": "60c72b2f9b1d8a2b4c8d9e3f",
    "userId": "123e4567-e89b-12d3-a456-426614174000",
    "type": "whatsapp",
    "config": {
      "apiKey": "whatsapp_secure_token",
      "sandbox": true
    },
    "active": true
  }
  ```

---

### Disconnect Integration
Deactivates an active integration config.

* **Method + URL**: `DELETE /api/integrations/:type/disconnect`
* **Auth Required**: Yes
* **Headers**:
  * `Authorization: Bearer <access_token>`
* **Response (200 OK)**:
  ```json
  {
    "_id": "60c72b2f9b1d8a2b4c8d9e3f",
    "userId": "123e4567-e89b-12d3-a456-426614174000",
    "type": "whatsapp",
    "config": {
      "apiKey": "whatsapp_secure_token",
      "sandbox": true
    },
    "active": false
  }
  ```

---

### List Integrations
Lists all active integrations for the authenticated user.

* **Method + URL**: `GET /api/integrations`
* **Auth Required**: Yes
* **Headers**:
  * `Authorization: Bearer <access_token>`
* **Response (200 OK)**:
  ```json
  [
    {
      "_id": "60c72b2f9b1d8a2b4c8d9e3f",
      "userId": "123e4567-e89b-12d3-a456-426614174000",
      "type": "whatsapp",
      "config": {
        "apiKey": "whatsapp_secure_token",
        "sandbox": true
      },
      "active": true
    }
  ]
  ```

---

## 4. Face Vault APIs

### Upload Face Photo
Uploads a profile picture and registers a person's metadata to a robot's biometric directory.

* **Method + URL**: `POST /api/robots/:id/faces`
* **Auth Required**: Yes
* **Headers**:
  * `Authorization: Bearer <access_token>`
  * `Content-Type: multipart/form-data`
* **Request Form-Data**:
  * `photo`: File (binary picture file)
  * `personName`: String (e.g. `"John Doe"`)
  * `confidence`: Number (e.g. `0.95`)
* **Response (201 Created)**:
  ```json
  {
    "_id": "60c72b2f9b1d8a2b4c8d9e4a",
    "robotId": "876e5432-d98b-21d3-b456-426614174999",
    "personName": "John Doe",
    "photoUrl": "/uploads/faces/1623812345000-987654321-photo.jpg",
    "confidence": 0.95,
    "lastSeen": "2026-05-20T09:49:18.000Z",
    "__v": 0
  }
  ```

---

### List Known Faces
Retrieves a list of all registered faces matching a specific robot.

* **Method + URL**: `GET /api/robots/:id/faces`
* **Auth Required**: Yes
* **Headers**:
  * `Authorization: Bearer <access_token>`
* **Response (200 OK)**:
  ```json
  [
    {
      "_id": "60c72b2f9b1d8a2b4c8d9e4a",
      "robotId": "876e5432-d98b-21d3-b456-426614174999",
      "personName": "John Doe",
      "photoUrl": "/uploads/faces/1623812345000-987654321-photo.jpg",
      "confidence": 0.95,
      "lastSeen": "2026-05-20T09:49:18.000Z",
      "__v": 0
    }
  ]
  ```

---

### Delete Face Photo
Removes a biometric registration, deleting metadata from the database and the image file from disk.

* **Method + URL**: `DELETE /api/robots/:id/faces/:faceId`
* **Auth Required**: Yes
* **Headers**:
  * `Authorization: Bearer <access_token>`
* **Response (200 OK)**:
  ```json
  {
    "message": "Face removed successfully",
    "face": {
      "_id": "60c72b2f9b1d8a2b4c8d9e4a",
      "robotId": "876e5432-d98b-21d3-b456-426614174999",
      "personName": "John Doe",
      "photoUrl": "/uploads/faces/1623812345000-987654321-photo.jpg",
      "confidence": 0.95,
      "lastSeen": "2026-05-20T09:49:18.000Z",
      "__v": 0
    }
  }
  ```

---

## 5. Knowledge Base APIs

### Upload Knowledge File
Uploads a text instruction file, PDF manual, or training video. 
* *Note:* If a `.txt` file is uploaded, the backend extracts the text content into the database and unlinks the file from disk immediately. PDF and videos are saved persistently on the server.

* **Method + URL**: `POST /api/robots/:id/knowledge`
* **Auth Required**: Yes
* **Headers**:
  * `Authorization: Bearer <access_token>`
  * `Content-Type: multipart/form-data`
* **Request Form-Data**:
  * `file`: File (binary PDF, text, or video)
* **Response (201 Created)**:
  ```json
  {
    "_id": "60c72b2f9b1d8a2b4c8d9e4b",
    "robotId": "876e5432-d98b-21d3-b456-426614174999",
    "type": "pdf",
    "filename": "instruction_manual.pdf",
    "content": "/uploads/knowledge/1623812345000-765432109-instruction_manual.pdf",
    "createdAt": "2026-05-20T09:49:18.000Z",
    "__v": 0
  }
  ```

---

### List Knowledge Files
Retrieves all knowledge entries registered for a robot.

* **Method + URL**: `GET /api/robots/:id/knowledge`
* **Auth Required**: Yes
* **Headers**:
  * `Authorization: Bearer <access_token>`
* **Response (200 OK)**:
  ```json
  [
    {
      "_id": "60c72b2f9b1d8a2b4c8d9e4b",
      "robotId": "876e5432-d98b-21d3-b456-426614174999",
      "type": "pdf",
      "filename": "instruction_manual.pdf",
      "content": "/uploads/knowledge/1623812345000-765432109-instruction_manual.pdf",
      "createdAt": "2026-05-20T09:49:18.000Z",
      "__v": 0
    }
  ]
  ```

---

### Delete Knowledge File
Removes the knowledge entry from the database and unlinks the file from disk (if PDF/video).

* **Method + URL**: `DELETE /api/robots/:id/knowledge/:fileId`
* **Auth Required**: Yes
* **Headers**:
  * `Authorization: Bearer <access_token>`
* **Response (200 OK)**:
  ```json
  {
    "message": "Knowledge file removed successfully",
    "knowledge": {
      "_id": "60c72b2f9b1d8a2b4c8d9e4b",
      "robotId": "876e5432-d98b-21d3-b456-426614174999",
      "type": "pdf",
      "filename": "instruction_manual.pdf",
      "content": "/uploads/knowledge/1623812345000-765432109-instruction_manual.pdf",
      "createdAt": "2026-05-20T09:49:18.000Z",
      "__v": 0
    }
  }
  ```

---

## 6. Realtime Events (Socket.IO)

Clients connect to Socket.IO for real-time telemetry updates and message queues.

### Connection Setup
To connect, pass the JWT access token in either `auth.token` parameters or the `Authorization` header during handshake.
* **Handshake Parameter Example**:
  ```javascript
  const socket = io("http://localhost:3000", {
    auth: {
      token: "Bearer <access_token>"
    }
  });
  ```

---

### Client-to-Server Events

#### subscribe:robot
Subscribes the client to events relating to a specific robot.
* **Payload**: `robotId` (String)
* **Action**: Joins room `robot:<robotId>`. Instantly emits `robot:state` event containing the last known status to the joining client.

#### unsubscribe:robot
Unsubscribes the client from a robot's events.
* **Payload**: `robotId` (String)
* **Action**: Leaves room `robot:<robotId>`.

#### command:send
Relays commands from client to event managers (MQTT broker bridging).
* **Payload**:
  ```json
  {
    "robotId": "876e5432-d98b-21d3-b456-426614174999",
    "commandPayload": {
      "commandType": "stop"
    }
  }
  ```

---

### Server-to-Client Events (Broadcasted to Room `robot:<robotId>`)

#### telemetry:update
Fires when the robot publishes sensor, GPS, or system metric payloads.
* **Payload**:
  ```json
  {
    "robotId": "876e5432-d98b-21d3-b456-426614174999",
    "data": {
      "battery": 87,
      "temperature": 42.1,
      "location": { "lat": 37.7749, "lng": -122.4194 }
    },
    "timestamp": "2026-05-20T09:49:18.000Z"
  }
  ```

#### robot:state
Broadcasts state changes.
* **Payload**:
  ```json
  {
    "robotId": "876e5432-d98b-21d3-b456-426614174999",
    "state": {
      "status": "online"
    }
  }
  ```

#### robot:connected
Triggered when a robot connects to the MQTT gateway.
* **Payload**:
  ```json
  {
    "robotId": "876e5432-d98b-21d3-b456-426614174999",
    "timestamp": "2026-05-20T09:49:18.000Z"
  }
  ```

#### robot:disconnected
Triggered when a robot drops its connection.
* **Payload**:
  ```json
  {
    "robotId": "876e5432-d98b-21d3-b456-426614174999",
    "timestamp": "2026-05-20T09:49:18.000Z"
  }
  ```

#### command:ack
Dispatched when the robot acknowledges receiving and executing a command.
* **Payload**:
  ```json
  {
    "robotId": "876e5432-d98b-21d3-b456-426614174999",
    "commandId": "cmd_987654",
    "status": "success",
    "timestamp": "2026-05-20T09:49:19.000Z"
  }
  ```

#### error
Emits error alerts encountered during command dispatching or telemetry processing.
* **Payload**:
  ```json
  {
    "robotId": "876e5432-d98b-21d3-b456-426614174999",
    "message": "Command execution timed out"
  }
  ```

---

## 7. WebRTC Signaling Events

Enables high-speed peer-to-peer audio/video streaming from robots to users over Socket.IO.

### Client-to-Server Events

#### webrtc:join-session
Requests to initiate a WebRTC transmission session with a robot.
* **Payload**:
  ```json
  {
    "robotId": "876e5432-d98b-21d3-b456-426614174999"
  }
  ```
* **Action**: Joins socket room `webrtc:<robotId>`, validates robot credentials, and emits `webrtc:peer-joined` internally (bridged to MQTT).

#### webrtc:offer
Sends an SDP offer to a robot.
* **Payload**:
  ```json
  {
    "robotId": "876e5432-d98b-21d3-b456-426614174999",
    "offer": {
      "type": "offer",
      "sdp": "v=0\r\no=-..."
    }
  }
  ```

#### webrtc:answer
Forwards a WebRTC answer from a client peer back to a target peer.
* **Payload**:
  ```json
  {
    "toPeerId": "socket_id_abc123",
    "answer": {
      "type": "answer",
      "sdp": "v=0\r\no=-..."
    }
  }
  ```

#### webrtc:ice-candidate
Relays an ICE candidate configuration packet.
* **Payload**:
  ```json
  {
    "robotId": "876e5432-d98b-21d3-b456-426614174999", // If sending candidate to robot
    "toPeerId": "socket_id_abc123",                    // If sending candidate to client peer
    "candidate": {
      "candidate": "candidate:842163049 1 udp 16777215 ...",
      "sdpMid": "0",
      "sdpMLineIndex": 0
    }
  }
  ```

#### webrtc:leave-session
Exits a running WebRTC session.
* **Payload**:
  ```json
  {
    "robotId": "876e5432-d98b-21d3-b456-426614174999"
  }
  ```

---

### Server-to-Client Events

#### webrtc:session-joined
Confirms successful registration inside the signaling room.
* **Payload**:
  ```json
  {
    "sessionId": "webrtc:876e5432-d98b-21d3-b456-426614174999",
    "robotId": "876e5432-d98b-21d3-b456-426614174999"
  }
  ```

#### webrtc:answer
Delivers SDP answer back to the client peer.
* **Payload**:
  * Sent from robot:
    ```json
    {
      "fromRobot": "876e5432-d98b-21d3-b456-426614174999",
      "answer": { "type": "answer", "sdp": "..." }
    }
    ```
  * Sent from peer:
    ```json
    {
      "from": "socket_id_robot_sender",
      "answer": { "type": "answer", "sdp": "..." }
    }
    ```

#### webrtc:ice-candidate
Delivers an ICE candidate packet.
* **Payload**:
  * Sent from robot:
    ```json
    {
      "fromRobot": "876e5432-d98b-21d3-b456-426614174999",
      "candidate": { "candidate": "...", "sdpMid": "0", "sdpMLineIndex": 0 }
    }
    ```
  * Sent from peer:
    ```json
    {
      "from": "socket_id_sender",
      "candidate": { "candidate": "...", "sdpMid": "0", "sdpMLineIndex": 0 }
    }
    ```

#### error
Emitted if a WebRTC session cannot be established or coordinates are invalid.
* **Payload**:
  ```json
  {
    "message": "Robot not found"
  }
  ```
