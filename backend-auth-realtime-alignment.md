# Auth Compatibility Alignment

This document details the alignment between the backend auth infrastructure and the realtime websocket expectations (JWT validation, reconnection flows, and stale session cleanup).

---

## 1. WebSocket JWT Validation

The backend uses JSON Web Tokens (JWT) to authenticate rest requests and WebSocket connections. In the current implementation (`socket.handler.js`), authentication is validated once during the connection handshake:

```javascript
io.use((socket, next) => {
  const token = socket.handshake.auth.token || socket.handshake.headers['authorization'];
  if (!token) return next(new Error('Authentication error'));
  
  const tokenStr = token.startsWith('Bearer ') ? token.split(' ')[1] : token;

  jwt.verify(tokenStr, config.jwt.secret, (err, decoded) => {
    if (err) return next(new Error('Authentication error'));
    socket.user = decoded; // decoded.sub represents User UUID
    next();
  });
});
```

### 1.1. Alignment Status & Adjustments
*   **Token Retrieval**: The current system correctly checks both `socket.handshake.auth.token` (for frontend client initializations) and `socket.handshake.headers['authorization']` (for mobile apps or server-to-server agents). This is fully compatible and must be preserved.
*   **Security Recommendation**: During integration, the validation logic must be extended to cross-reference the `decoded.sub` user ID against the active user database (`users` table in PostgreSQL) to verify that the user account was not deleted or suspended since the token was issued.

---

## 2. Reconnect Authentication

Clients connected to the dashboard may experience network drops and reconnect frequently. The backend must handle reconnection authentication efficiently without introducing latency or database bottlenecks.

### 2.1. Handshake vs. Reconnect Lifecycle
1.  **Initial Handshake**: Client provides their primary JWT access token. The socket is established and authenticated.
2.  **Disconnection**: Network drops. The server keeps the session metadata temporarily but marks the socket as disconnected.
3.  **Reconnection**: Socket.io attempts to re-establish the connection. The client *must* provide a valid token in the reconnection payload.
4.  **Token Refresh Sync**: If the access token expired during the disconnection, the client must obtain a new access token via the REST API `/api/auth/refresh` (using their HttpOnly cookie refresh token) *before* triggering the WebSocket reconnect attempt.

### 2.2. Implementation Alignment
*   **No Auth State in Sockets**: Do not store critical mutable session details directly on the socket object (e.g. user details that could change). Always rely on the user ID `socket.user.sub` decoded from the token.
*   **Re-Authentication Check**: Every reconnect is treated as a new handshake by Socket.io, which triggers the `io.use()` auth middleware. This prevents security leaks where an expired or revoked token could reconnect.

---

## 3. Stale Session Cleanup Requirements

Stale sessions occur when clients disconnect abruptly (e.g., browser crash, battery death, network handoff) without sending a clean disconnect frame. Leaving these sessions open consumes server memory and results in false "user active" metrics.

### 3.1. Existing Session Management
The session management is implemented in `session.manager.js` using internal Maps:
*   `activeUsers`: Map of `userId` -> `Set of socketIds`.
*   Functions `addUserSession` and `removeUserSession` register and clean up connection handles.

### 3.2. Heartbeats & Inactivity Eviction
*   **Socket.IO Heartbeat**: Rely on the default Socket.IO ping/pong protocol. The default configuration (25s pingInterval, 20s pingTimeout) ensures that dead TCP connections are detected and closed within 45 seconds.
*   **Eviction Pipeline**:
    ```
    Connection Lost (No Ping)
    --> Socket.IO triggers 'disconnect' event
    --> socket.handler.js calls sessionManager.removeUserSession(userId, socket.id)
    --> Set removes socketId
    --> If Set is empty, User is evicted from activeUsers Map
    --> All subscription rooms ('robot:<id>') are garbage-collected by Socket.IO
    ```

### 3.3. Mitigation of Connection Swarms (Reconnection Storms)
When server instances restart, thousands of clients may attempt to reconnect simultaneously.
*   **Jitter Implementation**: Clients must configure their Socket.io client initialization with a randomized reconnection delay (jitter) to prevent overloading the backend authorization middleware.
*   **Rate Limiting integration**: The Express server uses `rateLimiter.js` for REST API endpoints. During integration, a connection limiter should be evaluated in the Socket.io handshake if connection volumes spike.
