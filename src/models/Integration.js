const mongoose = require('mongoose');

const integrationSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true,
    trim: true,
  },
  type: {
    type: String,
    required: true,
    enum: ['whatsapp', 'google', 'dropbox', 'google-calendar', 'google-drive', 'gmail'],
  },
  config: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  active: {
    type: Boolean,
    default: true,
  },
});

const Integration = mongoose.model('Integration', integrationSchema);

module.exports = Integration;
