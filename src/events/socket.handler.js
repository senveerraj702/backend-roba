const logger = require('../utils/logger');
const config = require('../config/env');
const eventManager = require('./event.manager');
const sessionManager = require('./session.manager');
const { query } = require('../database/connection');

const setupSocket = (io) => {
  // Middleware for Auth
  io.use(async (socket, next) => {
    const token = socket.handshake.auth.token || socket.handshake.headers['authorization'];
    if (!token) return next(new Error('Authentication error'));
    
    const tokenStr = token.startsWith('Bearer ') ? token.split(' ')[1] : token;

    try {
      const url = config.supabase?.url || process.env.SUPABASE_URL;
      const anonKey = config.supabase?.anonKey || process.env.SUPABASE_ANON_KEY;
      const cleanUrl = (url || '').replace(/\/$/, '');
      const endpoint = `${cleanUrl}/auth/v1/user`;

      const response = await fetch(endpoint, {
        method: 'GET',
        headers: {
          'apikey': anonKey,
          'Authorization': `Bearer ${tokenStr}`,
        },
      });

      if (!response.ok) {
        return next(new Error('Authentication error'));
      }

      const supabaseUser = await response.json();
      if (!supabaseUser || !supabaseUser.id) {
        return next(new Error('Authentication error'));
      }

      const userResult = await query('SELECT id FROM users WHERE id = $1', [supabaseUser.id]);
      if (userResult.rows.length === 0) {
        return next(new Error('Authentication error'));
      }

      socket.user = { sub: supabaseUser.id, email: supabaseUser.email };
      next();
    } catch (err) {
      logger.error(`Error during socket authentication: ${err.message}`);
      return next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user.sub;
    sessionManager.addUserSession(userId, socket.id);
    logger.info(`Client connected: ${socket.id} (User: ${userId})`);

    // --- Client Event Listeners ---

    // Join a robot's room to receive its specific events
    socket.on('subscribe:robot', async (robotId) => {
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!robotId || !uuidRegex.test(robotId)) {
        logger.warn(`Access validation failed: Invalid robot ID format "${robotId}"`);
        return socket.emit('error', { robotId, message: 'Invalid robot ID format' });
      }

      try {
        const result = await query('SELECT owner_id FROM robots WHERE id = $1', [robotId]);
        if (result.rows.length === 0) {
          logger.warn(`Access validation failed: Robot ${robotId} not found`);
          return socket.emit('error', { robotId, message: 'Access denied' });
        }

        const robot = result.rows[0];
        if (robot.owner_id !== socket.user.sub) {
          logger.warn(`Access validation failed: User ${socket.user.sub} is not the owner of robot ${robotId}`);
          return socket.emit('error', { robotId, message: 'Access denied' });
        }

        socket.join(`robot:${robotId}`);
        logger.info(`Socket ${socket.id} joined room robot:${robotId}`);
        // Push the last known status immediately to the client
        socket.emit('robot:state', { 
          robotId, 
          state: { status: sessionManager.getRobotStatus(robotId) } 
        });
      } catch (dbErr) {
        logger.error(`Database error during robot subscription validation: ${dbErr.message}`);
        return socket.emit('error', { robotId, message: 'Access denied' });
      }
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
};

module.exports = setupSocket;


