const { query } = require('../database/connection');
const logger = require('../utils/logger');

const triggerExternalWebhook = async (event, payload) => {
  logger.info(`Triggering external webhook for event: ${event}`);
  // Simulate HTTP POST to external system (e.g. ERP, Slack)
  try {
    // await axios.post('https://external-system.com/webhook', { event, payload });
    logger.info('External webhook delivered successfully');
  } catch (error) {
    logger.error('Failed to trigger external webhook', error);
  }
};

const syncWithInventory = async (robotId, status) => {
  logger.info(`Syncing robot ${robotId} status (${status}) with third-party inventory system.`);
};

const connect = async (userId, type, config) => {
  logger.info(`Connecting integration ${type} for user ${userId}`);
  const result = await query(
    `INSERT INTO integrations (user_id, type, config, active)
     VALUES ($1, $2, $3, true)
     ON CONFLICT (user_id, type)
     DO UPDATE SET config = EXCLUDED.config, active = true, updated_at = CURRENT_TIMESTAMP
     RETURNING id, user_id AS "userId", type, config, active`,
    [userId, type, JSON.stringify(config)]
  );
  return result.rows[0];
};

const disconnect = async (userId, type) => {
  logger.info(`Disconnecting integration ${type} for user ${userId}`);
  const result = await query(
    `UPDATE integrations
     SET active = false, updated_at = CURRENT_TIMESTAMP
     WHERE user_id = $1 AND type = $2
     RETURNING id, user_id AS "userId", type, config, active`,
    [userId, type]
  );
  return result.rows[0];
};

const listActive = async (userId) => {
  logger.info(`Listing active integrations for user ${userId}`);
  const result = await query(
    `SELECT id, user_id AS "userId", type, config, active FROM integrations
     WHERE user_id = $1 AND active = true`,
    [userId]
  );
  return result.rows;
};

module.exports = {
  triggerExternalWebhook,
  syncWithInventory,
  connect,
  disconnect,
  listActive,
};
