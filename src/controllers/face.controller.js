const faceService = require('../services/face.service');
const robotService = require('../services/robot.service');

const uploadFace = async (req, res, next) => {
  try {
    const { id } = req.params;
    const robot = await robotService.getById(id);
    if (!robot) {
      return res.status(404).json({ message: 'Robot not found' });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'Photo file is required' });
    }

    const { personName, confidence } = req.body;
    if (!personName) {
      return res.status(400).json({ message: 'personName is required' });
    }

    const confVal = confidence ? parseFloat(confidence) : 1.0;
    if (isNaN(confVal)) {
      return res.status(400).json({ message: 'confidence must be a number' });
    }

    const photoUrl = `/uploads/faces/${req.file.filename}`;
    const face = await faceService.addFace(id, personName, photoUrl, confVal);
    res.status(201).json(face);
  } catch (err) {
    next(err);
  }
};

const getFaces = async (req, res, next) => {
  try {
    const { id } = req.params;
    const robot = await robotService.getById(id);
    if (!robot) {
      return res.status(404).json({ message: 'Robot not found' });
    }

    const faces = await faceService.listFaces(id);
    res.status(200).json(faces);
  } catch (err) {
    next(err);
  }
};

const deleteFace = async (req, res, next) => {
  try {
    const { id, faceId } = req.params;
    const robot = await robotService.getById(id);
    if (!robot) {
      return res.status(404).json({ message: 'Robot not found' });
    }

    const face = await faceService.removeFace(id, faceId);
    if (!face) {
      return res.status(404).json({ message: 'Face not found' });
    }
    res.status(200).json({ message: 'Face removed successfully', face });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  uploadFace,
  getFaces,
  deleteFace,
};
