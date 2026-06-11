const { Pool } = require('pg');
const config = require('../config/env');
const logger = require('../utils/logger');
const fs = require('fs');
const path = require('path');

const pool = new Pool({
  connectionString: config.db.url,
});

let isOfflineMode = false;

const mockDb = {
  users: [],
  robots: [],
  otps: [],
  refresh_tokens: [],
  telemetry: [],
};

const mockUuid = () => require('crypto').randomUUID?.() || require('crypto').randomBytes(16).toString('hex');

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
    logger.warn(`Error connecting to database. Continuing in offline mock memory mode. Connection issue: ${error.message}`);
    isOfflineMode = true;
    return false; // Return false instead of throwing to prevent crashing the server
  }
};

const query = async (text, params = []) => {
  if (!isOfflineMode) {
    try {
      return await pool.query(text, params);
    } catch (err) {
      // If a query fails due to connection loss mid-run, fallback to offline
      if (err.message.includes('connect') || err.message.includes('connection') || err.code === 'ECONNREFUSED') {
        logger.warn('PostgreSQL connection lost mid-run. Switching to offline mock mode.');
        isOfflineMode = true;
      } else {
        throw err;
      }
    }
  }

  const queryStr = text.trim().replace(/\s+/g, ' ');
  const normalizedParams = params.map(p => p === undefined ? null : p);

  // 1. Users Queries
  if (queryStr.includes('SELECT * FROM users WHERE email = $1') || queryStr.includes('SELECT id, email, name, is_verified FROM users WHERE email = $1')) {
    const email = normalizedParams[0];
    const user = mockDb.users.find(u => u.email === email);
    return { rows: user ? [user] : [] };
  }

  if (queryStr.includes('INSERT INTO users (email, password, name) VALUES ($1, $2, $3) RETURNING id, email, name, is_verified') || queryStr.includes('INSERT INTO users')) {
    const [email, password, name] = normalizedParams;
    const user = {
      id: mockUuid(),
      email,
      password,
      name,
      is_verified: false,
      created_at: new Date(),
      updated_at: new Date(),
    };
    mockDb.users.push(user);
    return { rows: [user] };
  }

  if (queryStr.includes('SELECT * FROM users WHERE id = $1') || queryStr.includes('SELECT id, email, name, is_verified FROM users WHERE id = $1')) {
    const id = normalizedParams[0];
    const user = mockDb.users.find(u => u.id === id);
    return { rows: user ? [user] : [] };
  }

  // 2. Refresh Tokens Queries
  if (queryStr.includes('INSERT INTO refresh_tokens')) {
    const [user_id, token, expires_at, revoked] = normalizedParams;
    const rt = {
      id: mockUuid(),
      user_id,
      token,
      expires_at: new Date(expires_at),
      revoked: Boolean(revoked),
      created_at: new Date(),
    };
    mockDb.refresh_tokens.push(rt);
    return { rows: [rt] };
  }

  if (queryStr.includes('SELECT * FROM refresh_tokens WHERE token = $1')) {
    const [token, user_id] = normalizedParams;
    const rt = mockDb.refresh_tokens.find(t => t.token === token && (!user_id || t.user_id === user_id) && !t.revoked);
    return { rows: rt ? [rt] : [] };
  }

  if (queryStr.includes('DELETE FROM refresh_tokens WHERE token = $1')) {
    const token = normalizedParams[0];
    mockDb.refresh_tokens = mockDb.refresh_tokens.filter(t => t.token !== token);
    return { rows: [] };
  }

  // 3. OTPs Queries
  if (queryStr.includes('INSERT INTO otps')) {
    const [user_id, code, expires_at] = normalizedParams;
    const otp = {
      id: mockUuid(),
      user_id,
      code,
      expires_at: new Date(expires_at),
      used: false,
      created_at: new Date(),
    };
    mockDb.otps.push(otp);
    return { rows: [otp] };
  }

  if (queryStr.includes('SELECT * FROM otps') || queryStr.includes('SELECT id FROM otps')) {
    const [user_id, code] = normalizedParams;
    const now = new Date();
    const otp = mockDb.otps
      .filter(o => o.user_id === user_id && o.code === code && !o.used && o.expires_at > now)
      .sort((a, b) => b.created_at - a.created_at)[0];
    return { rows: otp ? [otp] : [] };
  }

  if (queryStr.includes('UPDATE otps SET used = true WHERE id = $1')) {
    const id = normalizedParams[0];
    const otp = mockDb.otps.find(o => o.id === id);
    if (otp) otp.used = true;
    return { rows: [] };
  }

  // 4. Robots Queries
  if (queryStr.includes('INSERT INTO robots')) {
    const [name, type, status] = normalizedParams;
    const robot = {
      id: mockUuid(),
      name,
      type,
      status: status || 'registered',
      owner_id: mockDb.users[0]?.id || null,
      created_at: new Date(),
      updated_at: new Date(),
    };
    mockDb.robots.push(robot);
    return { rows: [robot] };
  }

  if (queryStr.includes('SELECT * FROM robots WHERE id = $1') || queryStr.includes('SELECT owner_id FROM robots WHERE id = $1')) {
    const id = normalizedParams[0];
    const robot = mockDb.robots.find(r => r.id === id);
    if (robot && !robot.owner_id && mockDb.users[0]) {
      robot.owner_id = mockDb.users[0].id;
    }
    return { rows: robot ? [robot] : [] };
  }

  if (queryStr.includes('SELECT * FROM robots ORDER BY created_at DESC') || queryStr.includes('SELECT * FROM robots')) {
    return { rows: mockDb.robots };
  }

  // 5. Telemetry Queries
  if (queryStr.includes('INSERT INTO telemetry')) {
    const [robot_id, data] = normalizedParams;
    const tel = {
      id: mockUuid(),
      robot_id,
      data,
      timestamp: new Date(),
    };
    mockDb.telemetry.push(tel);
    return { rows: [tel] };
  }

  if (queryStr.includes('SELECT * FROM telemetry WHERE robot_id = $1')) {
    const robot_id = normalizedParams[0];
    const limit = normalizedParams[1] || 100;
    const t = mockDb.telemetry
      .filter(item => item.robot_id === robot_id)
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
    return { rows: t };
  }

  logger.warn(`Unhandled query in offline mock mode: "${queryStr}"`);
  return { rows: [] };
};

module.exports = {
  pool,
  query,
  connectDatabase,
};
