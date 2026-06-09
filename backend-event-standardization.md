# Event Compatibility Alignment

This document details the mapping of the existing backend events (used internally in `event.manager.js` and `mqtt.handler.js`) to the finalized event naming system mandated by the realtime integration contracts.

---

## 1. Event Standardization Map

To maintain compatibility with both existing systems (which rely on colon-separated lowercase names) and new interfaces (which use uppercase snake_case), the integration layer will act as a translator.

The table below defines the mapping from raw/internal events to standard contract events:

| Existing Internal Event (Source) | Standardized Realtime Event (Contract) | Direction | Payload Transformation Required |
| :--- | :--- | :--- | :--- |
| `robot:connected` | `ROBOT_CONNECTED` | Outbound (Server → Client) | Convert millisecond epoch to ISO string; generate `connectionId` |
| `robot:disconnected` | `ROBOT_DISCONNECTED` | Outbound (Server → Client) | Convert timestamp to ISO string; sanitize `reason` |
| `robot:state` | `ROBOT_STATUS_UPDATE` | Outbound (Server → Client) | Standardize robot status value enum; format timestamp |
| `telemetry:update` | `ROBOT_TELEMETRY_UPDATE` | Outbound (Server → Client) | Extract coordinates to `gps` object; nest under `telemetry` |
| `telemetry:update` (Extract) | `ROBOT_BATTERY_UPDATE` | Outbound (Server → Client) | Extract `battery` and `charging` fields into independent update |
| `command:ack` | `ROBOT_COMMAND_ACK` | Outbound (Server → Client) | Map status to strict success/failed/in_progress enum |
| `command:send` (WebSocket) | `command:send` (Internal) | Inbound (Client → Server) | Translates websocket command triggers to MQTT command publisher |
| `error` | `ROBOT_ERROR` | Outbound (Server → Client) | Format raw stack/message into strict schema |

---

## 2. Detailed Translation Rules

### 2.1. Telemetry Demultiplexing
Existing robots publish a single high-frequency payload containing location, sensors, and power parameters on the `telemetry` topic. The translation layer must parse this message and emit *two* separate standard events to WebSocket rooms:
1.  `ROBOT_TELEMETRY_UPDATE`: Emitted for motion, position, and sensor logs.
2.  `ROBOT_BATTERY_UPDATE`: Emitted only when battery percentage changes or power source state toggles (charging vs battery). This reduces client load for static power values.

### 2.2. Status & Connection Lifecycle Standardization
*   `robot:connected` and `robot:disconnected` events signal transitions in physical connectivity.
*   `robot:state` represents structural robot status changes (e.g. going from `'idle'` to `'active'` or `'error'`). The mapping layer translates the payload into `ROBOT_STATUS_UPDATE`.
*   States in the database (`robots.status` column) must align with the standardized WebSocket status schema (`online`, `offline`, `error`, `maintenance`).

### 2.3. Command Acknowledgment Standard
The internal event `command:ack` triggers when the robot returns an MQTT ack. The translator converts this to `ROBOT_COMMAND_ACK` by mapping the status value:
*   `'done'` or `'success'` → `'success'`
*   `'failed'`, `'error'` or `'aborted'` → `'failed'`
*   `'processing'` or `'moving'` → `'in_progress'`

---

## 3. WebRTC Signaling Isolation

WebRTC signaling events are standardized in `webrtc/signaling.js`. These are low-latency, point-to-point negotiation signals and are kept isolated from general telemetry and state contracts to prevent performance degradation:
*   `webrtc:join-session` → Joined WebSocket room `webrtc:${robotId}` and publish `robots/${robotId}/webrtc/joined` to MQTT.
*   `webrtc:offer` → Forwarded to MQTT `robots/${robotId}/webrtc/offer`.
*   `webrtc:answer` → Emitted over WebSocket as `webrtc:answer` to the corresponding client peer ID.
*   `webrtc:ice-candidate` → Bridged bidirectionally between target client socket and robot MQTT topic.

WebRTC events do not undergo translation into uppercase events; they are kept separate for maximum performance.
