const logger = require('../utils/logger');
const eventManager = require('../events/event.manager');
const crypto = require('crypto');
const {
  robotConnectedSchema,
  robotDisconnectedSchema,
  robotStatusUpdateSchema,
  robotTelemetryUpdateSchema,
  robotBatteryUpdateSchema,
  robotCommandAckSchema,
  validateRealtimePayload
} = require('../validations/realtime.validation');

class SocketService {
  constructor() {
    this.io = null;
    this.deduplicationCache = new Map();
    this.lastBatteryState = new Map(); // robotId -> { percentage, isCharging }
  }

  init(io) {
    this.io = io;
    logger.info('Initializing centralized SocketService...');

    // Subscribe to internal eventManager signals
    eventManager.on('telemetry:update', (payload) => this.handleTelemetryUpdate(payload));
    eventManager.on('robot:state', (payload) => this.handleRobotState(payload));
    eventManager.on('robot:connected', (payload) => this.handleRobotConnected(payload));
    eventManager.on('robot:disconnected', (payload) => this.handleRobotDisconnected(payload));
    eventManager.on('command:ack', (payload) => this.handleCommandAck(payload));
    eventManager.on('error', (payload) => this.handleError(payload));
  }

  // Deduplication check
  isDuplicateTelemetry(robotId, telemetryPayload) {
    // Generate a hash based on the content of the telemetry structure
    const contentToHash = {
      gps: telemetryPayload.gps,
      speed: telemetryPayload.speed,
      heading: telemetryPayload.heading,
      sensors: telemetryPayload.sensors
    };
    const hash = crypto.createHash('md5').update(JSON.stringify(contentToHash)).digest('hex');
    const key = `ROBOT_TELEMETRY_UPDATE:${robotId}:${hash}`;
    const now = Date.now();

    if (this.deduplicationCache.has(key)) {
      const lastTime = this.deduplicationCache.get(key);
      if (now - lastTime < 50) {
        return true;
      }
    }

    this.deduplicationCache.set(key, now);

    // Maintenance of the cache size
    if (this.deduplicationCache.size > 1000) {
      for (const [k, t] of this.deduplicationCache.entries()) {
        if (now - t > 5000) {
          this.deduplicationCache.delete(k);
        }
      }
    }

    return false;
  }

  // --- Handlers for Event Manager -> Socket.IO Broadcasting ---

  handleTelemetryUpdate(payload) {
    try {
      const { robotId, data } = payload;
      if (!robotId || !data) {
        logger.warn('SocketService: Invalid telemetry:update event structure');
        return;
      }

      // Convert coordinates (y -> lat, x -> lng) and other properties
      const lat = data.y !== undefined ? Number(data.y) : (data.gps?.lat || 0);
      const lng = data.x !== undefined ? Number(data.x) : (data.gps?.lng || 0);
      const alt = data.gps?.alt;

      // Convert yaw (radians) to heading (degrees) if heading is not present
      let heading = 0;
      if (data.heading !== undefined) {
        heading = Number(data.heading);
      } else if (data.yaw !== undefined) {
        // yaw to degrees conversion and clamp to 0-360
        heading = (data.yaw * 180 / Math.PI) % 360;
        if (heading < 0) heading += 360;
        // round to 2 decimal places to be neat
        heading = Math.round(heading * 100) / 100;
      }

      const speed = Math.max(0, Math.min(10, data.speed !== undefined ? Number(data.speed) : 0));
      const sensors = data.sensors || data.extra_sensor_data || {};

      // Determine correlationId - either use existing or generate a new one
      const correlationId = data.correlationId || crypto.randomUUID?.() || crypto.randomBytes(16).toString('hex');

      // ISO timestamp normalization
      const timestamp = data.timestamp 
        ? (typeof data.timestamp === 'number' ? new Date(data.timestamp).toISOString() : String(data.timestamp))
        : new Date().toISOString();

      const telemetryPayload = {
        gps: alt !== undefined ? { lat, lng, alt } : { lat, lng },
        speed,
        heading,
        sensors
      };

      // Check for telemetry duplicate
      if (this.isDuplicateTelemetry(robotId, telemetryPayload)) {
        logger.debug(`SocketService: Telemetry duplicate filtered for robot ${robotId}`);
        return;
      }

      // Construct ROBOT_TELEMETRY_UPDATE payload
      const standardPayload = {
        robotId,
        timestamp,
        telemetry: telemetryPayload,
        correlationId
      };

      // Validate standardized payload
      const { error } = validateRealtimePayload(robotTelemetryUpdateSchema, standardPayload);
      if (error) {
        logger.warn(`SocketService: ROBOT_TELEMETRY_UPDATE payload validation failed: ${error.message}`);
        return;
      }

      // Broad-broadcast check: enforce room-specific propagation
      const roomName = `robot:${robotId}`;
      
      // Dual-emission: Standard and Legacy
      this.io.to(roomName).emit('ROBOT_TELEMETRY_UPDATE', standardPayload);
      this.io.to(roomName).emit('telemetry:update', payload);

      logger.debug(`SocketService: Dual-emitted telemetry for robot ${robotId} to room ${roomName}`);

      // Extract and demultiplex battery state
      const batteryPercentage = data.battery !== undefined ? Number(data.battery) : data.percentage;
      const isCharging = data.charging !== undefined ? Boolean(data.charging) : (data.isCharging !== undefined ? Boolean(data.isCharging) : false);
      const voltage = data.voltage;

      if (batteryPercentage !== undefined) {
        const lastBat = this.lastBatteryState.get(robotId);
        if (!lastBat || lastBat.percentage !== batteryPercentage || lastBat.isCharging !== isCharging) {
          const batteryPayload = {
            robotId,
            percentage: batteryPercentage,
            isCharging,
            timestamp
          };
          if (voltage !== undefined) {
            batteryPayload.voltage = Number(voltage);
          }

          const { error: batError } = validateRealtimePayload(robotBatteryUpdateSchema, batteryPayload);
          if (batError) {
            logger.warn(`SocketService: ROBOT_BATTERY_UPDATE validation failed: ${batError.message}`);
          } else {
            this.io.to(roomName).emit('ROBOT_BATTERY_UPDATE', batteryPayload);
            this.lastBatteryState.set(robotId, { percentage: batteryPercentage, isCharging });
            logger.debug(`SocketService: Emitted ROBOT_BATTERY_UPDATE for robot ${robotId}`);
          }
        }
      }

    } catch (err) {
      logger.error('SocketService: Error handling telemetry:update', err);
    }
  }

  handleRobotState(payload) {
    try {
      const { robotId, state } = payload;
      if (!robotId || !state) {
        logger.warn('SocketService: Invalid robot:state event structure');
        return;
      }

      // Normalize status: Map raw values to standard online/offline/error/maintenance
      let status = 'online';
      const rawStatus = String(state.status || state.state || '').toLowerCase();
      if (['online', 'active', 'connected', 'running'].includes(rawStatus)) {
        status = 'online';
      } else if (['offline', 'disconnected', 'inactive'].includes(rawStatus)) {
        status = 'offline';
      } else if (['error', 'failed', 'fault'].includes(rawStatus)) {
        status = 'error';
      } else if (['maintenance', 'servicing'].includes(rawStatus)) {
        status = 'maintenance';
      }

      const rawLastSeen = state.lastSeen || state.timestamp;
      const lastSeen = rawLastSeen
        ? (typeof rawLastSeen === 'number' ? new Date(rawLastSeen).toISOString() : String(rawLastSeen))
        : new Date().toISOString();

      const mode = state.mode || 'idle';

      const standardPayload = {
        robotId,
        status,
        lastSeen,
        mode
      };

      const { error } = validateRealtimePayload(robotStatusUpdateSchema, standardPayload);
      if (error) {
        logger.warn(`SocketService: ROBOT_STATUS_UPDATE validation failed: ${error.message}`);
        return;
      }

      const roomName = `robot:${robotId}`;
      this.io.to(roomName).emit('ROBOT_STATUS_UPDATE', standardPayload);
      this.io.to(roomName).emit('robot:state', payload);

      logger.debug(`SocketService: Dual-emitted robot state for robot ${robotId}`);
    } catch (err) {
      logger.error('SocketService: Error handling robot:state', err);
    }
  }

  handleRobotConnected(payload) {
    try {
      const { robotId, timestamp } = payload;
      if (!robotId) {
        logger.warn('SocketService: Invalid robot:connected event structure');
        return;
      }

      const isoTimestamp = timestamp
        ? (typeof timestamp === 'number' ? new Date(timestamp).toISOString() : String(timestamp))
        : new Date().toISOString();

      // connectionId resolving
      const connectionId = payload.connectionId || crypto.randomUUID?.() || crypto.randomBytes(16).toString('hex');

      const standardPayload = {
        robotId,
        timestamp: isoTimestamp,
        connectionId
      };

      const { error } = validateRealtimePayload(robotConnectedSchema, standardPayload);
      if (error) {
        logger.warn(`SocketService: ROBOT_CONNECTED validation failed: ${error.message}`);
        return;
      }

      const roomName = `robot:${robotId}`;
      this.io.to(roomName).emit('ROBOT_CONNECTED', standardPayload);
      this.io.to(roomName).emit('robot:connected', payload);

      logger.info(`SocketService: Robot connected: ${robotId} (Session: ${connectionId})`);
    } catch (err) {
      logger.error('SocketService: Error handling robot:connected', err);
    }
  }

  handleRobotDisconnected(payload) {
    try {
      const { robotId, timestamp, reason } = payload;
      if (!robotId) {
        logger.warn('SocketService: Invalid robot:disconnected event structure');
        return;
      }

      const isoTimestamp = timestamp
        ? (typeof timestamp === 'number' ? new Date(timestamp).toISOString() : String(timestamp))
        : new Date().toISOString();

      const standardPayload = {
        robotId,
        timestamp: isoTimestamp,
        reason: reason || 'graceful'
      };

      const { error } = validateRealtimePayload(robotDisconnectedSchema, standardPayload);
      if (error) {
        logger.warn(`SocketService: ROBOT_DISCONNECTED validation failed: ${error.message}`);
        return;
      }

      const roomName = `robot:${robotId}`;
      this.io.to(roomName).emit('ROBOT_DISCONNECTED', standardPayload);
      this.io.to(roomName).emit('robot:disconnected', payload);

      logger.info(`SocketService: Robot disconnected: ${robotId} (Reason: ${reason || 'graceful'})`);
    } catch (err) {
      logger.error('SocketService: Error handling robot:disconnected', err);
    }
  }

  handleCommandAck(payload) {
    try {
      const { robotId, commandId, status, error: rawError } = payload;
      if (!robotId || !commandId || !status) {
        logger.warn('SocketService: Invalid command:ack event structure');
        return;
      }

      // Map raw status values to strictSuccessSuccessFailedInProgress enum
      let mappedStatus = 'success';
      const rawStatus = String(status).toLowerCase();
      if (['done', 'success', 'completed'].includes(rawStatus)) {
        mappedStatus = 'success';
      } else if (['failed', 'error', 'aborted', 'fail'].includes(rawStatus)) {
        mappedStatus = 'failed';
      } else if (['processing', 'moving', 'in_progress', 'pending'].includes(rawStatus)) {
        mappedStatus = 'in_progress';
      }

      const timestamp = payload.timestamp
        ? (typeof payload.timestamp === 'number' ? new Date(payload.timestamp).toISOString() : String(payload.timestamp))
        : new Date().toISOString();

      const standardPayload = {
        robotId,
        commandId,
        status: mappedStatus,
        timestamp
      };

      if (mappedStatus === 'failed') {
        standardPayload.error = rawError || 'Command execution failed';
      }

      const { error } = validateRealtimePayload(robotCommandAckSchema, standardPayload);
      if (error) {
        logger.warn(`SocketService: ROBOT_COMMAND_ACK validation failed: ${error.message}`);
        return;
      }

      const roomName = `robot:${robotId}`;
      this.io.to(roomName).emit('ROBOT_COMMAND_ACK', standardPayload);
      this.io.to(roomName).emit('command:ack', payload);

      logger.debug(`SocketService: Emitted ROBOT_COMMAND_ACK for robot ${robotId}`);
    } catch (err) {
      logger.error('SocketService: Error handling command:ack', err);
    }
  }

  handleError(payload) {
    try {
      const { robotId, error, code } = payload;
      if (!robotId) return;

      const roomName = `robot:${robotId}`;
      this.io.to(roomName).emit('ROBOT_ERROR', {
        robotId,
        message: error || 'An unknown error occurred',
        code: code || 'UNKNOWN_ERROR',
        timestamp: new Date().toISOString()
      });
      this.io.to(roomName).emit('error', payload);
    } catch (err) {
      logger.error('SocketService: Error handling error', err);
    }
  }
}

module.exports = new SocketService();
