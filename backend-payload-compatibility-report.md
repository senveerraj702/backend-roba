# Backend Payload Compatibility Review

This report reviews the compatibility between the existing backend payloads (relayed from MQTT / DB schemas) and the finalized realtime schemas defined in `payload-contracts.ts`.

---

## 1. Overview of Payload Interfaces

The backend relies on unstructured JSON structures for robot telemetry and state tracking, while `payload-contracts.ts` defines typed interfaces for realtime events. Aligning these prevents parsing errors, prevents UI crashes on the frontend, and enables robust backend logging.

---

## 2. Identified Payload Mismatches & Gaps

### 2.1. Telemetry Payload Compatibility

*   **Current Backend Payload (`telemetry:update`)**:
    ```json
    {
      "robotId": "UUID string",
      "data": {
        "x": 12.34,
        "y": 56.78,
        "yaw": 1.57,
        "speed": 0.5,
        "battery": 82,
        "charging": false,
        "extra_sensor_data": { "temperature": 24 }
      }
    }
    ```
*   **Target Payload Contract (`ROBOT_TELEMETRY_UPDATE`)**:
    ```typescript
    interface RobotTelemetryUpdatePayload {
      robotId: string;
      timestamp: string; // ISO-8601 string
      telemetry: {
        gps: { lat: number; lng: number; alt?: number };
        speed: number;
        heading: number;
        sensors: Record<string, any>;
      };
    }
    ```
*   **Incompatibilities & Mismatches**:
    1.  **Field Mismatch / Coordinates**: Current telemetry uses local coordinate systems (`x`, `y`, `yaw`), whereas the target contract specifies geographic coordinates (`gps.lat`, `gps.lng`) and angular `heading`.
    2.  **Top-Level Nesting**: Currently, all metrics are directly under `data`. The contract expects a nested `telemetry` key.
    3.  **Missing Timestamp**: The `telemetry:update` socket event payload emitted in `socket.handler.js` does not include a timestamp field at the root level, relying instead on the database auto-generating it or client-side arrival time.
    4.  **Battery Extraction**: The contract splits battery updates into their own event (`ROBOT_BATTERY_UPDATE`), meaning the backend needs to extract `battery` and `charging` parameters from the raw incoming telemetry JSON.

### 2.2. Robot Connection & State Payload Compatibility

*   **Current Backend Payload (`robot:connected` / `robot:disconnected`)**:
    ```json
    // connected
    { "robotId": "UUID string", "timestamp": 1716301234567 }
    
    // disconnected
    { "robotId": "UUID string", "timestamp": 1716301234567, "reason": "connection lost" }
    ```
*   **Target Payload Contracts (`ROBOT_CONNECTED` / `ROBOT_DISCONNECTED`)**:
    ```typescript
    interface RobotConnectedPayload {
      robotId: string;
      timestamp: string; // ISO-8601 string
      connectionId: string;
    }
    
    interface RobotDisconnectedPayload {
      robotId: string;
      timestamp: string; // ISO-8601 string
      reason: string;
    }
    ```
*   **Incompatibilities & Mismatches**:
    1.  **Timestamp Types**: Existing MQTT handlers pass `payload.timestamp` directly, which are epoch timestamps in milliseconds (integers). The contract mandates stringified ISO-8601 formats (`yyyy-MM-ddTHH:mm:ss.fffZ`).
    2.  **Missing Connection Identifier**: The existing backend does not track socket ids or network interface tokens for robots as a `connectionId`. It assumes a stateless MQTT-broker relationship.
    3.  **Disconnected Reason Sanitization**: Raw disconnect reasons over MQTT are unstructured strings (e.g. `'keepalive_timeout'`). The contract expects standardized categories.

### 2.3. Command Acknowledgment Payload Compatibility

*   **Current Backend Payload (`command:ack`)**:
    ```json
    { "robotId": "UUID string", "commandId": "UUID string", "status": "done" }
    ```
*   **Target Payload Contract (`ROBOT_COMMAND_ACK`)**:
    ```typescript
    interface RobotCommandAckPayload {
      robotId: string;
      commandId: string;
      status: 'success' | 'failed' | 'in_progress';
      error?: string;
      timestamp: string; // ISO-8601 string
    }
    ```
*   **Incompatibilities & Mismatches**:
    1.  **Status Value Mapping**: The existing backend propagates raw robot responses (e.g., `'done'`, `'processing'`, `'error'`), whereas the contract mandates a strict enum (`'success' | 'failed' | 'in_progress'`).
    2.  **Missing Error Field**: If a command fails, the current system relies on an independent `error` event. The contract integrates the error message directly into the `ROBOT_COMMAND_ACK` payload with status `'failed'`.
    3.  **Missing Timestamp**: Currently, command:ack does not emit a timestamp.

---

## 3. Structural Naming Inconsistencies

A summary of styling differences between backend tables and realtime contracts:

| Field Concept | DB / MQTT representation | Realtime Contract schema | Action Required |
| :--- | :--- | :--- | :--- |
| Robot ID | `robot_id` (PostgreSQL) | `robotId` (camelCase) | Map to camelCase prior to emission |
| Command ID | `commandId` (JSON) | `commandId` (camelCase) | Matches, preserve style |
| Timestamp | `timestamp` (BigInt / Integer) | `timestamp` (ISO-8601 String) | Convert millisecond epoch to ISO string |
| Battery Status | `charging` (Boolean) | `isCharging` (Boolean) | Rename `charging` to `isCharging` |
| Coordinates | `x` / `y` (Float) | `gps.lat` / `gps.lng` (Float) | Implement adapter coordinate conversion |

---

## 4. Mitigation & Translation Plan

To resolve these payload compatibility issues without modifying database structures or breaking existing APIs:
1.  **Introduce an Adapter Layer**: Create `C:\roba\src\utils\compatibility.adapter.js` during the integration phase. This file will accept raw backend payloads and serialize them according to `payload-contracts.ts` rules.
2.  **Pre-Emission Validation**: Use a library like `ajv` or a lightweight custom validator prior to calling `io.emit()` to ensure all required fields (e.g. `timestamp`, `isCharging`) are present and typed correctly.
3.  **Fallback Defaults**: For missing fields like `connectionId`, the adapter layer will auto-generate placeholders or look up the values in `session.manager.js`.
