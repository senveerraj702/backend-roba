# Universal Robot Management Portal - Backend

## 1. Comprehensive Folder Structure
\`\`\`
src/
├── adapters/        # Robot adapters (universal, custom protocols)
├── config/          # Environment variables and configurations
├── controllers/     # Express route controllers (REST API)
├── events/          # WebSocket and MQTT event handlers
├── middlewares/     # Express middlewares (Auth, Error handling)
├── routes/          # Express API routes
├── services/        # Core business logic, DB interactions, AI integrations
├── utils/           # Utility functions, Logger
├── webrtc/          # WebRTC signaling logic
├── app.js           # Express app setup
└── server.js        # Main entry point, HTTP server, Sockets, MQTT
tests/               # Unit and Integration tests
\`\`\`

## 2. Microservice/Service Architecture Design
- **API Gateway / REST Layer**: Express.js handles HTTP traffic, routing, and basic auth.
- **Real-Time Layer**: Socket.IO handles WebSockets for web/mobile client telemetry, commands, and real-time dashboard updates.
- **IoT Layer**: MQTT acts as the core message broker for robots. Robots publish telemetry and subscribe to command topics.
- **Signaling Layer**: WebRTC signaling is handled via Socket.IO to enable direct P2P video/audio/data streams from robots to clients.
- **Adapter Layer**: The \`services\` and \`adapters\` abstract the communication so the core portal doesn't care if the robot uses ROS, proprietary TCP, or MQTT.

## 3. Overarching API Design and Event Flow
**Event Flow:**
1. **Telemetry**: Robot -> MQTT \`robots/{id}/telemetry\` -> Backend MQTT Handler -> Socket.IO \`robot:{id}\` room -> Connected Web Clients.
2. **Commands**: Web Client -> REST \`/api/robots/{id}/command\` -> Controller -> Service -> Adapter -> MQTT / Direct TCP -> Robot.
3. **WebRTC**: Web Client -> Socket.IO \`webrtc:offer\` -> Backend -> Socket.IO -> Robot Client -> Robot.

## 4. Scalability Plan
- **Horizontal Scaling**: The Express.js backend can be scaled horizontally behind a load balancer (e.g., NGINX, AWS ALB).
- **Socket.IO Redis Adapter**: To scale WebSockets across multiple nodes, introduce \`@socket.io/redis-adapter\` to pass messages between node instances.
- **MQTT Broker**: Use a scalable MQTT broker cluster like EMQX or HiveMQ instead of a single instance.
- **Database**: Add MongoDB/PostgreSQL cluster with read replicas for persistent robot metadata, history, and user management.

## Getting Started

### Prerequisites
- Node.js (v16+)
- PostgreSQL Server running locally (or via Docker)
- MQTT Broker (e.g., Mosquitto) running on localhost:1883 (Optional in dev, toggle via `ENABLE_MQTT`)

### Installation
\`\`\`bash
npm install
\`\`\`

### Environment Variables
Copy \`.env.example\` to \`.env\` and configure your variables:
- `DATABASE_URL`: Ensure your Postgres server is reachable.
- `ENABLE_MQTT`: Set to `true` if you have an MQTT broker running, otherwise `false`.

### Running the App
\`\`\`bash
# Development
npm run dev

# Production
npm start
\`\`\`

### Testing & Linting
\`\`\`bash
npm run lint
npm test
\`\`\`
