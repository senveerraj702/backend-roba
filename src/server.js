const http = require('http');
const app = require('./app');
const config = require('./config/env');
const logger = require('./utils/logger');
const { Server } = require('socket.io');
const setupMqtt = require('./events/mqtt.handler');
const setupSocket = require('./events/socket.handler');
const setupWebRTC = require('./webrtc/signaling');
const SocketService = require('./services/socket.service');
const { connectDatabase } = require('./database/connection');
const { connectMongo } = require('./database/mongo');

const server = http.createServer(app);

// Connect to Database
connectDatabase()
  .then(() => {
    logger.info('PostgreSQL Database initialized in server.');
    return connectMongo();
  })
  .then(() => {
    logger.info('MongoDB Database initialized in server.');
  })
  .catch((err) => {
    logger.warn('Failed to initialize database on startup. Continuing in offline/mock mode.', err);
  });

// Initialize Socket.IO
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

// Setup Socket.IO Events
setupSocket(io);
SocketService.init(io);


// Setup WebRTC Signaling over Socket.IO
setupWebRTC(io);

// Initialize MQTT Client
if (config.mqtt.enabled) {
  setupMqtt();
} else {
  logger.info('MQTT disabled via ENABLE_MQTT environment variable.');
}

server.listen(config.port, () => {
  logger.info(`Server listening on port ${config.port}`);
});

const exitHandler = () => {
  if (server) {
    server.close(() => {
      logger.info('Server closed');
      process.exit(1);
    });
  } else {
    process.exit(1);
  }
};

const unexpectedErrorHandler = (error) => {
  logger.error(error);
  exitHandler();
};

process.on('uncaughtException', unexpectedErrorHandler);
process.on('unhandledRejection', unexpectedErrorHandler);

process.on('SIGTERM', () => {
  logger.info('SIGTERM received');
  if (server) {
    server.close();
  }
});
