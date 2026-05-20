const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure upload directories exist
const faceDir = path.join(__dirname, '../../uploads/faces');
const knowledgeDir = path.join(__dirname, '../../uploads/knowledge');

if (!fs.existsSync(faceDir)) {
  fs.mkdirSync(faceDir, { recursive: true });
}
if (!fs.existsSync(knowledgeDir)) {
  fs.mkdirSync(knowledgeDir, { recursive: true });
}

// Storage for faces
const faceStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, faceDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  },
});

// Storage for knowledge
const knowledgeStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, knowledgeDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  },
});

const faceUpload = multer({ storage: faceStorage });
const knowledgeUpload = multer({ storage: knowledgeStorage });

module.exports = {
  faceUpload,
  knowledgeUpload,
};
