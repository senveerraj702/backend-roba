# Step 1: MQTT → SocketService Integration Walkthrough

This walkthrough details the architecture, data translation pipeline, lifecycle sequences, and risk assessment for the completed **STEP 1: MQTT → SocketService Realtime Ingestion**.

---

## 1. Centralized Realtime Propagation Architecture

To avoid code duplication and ensure reliable event routing, we consolidated all outbound websocket emissions into a single centralized coordinator: [SocketService](file:///c:/roba/src/services/socket.service.js).

The physical robot broadcasts telemetry, status updates, and acknowledgments to an external MQTT broker. The backend's [mqtt.handler.js](file:///c:/roba/src/events/mqtt.handler.js) listens to these topics, saves the telemetry data, and forwards it to the internal `eventManager` singleton.

[SocketService](file:///c:/roba/src/services/socket.service.js) listens to the internal `eventManager` and acts as the gatekeeper, performing validation, re-mapping, deduplication, and room-restricted broadcasting to Socket.IO.

```
       Physical Robot (MQTT Topic)
                    │
                    ▼
     mqtt.handler.js (Ingestion & DB Write)
                    │
                    ▼ (eventManager.emit)
  Centralized SocketService (Normalization & Joi Validation)
         │                           │
         ├───────────────────────────┤ (Duplicate Filtering & Demultiplexing)
         ▼                           ▼
Standardized WS Event          Legacy WS Event
(ROBOT_TELEMETRY_UPDATE)       (telemetry:update)
         │                           │
         └─────────────┬─────────────┘
                       ▼
             Socket.IO Room (robot:<id>)
                       │
                       ▼
              Connected Frontend
```

---

## 2. Event Lifecycle Sequences

### 2.1. Telemetry & Battery Propagation

The following sequence details how high-frequency robot telemetry is processed, converted to standard GPS structures, demultiplexed into battery updates, deduplicated, validated, and broadcasted:

```mermaid
sequenceDiagram
    autonumber
    participant Robot as Physical Robot
    participant MQTT as MQTT Broker
    participant MqttH as mqtt.handler.js
    participant TelemetryS as telemetry.service.js
    participant EventM as eventManager
    participant SocketS as SocketService
    participant WS as Socket.IO (io.to)
    participant Client as Web Client

    Robot->>MQTT: Publish to robots/{id}/telemetry
    MQTT->>MqttH: Relay message
    MqttH->>TelemetryS: saveTelemetry(robotId, payload)
    MqttH->>EventM: emit("telemetry:update", { robotId, data })
    EventM->>SocketS: Trigger handleTelemetryUpdate(payload)
    
    Note over SocketS: 1. Convert coords (x,y) -> gps (lat,lng)<br/>2. Convert yaw -> heading (degrees)<br/>3. ISO-8601 Timestamp Normalization<br/>4. Resolve correlationId
    
    alt Telemetry is Duplicate (<50ms)
        SocketS->>SocketS: Filter payload out (discard)
    else Telemetry is Unique
        SocketS->>SocketS: Validate Joi schema (robotTelemetryUpdateSchema)
        SocketS->>WS: Emit ROBOT_TELEMETRY_UPDATE & legacy telemetry:update
        WS->>Client: Deliver to room robot:{id}
    end

    alt Battery Percentage changes OR isCharging toggles
        SocketS->>SocketS: Validate Joi schema (robotBatteryUpdateSchema)
        SocketS->>WS: Emit ROBOT_BATTERY_UPDATE
        WS->>Client: Deliver to room robot:{id}
    end
```

### 2.2. Command Acknowledgement Propagation

When a client sends a command, it is relayed to the robot. The robot replies with an MQTT acknowledgement:

```mermaid
sequenceDiagram
    autonumber
    participant Client as Web Client
    participant SocketH as socket.handler.js
    participant EventM as eventManager
    participant MqttH as mqtt.handler.js
    participant Robot as Physical Robot
    participant SocketS as SocketService
    participant WS as Socket.IO (io.to)

    Client->>SocketH: Emit "command:send"
    SocketH->>EventM: emit("command:send", payload)
    EventM->>MqttH: Trigger command handler
    MqttH->>Robot: Publish to robots/{id}/command (MQTT)
    Robot->>MqttH: Publish ack to robots/{id}/command/ack (MQTT)
    MqttH->>EventM: emit("command:ack", { robotId, commandId, status })
    EventM->>SocketS: Trigger handleCommandAck(payload)
    
    Note over SocketS: Map status values:<br/>'done'/'success' -> 'success'<br/>'failed'/'error' -> 'failed'<br/>'processing' -> 'in_progress'

    SocketS->>SocketS: Validate Joi schema (robotCommandAckSchema)
    SocketS->>WS: Emit ROBOT_COMMAND_ACK & legacy command:ack
    WS->>Client: Deliver to room robot:{id}
```

---

## 3. Payload Normalization Matrix

Legacy backend telemetry and event frames are automatically normalized prior to Socket.IO emission to ensure client-side schema compliance:

| Raw Property | Target Standard Property | Normalization Logic |
| :--- | :--- | :--- |
| `data.x` / `data.y` | `telemetry.gps.lat` / `telemetry.gps.lng` | `lat` is mapped from `y`, `lng` is mapped from `x` (geographic conversion). Defaults to `0.0`. |
| `data.yaw` | `telemetry.heading` | Converts yaw (radians) to degrees and clamps value to `[0, 360]`. |
| `data.speed` | `telemetry.speed` | Coerces to number and clamps value to `[0, 10]`. |
| `data.battery` / `data.charging` | `percentage` / `isCharging` | Demultiplexed into separate `ROBOT_BATTERY_UPDATE` event stream, cached to emit only on state changes. |
| `timestamp` (Integer Epoch) | `timestamp` (ISO-8601 String) | Standardized to ISO UTC date-string (e.g. `"2026-05-21T15:00:34.000Z"`). |
| `status` (Legacy string) | `status` (Standardized status enum) | Mapped: `'running'`/`'online'`/`'active'` → `'online'`; `'offline'`/`'inactive'`/`'disconnected'` → `'offline'`; `'failed'`/`'error'` → `'error'`. |
| `command.status` (Legacy status) | `status` (Standardized ack enum) | Mapped: `'done'`/`'success'` → `'success'`; `'failed'`/`'error'`/`'aborted'` → `'failed'`; `'processing'`/`'moving'` → `'in_progress'`. |

---

## 4. Unresolved Integration Risks

We identified the following integration risks to monitor in subsequent steps:

1.  **High-Volume Ingestion Lag**: Telemetry saving in `telemetry.service.js` is currently done via synchronous PostgreSQL writes inside the MQTT message callback. If the broker traffic spikes, it can lead to db connection pool exhaustion.
2.  **No Authorization Check on Join Room**: Sockets requesting to subscribe to rooms (via the client event `subscribe:robot`) join the room immediately without verification. Any authenticated socket can currently listen to any robot's telemetry. Checking robot ownership/permissions in the database during the `subscribe:robot` event will be necessary in future security hardening steps.
3.  **Local coordinate systems vs. Geographic GPS**: Planar local coordinate configurations (`x`/`y` in meters) are directly cast to lat/lng. For advanced mapping features, standard local-to-global UTM conversions must be calibrated per robot deployment.
