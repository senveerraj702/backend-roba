const integrationService = require('../services/integration.service');

const connectIntegration = async (req, res, next) => {
  try {
    const { type } = req.params;
    const allowedTypes = ['whatsapp', 'google', 'dropbox', 'google-calendar', 'google-drive', 'gmail'];
    if (!allowedTypes.includes(type)) {
      return res.status(400).json({ message: 'Invalid integration type' });
    }

    const config = req.body.config || req.body;
    const integration = await integrationService.connect(req.user.id, type, config);
    res.status(200).json(integration);
  } catch (err) {
    next(err);
  }
};

const disconnectIntegration = async (req, res, next) => {
  try {
    const { type } = req.params;
    const allowedTypes = ['whatsapp', 'google', 'dropbox', 'google-calendar', 'google-drive', 'gmail'];
    if (!allowedTypes.includes(type)) {
      return res.status(400).json({ message: 'Invalid integration type' });
    }

    const integration = await integrationService.disconnect(req.user.id, type);
    if (!integration) {
      return res.status(404).json({ message: 'Integration not found' });
    }
    res.status(200).json(integration);
  } catch (err) {
    next(err);
  }
};

const getActiveIntegrations = async (req, res, next) => {
  try {
    const integrations = await integrationService.listActive(req.user.id);
    res.status(200).json(integrations);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  connectIntegration,
  disconnectIntegration,
  getActiveIntegrations,
};
