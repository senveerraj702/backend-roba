const knowledgeService = require('../services/knowledge.service');
const robotService = require('../services/robot.service');
const fs = require('fs');
const path = require('path');

const uploadKnowledge = async (req, res, next) => {
  try {
    const { id } = req.params;
    const robot = await robotService.getById(id);
    if (!robot) {
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(404).json({ message: 'Robot not found' });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'File is required' });
    }

    const ext = path.extname(req.file.originalname).toLowerCase();
    const mime = req.file.mimetype;
    let fileType;

    if (ext === '.pdf' || mime === 'application/pdf') {
      fileType = 'pdf';
    } else if (ext === '.txt' || mime === 'text/plain') {
      fileType = 'txt';
    } else if (mime.startsWith('video/') || ['.mp4', '.avi', '.mov', '.mkv', '.webm'].includes(ext)) {
      fileType = 'video';
    } else {
      if (fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({ message: 'Invalid file type. Allowed types are pdf, txt, or video.' });
    }

    const kb = await knowledgeService.addKnowledge(
      id,
      fileType,
      req.file.originalname,
      req.file.path,
      req.file.filename
    );

    res.status(201).json(kb);
  } catch (err) {
    if (req.file && fs.existsSync(req.file.path)) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (unlinkErr) {
        // ignore
      }
    }
    next(err);
  }
};

const getKnowledge = async (req, res, next) => {
  try {
    const { id } = req.params;
    const robot = await robotService.getById(id);
    if (!robot) {
      return res.status(404).json({ message: 'Robot not found' });
    }

    const knowledge = await knowledgeService.listKnowledge(id);
    res.status(200).json(knowledge);
  } catch (err) {
    next(err);
  }
};

const deleteKnowledge = async (req, res, next) => {
  try {
    const { id, fileId } = req.params;
    const robot = await robotService.getById(id);
    if (!robot) {
      return res.status(404).json({ message: 'Robot not found' });
    }

    const kb = await knowledgeService.removeKnowledge(id, fileId);
    if (!kb) {
      return res.status(404).json({ message: 'Knowledge file not found' });
    }
    res.status(200).json({ message: 'Knowledge file removed successfully', knowledge: kb });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  uploadKnowledge,
  getKnowledge,
  deleteKnowledge,
};
