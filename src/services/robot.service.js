const adapterRegistry = require('../adapters');
const { query } = require('../database/connection');
const logger = require('../utils/logger');

const register = async (robotData) => {
  const result = await query(
    'INSERT INTO robots (name, type, status) VALUES ($1, $2, $3) RETURNING *',
    [robotData.name, robotData.type, 'registered']
  );
  const robot = result.rows[0];
  logger.info(`Registered new robot: ${robot.id}`);
  return robot;
};

const getAll = async () => {
  const result = await query('SELECT * FROM robots ORDER BY created_at DESC');
  return result.rows;
};

const getById = async (id) => {
  const result = await query('SELECT * FROM robots WHERE id = $1', [id]);
  return result.rows[0];
};

const _getAdapterForRobot = async (id) => {
  const robot = await getById(id);
  if (!robot) {
    throw new Error('Robot not found');
  }
  return adapterRegistry.getAdapter(robot.type);
};

const sendCommand = async (id, commandType, payload) => {
  const adapter = await _getAdapterForRobot(id);
  return adapter.executeCommand(id, commandType, payload);
};

// --- Explicit API Abstractions ---

const moveRobot = async (id, x, y, speed) => {
  const adapter = await _getAdapterForRobot(id);
  return adapter.move(id, { x, y, speed });
};

const stopRobot = async (id) => {
  const adapter = await _getAdapterForRobot(id);
  return adapter.stop(id);
};

const panCamera = async (id, angle) => {
  const adapter = await _getAdapterForRobot(id);
  return adapter.panCamera(id, angle);
};

const speak = async (id, text) => {
  const adapter = await _getAdapterForRobot(id);
  return adapter.speak(id, text);
};

module.exports = {
  register,
  getAll,
  getById,
  sendCommand,
  moveRobot,
  stopRobot,
  panCamera,
  speak,
};


