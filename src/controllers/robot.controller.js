const robotService = require('../services/robot.service');

const registerRobot = async (req, res, next) => {
  try {
    const robot = await robotService.register(req.body);
    res.status(201).json(robot);
  } catch (err) {
    next(err);
  }
};

const getRobots = async (req, res, next) => {
  try {
    const robots = await robotService.getAll();
    res.status(200).json(robots);
  } catch (err) {
    next(err);
  }
};

const getRobot = async (req, res, next) => {
  try {
    const robot = await robotService.getById(req.params.id);
    if (!robot) {
      return res.status(404).json({ message: 'Robot not found' });
    }
    res.status(200).json(robot);
  } catch (err) {
    next(err);
  }
};

const sendCommand = async (req, res, next) => {
  try {
    const { commandType, payload } = req.body;
    if (!commandType) {
      return res.status(400).json({ message: 'commandType is required' });
    }
    const result = await robotService.sendCommand(req.params.id, commandType, payload || {});
    res.status(200).json({ success: true, result });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  registerRobot,
  getRobots,
  getRobot,
  sendCommand,
};
