const logger = require('../utils/logger');
const { query } = require('../database/connection');

const saveTelemetry = async (robotId, data) => {
  try {
    await query(
      'INSERT INTO telemetry (robot_id, data) VALUES ($1, $2)',
      [robotId, data]
    );
    logger.debug(`Saved telemetry for robot: ${robotId}`);
  } catch (err) {
    logger.error('Failed to save telemetry to DB:', err);
  }
};

const getTelemetryHistory = async (robotId, limit = 100) => {
  const result = await query(
    'SELECT * FROM telemetry WHERE robot_id = $1 ORDER BY timestamp DESC LIMIT $2',
    [robotId, limit]
  );
  return result.rows;
};

module.exports = {
  saveTelemetry,
  getTelemetryHistory,
};

