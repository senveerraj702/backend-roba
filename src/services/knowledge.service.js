const { KnowledgeBase } = require('../models');
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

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

  return await KnowledgeBase.create({
    robotId,
    type,
    filename,
    content,
  });
};

const listKnowledge = async (robotId) => {
  logger.info(`Listing knowledge for robot ${robotId}`);
  return await KnowledgeBase.find({ robotId });
};

const removeKnowledge = async (robotId, fileId) => {
  logger.info(`Removing knowledge ${fileId} for robot ${robotId}`);
  const kb = await KnowledgeBase.findOneAndDelete({ _id: fileId, robotId });
  if (!kb) {
    return null;
  }

  if (kb.type !== 'txt' && kb.content) {
    const filePath = path.join(__dirname, '../../', kb.content);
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
