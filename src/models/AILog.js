const mongoose = require('mongoose');

const aiLogSchema = new mongoose.Schema({
  robotId: {
    type: String,
    required: true,
    trim: true,
  },
  provider: {
    type: String,
    required: true,
    enum: ['claude', 'openai'],
  },
  prompt: {
    type: String,
    required: true,
  },
  response: {
    type: String,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const AILog = mongoose.model('AILog', aiLogSchema);

module.exports = AILog;
