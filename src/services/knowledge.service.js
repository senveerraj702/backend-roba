const { query } = require('../database/connection');
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');
const { baseUploadDir } = require('../utils/multer');

const addKnowledge = async (robotId, type, filename, filePath, diskFilename) => {
  logger.info(`Adding knowledge for robot ${robotId}: type=${type}, filename=${filename}`);
  let content;

  if (type === 'txt') {
    try {
      content = fs.readFileSync(filePath, 'utf8');
      fs.unlinkSync(filePath);
      logger.info(`Extracted text content and deleted disk file for: ${filePath}`);
    } catch (error) {
      logger.error(`Error reading text file: ${filePath}`, error);
      throw new Error(`Failed to read text file: ${error.message}`, { cause: error });
    }
  } else {
    content = `/uploads/knowledge/${diskFilename}`;
  }

  const result = await query(
    'INSERT INTO knowledge_base (robot_id, type, filename, content) VALUES ($1, $2, $3, $4) RETURNING id, robot_id AS "robotId", type, filename, content, created_at AS "createdAt"',
    [robotId, type, filename, content]
  );
  return result.rows[0];
};

const listKnowledge = async (robotId) => {
  logger.info(`Listing knowledge for robot ${robotId}`);
  const result = await query(
    'SELECT id, robot_id AS "robotId", type, filename, content, created_at AS "createdAt" FROM knowledge_base WHERE robot_id = $1',
    [robotId]
  );
  return result.rows;
};

const removeKnowledge = async (robotId, fileId) => {
  logger.info(`Removing knowledge ${fileId} for robot ${robotId}`);
  const result = await query(
    'DELETE FROM knowledge_base WHERE id = $1 AND robot_id = $2 RETURNING id, robot_id AS "robotId", type, filename, content, created_at AS "createdAt"',
    [fileId, robotId]
  );
  const kb = result.rows[0];
  if (!kb) {
    return null;
  }

  if (kb.type !== 'txt' && kb.content) {
    const relativePath = kb.content.replace(/^\/uploads\//, '');
    const filePath = path.join(baseUploadDir, relativePath);
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        logger.info(`Deleted knowledge file: ${filePath}`);
      }
    } catch (error) {
      logger.error(`Failed to delete knowledge file: ${filePath}`, error);
    }
  }

  return kb;
};

module.exports = {
  addKnowledge,
  listKnowledge,
  removeKnowledge,
};
