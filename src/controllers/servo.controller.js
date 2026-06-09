const servoService = require('../services/servo.service');
const logger = require('../utils/logger');

const getCalibration = async (req, res, next) => {
  try {
    const calibration = servoService.getCalibration();
    return res.status(200).json({
      success: true,
      calibration
    });
  } catch (error) {
    logger.error('Failed to get servo calibration parameters.', error);
    next(error);
  }
};

const saveCalibration = async (req, res, next) => {
  try {
    const updated = servoService.saveCalibration(req.body);
    return res.status(200).json({
      success: true,
      message: 'Servo calibration limits saved successfully.',
      calibration: updated
    });
  } catch (error) {
    logger.error('Failed to save servo calibration settings.', error);
    next(error);
  }
};

const controlServos = async (req, res, next) => {
  try {
    const { component, values } = req.body;
    if (!component || !values) {
      return res.status(400).json({
        success: false,
        message: 'Parameters "component" and "values" are required.'
      });
    }

    const result = await servoService.controlServos(component, values);
    return res.status(200).json(result);
  } catch (error) {
    logger.error(`Error controlling servos for component ${req.body.component}`, error);
    next(error);
  }
};

const speak = async (req, res, next) => {
  try {
    const { text } = req.body;
    if (!text) {
      return res.status(400).json({
        success: false,
        message: 'Parameter "text" is required.'
      });
    }

    const result = await servoService.speakText(text);
    return res.status(200).json(result);
  } catch (error) {
    logger.error('Failed to execute speak request.', error);
    next(error);
  }
};

module.exports = {
  getCalibration,
  saveCalibration,
  controlServos,
  speak
};
