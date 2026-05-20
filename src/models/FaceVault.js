const mongoose = require('mongoose');

const faceVaultSchema = new mongoose.Schema({
  robotId: {
    type: String,
    required: true,
    trim: true,
  },
  personName: {
    type: String,
    required: true,
    trim: true,
  },
  photoUrl: {
    type: String,
    required: true,
    trim: true,
  },
  confidence: {
    type: Number,
    required: true,
  },
  lastSeen: {
    type: Date,
    default: Date.now,
  },
});

const FaceVault = mongoose.model('FaceVault', faceVaultSchema);

module.exports = FaceVault;
