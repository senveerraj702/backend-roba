const bcrypt = require('bcryptjs');
const { query } = require('../database/connection');
const otpService = require('./otp.service');
const logger = require('../utils/logger');

/**
 * Creates an Error with an HTTP statusCode attached.
 */
const createError = (message, statusCode) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
};

const getUserByEmail = async (email) => {
  const result = await query('SELECT * FROM users WHERE email = $1', [email]);
  return result.rows[0];
};

const createUser = async (userData) => {
  if (await getUserByEmail(userData.email)) {
    throw createError('Email already taken', 409);
  }

  const hashedPassword = await bcrypt.hash(userData.password, 10);
  const result = await query(
    'INSERT INTO users (email, password, name) VALUES ($1, $2, $3) RETURNING id, email, name, role, is_verified',
    [userData.email, hashedPassword, userData.name]
  );
  return result.rows[0];
};

const loginUserWithEmailAndPassword = async (email, password) => {
  const user = await getUserByEmail(email);
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw createError('Incorrect email or password', 401);
  }
  return user;
};

const logout = async (refreshToken) => {
  // No-op for Supabase Auth migration
};

const refreshAuth = async (refreshToken) => {
  throw createError('Please authenticate', 401);
};

const requestOtp = async (email) => {
  const user = await getUserByEmail(email);
  if (!user) {
    throw createError('User not found', 404);
  }
  const code = await otpService.generateOtp(user.id);
  logger.info(`Generated OTP for ${email}: ${code} (Do not log this in production!)`);
  // Here you would trigger an email/SMS integration service
};

const verifyOtp = async (email, code) => {
  const user = await getUserByEmail(email);
  if (!user) {
    throw createError('User not found', 404);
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
