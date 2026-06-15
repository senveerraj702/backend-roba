const mqtt = require('mqtt');
const config = require('../config/env');
const logger = require('../utils/logger');
const telemetryService = require('../services/telemetry.service');
const eventManager = require('./event.manager');
const sessionManager = require('./session.manager');

const setupMqtt = () => {
  // Fully silent when MQTT is not configured
  if (!config.mqtt || !config.mqtt.enabled || !config.mqtt.url) {
    logger.info('MQTT disabled - skipping');
    return;
  }

  const client = mqtt.connect(config.mqtt.url, {
    clientId: `roba-server-${Math.random().toString(16).substr(2, 8)}`,
    clean: true,
    connectTimeout: 4000,
    reconnectPeriod: 5000,
  });

  client.on('connect', () => {
    logger.info('Connected to MQTT broker (Bridge active)');
    
    // Subscribe to all required robot events
    const topics = [
      'robots/+/telemetry',
      'robots/+/state',
      'robots/+/connected',
      'robots/+/disconnected',
      'robots/+/command/ack',
      'robots/+/error'
    ];

    client.subscribe(topics, (err) => {
      if (err) {
        logger.error('Failed to subscribe to MQTT topics:', err);
      } else {
        logger.info(`Subscribed to core robot topics: ${topics.join(', ')}`);
      }
    });
  });

  client.on('message', async (topic, message) => {
    const parts = topic.split('/');
    if (parts.length < 3) return;

    const robotId = parts[1];
    const eventType = parts[2];
    
    let payload = {};
    try {
      if (message.length > 0) {
        payload = JSON.parse(message.toString());
      }
    } catch (err) {
      logger.error(`Failed to parse MQTT message on ${topic}`);
      return;
    }

    switch (eventType) {
      case 'telemetry':
        await telemetryService.saveTelemetry(robotId, payload);
        eventManager.emit('telemetry:update', { robotId, data: payload });
        break;
      
      case 'state':
        eventManager.emit('robot:state', { robotId, state: payload });
        break;

      case 'connected':
        sessionManager.setRobotStatus(robotId, 'online');
        eventManager.emit('robot:connected', { robotId, timestamp: payload.timestamp });
        break;

      case 'disconnected':
        sessionManager.setRobotStatus(robotId, 'offline');
        eventManager.emit('robot:disconnected', { robotId, timestamp: payload.timestamp, reason: payload.reason });
        break;

      case 'command':
        if (parts[3] === 'ack') {
          eventManager.emit('command:ack', { robotId, commandId: payload.commandId, status: payload.status });
        }
        break;
        
      case 'error':
        eventManager.emit('error', { robotId, error: payload.error, code: payload.code });
        break;

      // WebRTC signaling from Robot -> Web Client
      case 'webrtc':
        if (parts[3] === 'answer') {
          eventManager.emit('webrtc:robot-answer', { robotId, peerId: payload.peerId, answer: payload.answer });
        } else if (parts[3] === 'ice-candidate') {
          eventManager.emit('webrtc:robot-ice-candidate', { robotId, peerId: payload.peerId, candidate: payload.candidate });
        }
        break;

      default:
        logger.debug(`Unhandled MQTT event: ${eventType} from ${robotId}`);
    }
  });

  client.on('reconnect', () => {
    // Silent reconnect — avoids spamming logs when broker is temporarily unreachable
  });

  client.on('offline', () => {
    // Silent offline — broker unreachable, no log noise
  });

  client.on('error', (error) => {
    // Suppress connection errors silently to avoid log spam
    // Destroy the client to stop endless reconnection attempts
    if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND' || error.code === 'ETIMEDOUT') {
      client.end(true); // force close, stop reconnecting
    }
    // Only log non-connection errors that indicate a real problem
  });

  // Listen to event manager for outgoing commands from WebSockets to MQTT
  eventManager.on('command:send', ({ robotId, commandPayload }) => {
    const topic = `robots/${robotId}/command`;
    client.publish(topic, JSON.stringify(commandPayload), { qos: 1 }, (err) => {
      if (err) logger.error(`Failed to publish command to ${robotId}:`, err);
    });
  });

  // Listen to WebRTC signals going from Web Client -> Robot
  const publishWebRTC = (robotId, subtopic, payload) => {
    client.publish(`robots/${robotId}/webrtc/${subtopic}`, JSON.stringify(payload), { qos: 1 });
  };

  eventManager.on('webrtc:peer-joined', ({ robotId, peerId }) => publishWebRTC(robotId, 'joined', { peerId }));
  eventManager.on('webrtc:peer-left', ({ robotId, peerId }) => publishWebRTC(robotId, 'left', { peerId }));
  eventManager.on('webrtc:offer', ({ robotId, peerId, offer }) => publishWebRTC(robotId, 'offer', { peerId, offer }));
  eventManager.on('webrtc:ice-candidate', ({ robotId, peerId, candidate }) => publishWebRTC(robotId, 'ice-candidate', { peerId, candidate }));

  return client;
};

module.exports = setupMqtt;
