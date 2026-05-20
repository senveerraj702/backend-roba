const mongoose = require('mongoose');
const config = require('../config/env');
const logger = require('../utils/logger');

const connectMongo = async () => {
  try {
    await mongoose.connect(config.mongodb.url);
    logger.info('Connected to MongoDB Database successfully');
    return true;
  } catch (error) {
    logger.error(`Error connecting to MongoDB database. Please check MONGODB_URI and ensure MongoDB is running. Connection issue: ${error.message}`, error);
    throw error;
  }
};

module.exports = {
  connectMongo,
};
