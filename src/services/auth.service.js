const bcrypt = require('bcryptjs');
const { query } = require('../database/connection');
const tokenService = require('./token.service');
const otpService = require('./otp.service');
const logger = require('../utils/logger');

const getUserByEmail = async (email) => {
  const result = await query('SELECT * FROM users WHERE email = $1', [email]);
  return result.rows[0];
};

const createUser = async (userData) => {
  if (await getUserByEmail(userData.email)) {
    throw new Error('Email already taken');
  }
  
  const hashedPassword = await bcrypt.hash(userData.password, 10);
  const result = await query(
    'INSERT INTO users (email, password, name) VALUES ($1, $2, $3) RETURNING id, email, name, is_verified',
    [userData.email, hashedPassword, userData.name]
  );
  return result.rows[0];
};

const loginUserWithEmailAndPassword = async (email, password) => {
  const user = await getUserByEmail(email);
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new Error('Incorrect email or password');
  }
  return user;
};

const logout = async (refreshToken) => {
  await tokenService.removeToken(refreshToken);
};

const refreshAuth = async (refreshToken) => {
  try {
    const refreshTokenDoc = await tokenService.verifyToken(refreshToken);
    const result = await query('SELECT * FROM users WHERE id = $1', [refreshTokenDoc.user_id]);
    const user = result.rows[0];
    if (!user) {
      throw new Error();
    }
    await tokenService.removeToken(refreshToken);
    return tokenService.generateAuthTokens(user);
  } catch (error) {
    throw new Error('Please authenticate', { cause: error });
  }
};

const requestOtp = async (email) => {
  const user = await getUserByEmail(email);
  if (!user) {
    throw new Error('User not found');
  }
  const code = await otpService.generateOtp(user.id);
  logger.info(`Generated OTP for ${email}: ${code} (Do not log this in production!)`);
  // Here you would trigger an email/SMS integration service
};

const verifyOtp = async (email, code) => {
  const user = await getUserByEmail(email);
  if (!user) {
    throw new Error('User not found');
  }
  await otpService.verifyOtp(user.id, code);
  return user;
};

module.exports = {
  getUserByEmail,
  createUser,
  loginUserWithEmailAndPassword,
  logout,
  refreshAuth,
  requestOtp,
  verifyOtp,
};
