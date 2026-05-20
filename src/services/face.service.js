const { FaceVault } = require('../models');
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

const addFace = async (robotId, personName, photoUrl, confidence) => {
  logger.info(`Adding face for robot ${robotId}: ${personName}`);
  return await FaceVault.create({
    robotId,
    personName,
    photoUrl,
    confidence,
  });
};

const listFaces = async (robotId) => {
  logger.info(`Listing faces for robot ${robotId}`);
  return await FaceVault.find({ robotId });
};

const removeFace = async (robotId, faceId) => {
  logger.info(`Removing face ${faceId} for robot ${robotId}`);
  const face = await FaceVault.findOneAndDelete({ _id: faceId, robotId });
  if (!face) {
    return null;
  }

  if (face.photoUrl) {
    const filePath = path.join(__dirname, '../../', face.photoUrl);
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        logger.info(`Deleted face photo file: ${filePath}`);
      }
    } catch (error) {
      logger.error(`Failed to delete face photo file: ${filePath}`, error);
    }
  }

  return face;
};

module.exports = {
  addFace,
  listFaces,
  removeFace,
};
