const Joi = require('joi');

const robotConnectedSchema = Joi.object({
  robotId: Joi.string().guid().required(),
  timestamp: Joi.string().isoDate().required(),
  connectionId: Joi.string().required()
});

const robotDisconnectedSchema = Joi.object({
  robotId: Joi.string().guid().required(),
  timestamp: Joi.string().isoDate().required(),
  reason: Joi.string().required()
});

const robotStatusUpdateSchema = Joi.object({
  robotId: Joi.string().guid().required(),
  status: Joi.string().valid('online', 'offline', 'error', 'maintenance').required(),
  lastSeen: Joi.string().isoDate().required(),
  mode: Joi.string().required()
});

const robotTelemetryUpdateSchema = Joi.object({
  robotId: Joi.string().guid().required(),
  timestamp: Joi.string().isoDate().required(),
  telemetry: Joi.object({
    gps: Joi.object({
      lat: Joi.number().min(-90).max(90).required(),
      lng: Joi.number().min(-180).max(180).required(),
      alt: Joi.number().optional()
    }).required(),
    speed: Joi.number().min(0).max(10).required(),
    heading: Joi.number().min(0).max(360).required(),
    sensors: Joi.object().pattern(Joi.string(), Joi.any()).required()
  }).required(),
  correlationId: Joi.string().optional()
});

const robotBatteryUpdateSchema = Joi.object({
  robotId: Joi.string().guid().required(),
  percentage: Joi.number().integer().min(0).max(100).required(),
  voltage: Joi.number().optional(),
  isCharging: Joi.boolean().required(),
  timestamp: Joi.string().isoDate().required()
});

const robotCommandAckSchema = Joi.object({
  robotId: Joi.string().guid().required(),
  commandId: Joi.string().guid().required(),
  status: Joi.string().valid('success', 'failed', 'in_progress').required(),
  error: Joi.string().optional(),
  timestamp: Joi.string().isoDate().required()
});

/**
 * Validates a payload against a given schema
 * @param {Joi.ObjectSchema} schema 
 * @param {Object} data 
 * @returns {Object} { error, value }
 */
const validateRealtimePayload = (schema, data) => {
  return schema.validate(data, { abortEarly: false });
};

module.exports = {
  robotConnectedSchema,
  robotDisconnectedSchema,
  robotStatusUpdateSchema,
  robotTelemetryUpdateSchema,
  robotBatteryUpdateSchema,
  robotCommandAckSchema,
  validateRealtimePayload
};
