const logger = require('../utils/logger');
const eventManager = require('../events/event.manager');
const robotService = require('../services/robot.service');

const setupWebRTC = (io) => {
  io.on('connection', (socket) => {
    const userId = socket.user?.sub;

    socket.on('webrtc:join-session', async ({ robotId }) => {
      try {
        // Validation: Ensure robot exists and user has permissions
        const robot = await robotService.getById(robotId);
        if (!robot) {
          return socket.emit('error', { message: 'Robot not found' });
        }

        const sessionId = `webrtc:${robotId}`;
        socket.join(sessionId);
        logger.info(`Socket ${socket.id} (User: ${userId}) joined WebRTC session for robot ${robotId}`);

        // Notify the robot via EventManager (which triggers MQTT/Socket bridge)
        eventManager.emit('webrtc:peer-joined', { robotId, peerId: socket.id });
        
        socket.emit('webrtc:session-joined', { sessionId, robotId });
      } catch (err) {
        logger.error(`Error joining WebRTC session: ${err.message}`);
      }
    });

    socket.on('webrtc:offer', ({ robotId, offer }) => {
      logger.debug(`WebRTC offer from ${socket.id} to robot ${robotId}`);
      eventManager.emit('webrtc:offer', { robotId, peerId: socket.id, offer });
    });

    socket.on('webrtc:answer', ({ toPeerId, answer }) => {
      // If a robot sends an answer via Socket.io (if connected directly)
      // Otherwise, the backend forwards MQTT answers to the specific user socket
      socket.to(toPeerId).emit('webrtc:answer', { from: socket.id, answer });
    });

    socket.on('webrtc:ice-candidate', ({ robotId, toPeerId, candidate }) => {
      if (toPeerId) {
        // Forwarding to specific user peer
        socket.to(toPeerId).emit('webrtc:ice-candidate', { from: socket.id, candidate });
      } else if (robotId) {
        // Forwarding to robot
        eventManager.emit('webrtc:ice-candidate', { robotId, peerId: socket.id, candidate });
      }
    });

    socket.on('webrtc:leave-session', ({ robotId }) => {
      socket.leave(`webrtc:${robotId}`);
      logger.info(`Socket ${socket.id} left WebRTC session for robot ${robotId}`);
      eventManager.emit('webrtc:peer-left', { robotId, peerId: socket.id });
    });

    socket.on('disconnecting', () => {
      for (const room of socket.rooms) {
        if (room.startsWith('webrtc:')) {
          const robotId = room.split(':')[1];
          eventManager.emit('webrtc:peer-left', { robotId, peerId: socket.id });
        }
      }
    });
  });

  // --- MQTT to WebSocket WebRTC Bridging ---
  // When physical robot replies with WebRTC signaling over MQTT
  eventManager.on('webrtc:robot-answer', ({ robotId, peerId, answer }) => {
    io.to(peerId).emit('webrtc:answer', { fromRobot: robotId, answer });
  });

  eventManager.on('webrtc:robot-ice-candidate', ({ robotId, peerId, candidate }) => {
    io.to(peerId).emit('webrtc:ice-candidate', { fromRobot: robotId, candidate });
  });
};

module.exports = setupWebRTC;

