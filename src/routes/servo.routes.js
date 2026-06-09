const express = require('express');
const servoController = require('../controllers/servo.controller');
const auth = require('../middlewares/auth');

const router = express.Router();

const adminOnly = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Forbidden: Admin access required' });
  }
  next();
};

// Require authentication and admin credentials for all servo control/calibration actions
router.use(auth);
router.use(adminOnly);

router.get('/calibration', servoController.getCalibration);
router.post('/calibration', servoController.saveCalibration);
router.post('/control', servoController.controlServos);
router.post('/speak', servoController.speak);

module.exports = router;
