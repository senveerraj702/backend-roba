const jwt = require('jsonwebtoken');
const moment = require('moment');
const config = require('../config/env');
const { query } = require('../database/connection');

const generateToken = (userId, expires, secret = config.jwt.secret) => {
  const payload = {
    sub: userId,
    iat: moment().unix(),
    exp: expires.unix(),
  };
  return jwt.sign(payload, secret);
};

const saveToken = async (token, userId, expires, revoked = false) => {
  await query(
    'INSERT INTO refresh_tokens (user_id, token, expires_at, revoked) VALUES ($1, $2, $3, $4)',
    [userId, token, expires.toDate(), revoked]
  );
};

const verifyToken = async (token) => {
  const payload = jwt.verify(token, config.jwt.refreshSecret);
  const result = await query('SELECT * FROM refresh_tokens WHERE token = $1 AND user_id = $2 AND revoked = false', [
    token,
    payload.sub,
  ]);
  
  if (result.rows.length === 0) {
    throw new Error('Token not found or revoked');
  }
  return result.rows[0];
};

const generateAuthTokens = async (user) => {
  const accessTokenExpires = moment().add(config.jwt.accessExpirationMinutes, 'minutes');
  const accessToken = generateToken(user.id, accessTokenExpires);

  const refreshTokenExpires = moment().add(config.jwt.refreshExpirationDays, 'days');
  const refreshToken = generateToken(user.id, refreshTokenExpires, config.jwt.refreshSecret);
  
  await saveToken(refreshToken, user.id, refreshTokenExpires);

  return {
    access: {
      token: accessToken,
      expires: accessTokenExpires.toDate(),
    },
    refresh: {
      token: refreshToken,
      expires: refreshTokenExpires.toDate(),
    },
  };
};

const removeToken = async (refreshToken) => {
  await query('DELETE FROM refresh_tokens WHERE token = $1', [refreshToken]);
};

module.exports = {
  generateToken,
  saveToken,
  verifyToken,
  generateAuthTokens,
  removeToken,
};
