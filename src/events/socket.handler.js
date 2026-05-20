const logger = require('../utils/logger');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const eventManager = require('./event.manager');
const sessionManager = require('./session.manager');

const setupSocket = (io) => {
  // Middleware for Auth
  io.use((socket, next) => {
    const token = socket.handshake.auth.token || socket.handshake.headers['authorization'];
    if (!token) return next(new Error('Authentication error'));
    
    const tokenStr = token.startsWith('Bearer ') ? token.split(' ')[1] : token;

    jwt.verify(tokenStr, config.jwt.secret, (err, decoded) => {
      if (err) return next(new Error('Authentication error'));
      socket.user = decoded; // Contains sub (user id)
      next();
    });
  });

  io.on('connection', (socket) => {
    const userId = socket.user.sub;
    sessionManager.addUserSession(userId, socket.id);
    logger.info(`Client connected: ${socket.id} (User: ${userId})`);

    // --- Client Event Listeners ---

    // Join a robot's room to receive its specific events
    socket.on('subscribe:robot', (robotId) => {
      socket.join(`robot:${robotId}`);
      logger.info(`Socket ${socket.id} joined room robot:${robotId}`);
      // Push the last known status immediately to the client
      socket.emit('robot:state', { 
        robotId, 
        state: { status: sessionManager.getRobotStatus(robotId) } 
      });
    });

    // Leave a robot's room
    socket.on('unsubscribe:robot', (robotId) => {
      socket.leave(`robot:${robotId}`);
      logger.info(`Socket ${socket.id} left room robot:${robotId}`);
    });

    // Relay commands to the event manager (which MQTT bridge listens to)
    socket.on('command:send', ({ robotId, commandPayload }) => {
      logger.debug(`Received command from user ${userId} for robot ${robotId}`);
      // Emitting internally so MQTT bridge can pick it up and publish
      eventManager.emit('command:send', { robotId, commandPayload });
    });

    socket.on('disconnect', () => {
      sessionManager.removeUserSession(userId, socket.id);
      logger.info(`Client disconnected: ${socket.id}`);
    });
  });

  // --- Internal Event Manager -> WebSocket Broadcasters ---
  
  // Forward telemetry to the specific robot room
  eventManager.on('telemetry:update', (payload) => {
    io.to(`robot:${payload.robotId}`).emit('telemetry:update', payload);
  });

  eventManager.on('robot:state', (payload) => {
    io.to(`robot:${payload.robotId}`).emit('robot:state', payload);
  });

  eventManager.on('robot:connected', (payload) => {
    io.to(`robot:${payload.robotId}`).emit('robot:connected', payload);
  });

  eventManager.on('robot:disconnected', (payload) => {
    io.to(`robot:${payload.robotId}`).emit('robot:disconnected', payload);
  });

  eventManager.on('command:ack', (payload) => {
    io.to(`robot:${payload.robotId}`).emit('command:ack', payload);
  });

  eventManager.on('error', (payload) => {
    io.to(`robot:${payload.robotId}`).emit('error', payload);
  });
};

module.exports = setupSocket;
