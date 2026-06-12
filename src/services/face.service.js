const { query } = require('../database/connection');
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');
const { baseUploadDir } = require('../utils/multer');

const addFace = async (robotId, personName, photoUrl, confidence) => {
  logger.info(`Adding face for robot ${robotId}: ${personName}`);
  const result = await query(
    'INSERT INTO face_vault (robot_id, person_name, photo_url, confidence) VALUES ($1, $2, $3, $4) RETURNING id, robot_id AS "robotId", person_name AS "personName", photo_url AS "photoUrl", confidence, last_seen AS "lastSeen"',
    [robotId, personName, photoUrl, confidence]
  );
  return result.rows[0];
};

const listFaces = async (robotId) => {
  logger.info(`Listing faces for robot ${robotId}`);
  const result = await query(
    'SELECT id, robot_id AS "robotId", person_name AS "personName", photo_url AS "photoUrl", confidence, last_seen AS "lastSeen" FROM face_vault WHERE robot_id = $1',
    [robotId]
  );
  return result.rows;
};

const removeFace = async (robotId, faceId) => {
  logger.info(`Removing face ${faceId} for robot ${robotId}`);
  const result = await query(
    'DELETE FROM face_vault WHERE id = $1 AND robot_id = $2 RETURNING id, robot_id AS "robotId", person_name AS "personName", photo_url AS "photoUrl", confidence, last_seen AS "lastSeen"',
    [faceId, robotId]
  );
  const face = result.rows[0];
  if (!face) {
    return null;
  }

  if (face.photoUrl) {
    // face.photoUrl is like "/uploads/faces/filename.jpg" - strip the leading /uploads to get the sub-path
    const relativePath = face.photoUrl.replace(/^\/uploads\//, '');
    const filePath = path.join(baseUploadDir, relativePath);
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
