const express = require('express');
const robotController = require('../controllers/robot.controller');
const faceController = require('../controllers/face.controller');
const knowledgeController = require('../controllers/knowledge.controller');
const auth = require('../middlewares/auth');
const { faceUpload, knowledgeUpload } = require('../utils/multer');

const router = express.Router();

// Public routes (if any)
// ...

// Protected routes
router.use(auth);

router.post('/', robotController.registerRobot);
router.get('/', robotController.getRobots);
router.get('/:id', robotController.getRobot);
router.post('/:id/command', robotController.sendCommand);

// Face Vault sub-resources
router.post('/:id/faces', faceUpload.single('photo'), faceController.uploadFace);
router.get('/:id/faces', faceController.getFaces);
router.delete('/:id/faces/:faceId', faceController.deleteFace);

// Knowledge Base sub-resources
router.post('/:id/knowledge', knowledgeUpload.single('file'), knowledgeController.uploadKnowledge);
router.get('/:id/knowledge', knowledgeController.getKnowledge);
router.delete('/:id/knowledge/:fileId', knowledgeController.deleteKnowledge);

module.exports = router;
