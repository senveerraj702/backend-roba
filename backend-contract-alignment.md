# Backend Contract Alignment

This document outlines how the Universal Robot Management Portal backend systems align with the finalized WebSocket event contracts. It details the transition from raw, ad-hoc events to structured, contract-compliant events without disrupting existing backend architecture.

---

## 1. Overview of WebSocket Event Contracts

The realtime communication layer utilizes standard event contracts to define communication boundaries. The backend is responsible for consuming MQTT messages from physical robots, validating and processing them, and then emitting corresponding standardized WebSocket events to connected web clients via the `SocketService` bridge.

The target WebSocket events are:
*   `ROBOT_CONNECTED`
*   `ROBOT_DISCONNECTED`
*   `ROBOT_STATUS_UPDATE`
*   `ROBOT_TELEMETRY_UPDATE`
*   `ROBOT_BATTERY_UPDATE`
*   `ROBOT_COMMAND_ACK`

---

## 2. Event Alignment Specifications

### 2.1. ROBOT_CONNECTED
*   **Source**: Robot MQTT publish on topic `robots/+/connected`.
*   **Current Flow**: Relayed by `mqtt.handler.js` to `session.manager.js` (sets status to `'online'`) and internally emitted as `robot:connected` with payload `{ robotId, timestamp }`.
*   **Contract Alignment**: The outgoing WebSocket event will be standardized as `ROBOT_CONNECTED`.
*   **Payload Schema**:
    ```typescript
    interface RobotConnectedPayload {
      robotId: string;      // UUID of the robot
      timestamp: string;    // ISO-8601 UTC timestamp
      connectionId: string; // Unique connection session identifier
    }
    ```
*   **Alignment Strategy**:
    *   Map incoming MQTT timestamp (or generate current system time if missing) to ISO-8601 format.
    *   Provide the WebSocket client socket ID or connection handshake ID as `connectionId`.

### 2.2. ROBOT_DISCONNECTED
*   **Source**: Robot MQTT publish on topic `robots/+/disconnected` (or LWT - Last Will and Testament).
*   **Current Flow**: Relayed by `mqtt.handler.js` to `session.manager.js` (sets status to `'offline'`) and internally emitted as `robot:disconnected` with payload `{ robotId, timestamp, reason }`.
*   **Contract Alignment**: The outgoing WebSocket event will be standardized as `ROBOT_DISCONNECTED`.
*   **Payload Schema**:
    ```typescript
    interface RobotDisconnectedPayload {
      robotId: string;
      timestamp: string;    // ISO-8601 UTC timestamp
      reason: string;       // e.g., "graceful", "timeout", "LWT_signal"
    }
    ```
*   **Alignment Strategy**:
    *   Map raw MQTT disconnect reason to standardized code or string.
    *   Update database status field in `robots` table to `'offline'` securely before propagating.

### 2.3. ROBOT_STATUS_UPDATE
*   **Source**: Robot MQTT publish on topic `robots/+/state` or client query/subscription.
*   **Current Flow**: Emitted as `robot:state` with payload `{ robotId, state: payload }`.
*   **Contract Alignment**: The outgoing WebSocket event will be standardized as `ROBOT_STATUS_UPDATE`.
*   **Payload Schema**:
    ```typescript
    interface RobotStatusUpdatePayload {
      robotId: string;
      status: 'online' | 'offline' | 'error' | 'maintenance';
      lastSeen: string;     // ISO-8601 UTC timestamp
      mode: string;         // Current execution mode (e.g., "manual", "auto", "idle")
    }
    ```
*   **Alignment Strategy**:
    *   Standardize robot statuses across DB representation, MQTT values, and WebSocket contract states.
    *   Enforce uppercase string check or clean enum values.

### 2.4. ROBOT_TELEMETRY_UPDATE
*   **Source**: Robot MQTT publish on topic `robots/+/telemetry`.
*   **Current Flow**: Persisted in PostgreSQL using `telemetry.service.js` (`saveTelemetry`), then emitted internally as `telemetry:update` with payload `{ robotId, data: payload }`.
*   **Contract Alignment**: The outgoing WebSocket event will be standardized as `ROBOT_TELEMETRY_UPDATE`.
*   **Payload Schema**:
    ```typescript
    interface RobotTelemetryUpdatePayload {
      robotId: string;
      timestamp: string;    // ISO-8601 UTC timestamp
      telemetry: {
        gps: { lat: number; lng: number; alt?: number };
        speed: number;
        heading: number;
        sensors: Record<string, any>;
      };
    }
    ```
*   **Alignment Strategy**:
    *   Standardize nested fields. Robots publishing custom sensor structures will be filtered to match the schema.
    *   Write validator middleware in `event.manager.js` (or a dedicated integration layer) to discard or format telemetry that does not conform to core types.

### 2.5. ROBOT_BATTERY_UPDATE
*   **Source**: Extracted from MQTT telemetry payload or independent battery warning topics.
*   **Current Flow**: Part of the generic telemetry update payload, no dedicated event currently.
*   **Contract Alignment**: Introduce `ROBOT_BATTERY_UPDATE` WebSocket event.
*   **Payload Schema**:
    ```typescript
    interface RobotBatteryUpdatePayload {
      robotId: string;
      percentage: number;   // 0 - 100
      voltage?: number;     // optional voltage reading
      isCharging: boolean;
      timestamp: string;    // ISO-8601 UTC timestamp
    }
    ```
*   **Alignment Strategy**:
    *   Extract battery metrics from the general telemetry payload in `telemetry.service.js` or the event adapter.
    *   Emit a separate, dedicated `ROBOT_BATTERY_UPDATE` event if the battery level changes by a specific threshold or falls below critical levels.

### 2.6. ROBOT_COMMAND_ACK
*   **Source**: Robot MQTT publish on topic `robots/+/command/ack`.
*   **Current Flow**: Relayed by `mqtt.handler.js` and emitted as `command:ack` with payload `{ robotId, commandId, status }`.
*   **Contract Alignment**: The outgoing WebSocket event will be standardized as `ROBOT_COMMAND_ACK`.
*   **Payload Schema**:
    ```typescript
    interface RobotCommandAckPayload {
      robotId: string;
      commandId: string;    // UUID of original command
      status: 'success' | 'failed' | 'in_progress';
      error?: string;       // Present if status is 'failed'
      timestamp: string;    // ISO-8601 UTC timestamp
    }
    ```
*   **Alignment Strategy**:
    *   Map incoming robot acknowledgment formats to the strict enum status.
    *   Associate websocket client request IDs with outgoing MQTT commands to enable precise end-to-end command tracking.

---

## 3. Architecture Impact & Isolation Summary

*   **No Code Changes**: Current implementation is untouched; these contracts define boundaries for the next integration step.
*   **Preserved Components**: MQTT handler subscriptions, PostgreSQL schema, and local Socket.IO rooms remain identical. The new events will act as a standard serialization layer on top of existing events.
