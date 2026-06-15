# Validation Alignment

This document details the alignment of backend validation systems with the requirements of realtime integration validation, chaos simulations, telemetry formatting, and reconnect handling.

---

## 1. WebSocket Handshake & Websocket Validation

WebSocket connections must be validated at the gateway to prevent unauthorized clients or spam connections from consuming server slots.

### 1.1. Gateway Handshake Validation
*   **Token Existence**: Verify the token is passed in `socket.handshake.auth.token` or the headers.
*   **JWT Integrity**: Verify the token signature against the configured `jwt.secret`.
*   **Account Validity**: Ensure the user UUID (`sub` in the payload) corresponds to a verified, active user inside the PostgreSQL database.
*   **Origin Whitelisting**: During production deploy, enforce strict CORS origin filtering on the Socket.IO server to prevent Cross-Site WebSocket Hijacking (CSWSH).

### 1.2. Subscription Validation
*   **Ownership Check**: Sockets joining rooms (`robot:<robotId>`) must be validated. A user should only be allowed to join a robot room if the database verifies that:
    1.  The robot exists (`robots` table).
    2.  The user is the registered owner of the robot, or possesses access permissions in the tenancy mappings.
*   **Action**: Reject the `subscribe:robot` event if access validation fails. Emit a generic `error` frame back to the client.

---

## 2. Telemetry Ingestion Validation

Telemetry streams originate from physical hardware and can contain corrupted data, outlier values, or drift. The telemetry validator enforces structure:

### 2.1. Schema Validation Layer
*   Every incoming MQTT payload must pass a schema validation step before being saved to PostgreSQL or relayed via SocketService.
*   **Validation Rules**:
    *   `robotId`: Must be a valid UUID.
    *   `speed`: Must be a non-negative number within the physical capability of the robot (e.g. 0 to 10 m/s).
    *   `battery`: Must be an integer between 0 and 100.
    *   `gps`: Must contain valid coordinates (`-90 <= lat <= 90` and `-180 <= lng <= 180`).
*   **Error Action**: If telemetry validation fails, discard the payload, log a warning, and increment the telemetry error metric. Do not propagate corrupted frames to the database or WebSocket rooms.

---

## 3. Reconnect Validation & Session Reconciliation

When connections recover from an interruption, state conflicts can arise between what the client last saw and the server's current state.

### 3.1. Re-authentication Validation
*   When a client socket reconnects, a fresh token verification occurs. If the user's password was changed or session revoked, the reconnection must be rejected.

### 3.2. Subscriptions Recovery
*   Clients must re-subscribe to robot rooms on reconnection. The backend validates each subscription request dynamically, preventing state sync leaks where a user gets telemetry for a robot they no longer own.

---

## 4. Chaos Simulations & Robustness Validation

To verify the resilience of the integration workspace before production deployment, the backend must withstand simulated runtime failures:

```
+------------------------------------+
|         Chaos Trigger              |
+-----------------+------------------+
                  |
        +---------+---------+
        |                   |
        v                   v
+---------------+   +---------------+
| Network Drop  |   | Broker Crash  |
+-------+-------+   +-------+-------+
        |                   |
        |                   v
        |           +---------------+
        |           | Reconnect &   |
        |           | Buffer Flush  |
        |           +-------+-------+
        |                   |
        +---------+---------+
                  |
                  v
+-----------------+------------------+
|           State Recovery           |
|  - Sockets authenticate again      |
|  - MQTT client reconnects          |
|  - Duplicate messages de-duplicated|
+------------------------------------+
```

### 4.1. Simulated Scenarios & Expected Behavior

1.  **MQTT Broker Crash**:
    *   **Simulation**: Kill the local MQTT broker process during active telemetry transmission.
    *   **Validation Requirement**: The backend MQTT client (`mqtt.handler.js`) must automatically transition to reconnecting state (logging `MQTT client reconnecting...`). It must queue outgoing commands in memory or database cache. Once the broker recovers, the connection must reconnect automatically without server restart, and flush queued commands.
2.  **WebSocket Client Network Drops**:
    *   **Simulation**: Block the client's network interface to trigger timeout disconnects.
    *   **Validation Requirement**: The backend must detect the timeout, evict the connection in `session.manager.js`, and clear room allocations. Upon client reconnection, the backend must authenticate the connection, re-evaluate permissions, and push the latest robot state immediately.
3.  **High-Volume Telemetry Spam**:
    *   **Simulation**: Publish thousands of telemetry payloads per second to the MQTT broker.
    *   **Validation Requirement**: Verify that the database is not bottlenecked and the Node.js event loop lag remains under 50ms. Telemetry rate-limiting or batching (e.g., dropping sub-second duplicate coordinates) should be enforced if threshold metrics are exceeded.
