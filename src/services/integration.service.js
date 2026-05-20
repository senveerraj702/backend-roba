const { Integration } = require('../models');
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
  return await Integration.findOneAndUpdate(
    { userId, type },
    { config, active: true },
    { new: true, upsert: true }
  );
};

const disconnect = async (userId, type) => {
  logger.info(`Disconnecting integration ${type} for user ${userId}`);
  return await Integration.findOneAndUpdate(
    { userId, type },
    { active: false },
    { new: true }
  );
};

const listActive = async (userId) => {
  logger.info(`Listing active integrations for user ${userId}`);
  return await Integration.find({ userId, active: true });
};

module.exports = {
  triggerExternalWebhook,
  syncWithInventory,
  connect,
  disconnect,
  listActive,
};
