const express = require('express');
const robotRoutes = require('./robot.routes');
const authRoutes = require('./auth.routes');
const integrationRoutes = require('./integration.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/robots', robotRoutes);
router.use('/integrations', integrationRoutes);

// Health check
router.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date() });
});

module.exports = router;

