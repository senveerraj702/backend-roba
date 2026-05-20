const { Pool } = require('pg');
const config = require('../config/env');
const logger = require('../utils/logger');
const fs = require('fs');
const path = require('path');

const pool = new Pool({
  connectionString: config.db.url,
});

const connectDatabase = async () => {
  try {
    const client = await pool.connect();
    logger.info('Connected to PostgreSQL Database successfully');
    
    // Optionally auto-run schema migrations in dev
    if (config.env === 'development') {
      const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
      await client.query(schemaSql);
      logger.info('Database schema migration applied');
    }
    
    client.release();
    return true;
  } catch (error) {
    logger.error(`Error connecting to database. Please check DATABASE_URL and ensure Postgres is running. Host/Connection issue: ${error.message}`, error);
    throw error;
  }
};

const query = (text, params) => pool.query(text, params);

module.exports = {
  pool,
  query,
  connectDatabase,
};
