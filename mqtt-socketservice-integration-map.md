# MQTT → SocketService Integration Mapping

This document establishes the architecture mapping and integration boundaries for telemetry and events propagating from the physical robots (over MQTT) to the web applications (via Socket.IO WebSocket connections).

---

## 1. End-to-End Integration Flow

The data flow from robot state change to frontend rendering is defined by the following pipeline:

```mermaid
graph TD
    Robot[Physical Robot]
    Broker[MQTT Broker]
    MqttHandler[MQTT Handler in Backend]
    TelemetryService[Telemetry Service]
    PostgreSQL[(PostgreSQL DB)]
    EventManager[Event Manager]
    CompatLayer[Event Compatibility Layer]
    SocketService[Socket Service]
    WSBridge[WebSocket Bridge / Socket.IO]
    Client[Connected Web Clients]

    Robot -- "Publish (MQTT)" --> Broker
    Broker -- "On Message" --> MqttHandler
    MqttHandler -- "1. saveTelemetry()" --> TelemetryService
    TelemetryService -- "Insert JSONB" --> PostgreSQL
    MqttHandler -- "2. emit(raw)" --> EventManager
    EventManager -- "3. Catch raw event" --> CompatLayer
    CompatLayer -- "4. Translate & Validate" --> SocketService
    SocketService -- "5. Emit contract event" --> WSBridge
    WSBridge -- "6. Send room frames" --> Client
```

---

## 2. Component Boundaries & Responsibilities

### 2.1. Telemetry Emission Boundaries

The telemetry path is split between persistent storage (high-volume ingestion) and realtime propagation (low-latency emission):
1.  **Ingestion Boundary**: `mqtt.handler.js` intercepts messages on `robots/+/telemetry`. It instantly offloads saving to `telemetry.service.js`. Saving is treated as an asynchronous task; failures here must not block event propagation.
2.  **Propagation Boundary**: Once persistence is initiated, `mqtt.handler.js` triggers the internal `eventManager`.
3.  **Client-Bound Room Restriction**: Telemetry must only propagate to clients actively subscribed to that specific robot's feed. This is enforced by Socket.IO rooms formatted as `robot:<id>`. Broad broadcasts to `/` or all sockets are strictly prohibited to maintain security and scalability.

### 2.2. SocketService Ownership Expectations

The `SocketService` serves as the single source of truth for outgoing WebSocket streams:
*   **Connection State**: The backend controls room memberships (via `subscribe:robot` and `unsubscribe:robot` event listeners).
*   **Session State Registry**: In-memory connection mappings are owned by `session.manager.js`. If a client disconnects, `session.manager.js` must evict the session to prevent memory leaks.
*   **Decoupled Architecture**: `SocketService` has no dependency on the `mqtt` library. It only knows about the internal `eventManager` (or the Compatibility Layer). This separation ensures that if MQTT is disabled or swapped for a direct HTTP pull model, the WebSocket emission layer remains operational.

### 2.3. Event Mapping Requirements

The Event Mapping Layer must sit between the generic backend emitter and the WebSocket engine to transform payloads:

```
+-------------------------------------------------------+
|                Incoming raw MQTT Event                |
|  Topic: robots/123e4567-e89b-12d3-a456-426614174000/  |
|  Payload: { "val": 42.0, "time": 1716301234 }         |
+-------------------------------------------+-----------+
                                            |
                                            v
+-------------------------------------------+-----------+
|              Event Mapping / Compatibility Layer      |
|  1. Verify schema against payload-contracts.ts        |
|  2. Reformat timestamps: 1716301234 -> ISO string     |
|  3. Nest metrics under standard "telemetry" payload   |
+-------------------------------------------+-----------+
                                            |
                                            v
+-------------------------------------------+-----------+
|            Standardized SocketService Emit            |
|  Event: ROBOT_TELEMETRY_UPDATE                        |
|  Payload: {                                           |
|    "robotId": "123e4567-e89b-12d3-a456-426614174000", |
|    "timestamp": "2026-05-21T15:00:34.000Z",           |
|    "telemetry": { ... }                               |
|  }                                                    |
+-------------------------------------------------------+
```

---

## 3. Integration Specifications

### 3.1. Telemetry Mapping
*   **MQTT Topic**: `robots/{robotId}/telemetry`
*   **Database Write**: `telemetry` table (`robot_id`, `data`, `timestamp`).
*   **WebSocket Target Event**: `ROBOT_TELEMETRY_UPDATE`
*   **Trigger Code Location**: `mqtt.handler.js` inside the `switch (eventType)` -> case `'telemetry'`.

### 3.2. Lifecycle Mapping
*   **MQTT Connected Topic**: `robots/{robotId}/connected`
*   **MQTT Disconnected Topic**: `robots/{robotId}/disconnected`
*   **Database Write**: None (state is tracked in memory inside `session.manager.js` for ephemeral states; DB updates are reserved for long-term status changes).
*   **WebSocket Target Events**: `ROBOT_CONNECTED` and `ROBOT_DISCONNECTED`.
*   **Trigger Code Location**: `mqtt.handler.js` under case `'connected'` and `'disconnected'`.
