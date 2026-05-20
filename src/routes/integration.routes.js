const express = require('express');
const integrationController = require('../controllers/integration.controller');
const auth = require('../middlewares/auth');

const router = express.Router();

// All integration routes are protected
router.use(auth);

router.post('/:type/connect', integrationController.connectIntegration);
router.delete('/:type/disconnect', integrationController.disconnectIntegration);
router.get('/', integrationController.getActiveIntegrations);

module.exports = router;
