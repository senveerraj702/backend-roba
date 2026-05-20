const { query } = require('../database/connection');
const moment = require('moment');

const generateOtp = async (userId) => {
  // Simple 6 digit generator
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = moment().add(10, 'minutes').toDate();

  await query(
    'INSERT INTO otps (user_id, code, expires_at) VALUES ($1, $2, $3)',
    [userId, code, expiresAt]
  );

  return code;
};

const verifyOtp = async (userId, code) => {
  const result = await query(
    'SELECT * FROM otps WHERE user_id = $1 AND code = $2 AND used = false AND expires_at > $3 ORDER BY created_at DESC LIMIT 1',
    [userId, code, moment().toDate()]
  );

  if (result.rows.length === 0) {
    throw new Error('Invalid or expired OTP');
  }

  // Mark as used
  await query('UPDATE otps SET used = true WHERE id = $1', [result.rows[0].id]);
  return true;
};

module.exports = {
  generateOtp,
  verifyOtp,
};
