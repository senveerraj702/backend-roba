const authService = require('../services/auth.service');
const tokenService = require('../services/token.service');

const register = async (req, res, next) => {
  try {
    const user = await authService.createUser(req.body);
    const tokens = await tokenService.generateAuthTokens(user);
    res.status(201).send({ user, tokens });
  } catch (error) {
    next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await authService.loginUserWithEmailAndPassword(email, password);
    const tokens = await tokenService.generateAuthTokens(user);
    const { password: _, ...userWithoutPassword } = user;
    res.send({ user: userWithoutPassword, tokens });
  } catch (error) {
    next(error);
  }
};

const logout = async (req, res, next) => {
  try {
    await authService.logout(req.body.refreshToken);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};

const refreshTokens = async (req, res, next) => {
  try {
    const tokens = await authService.refreshAuth(req.body.refreshToken);
    res.send({ ...tokens });
  } catch (error) {
    next(error);
  }
};

const requestOtp = async (req, res, next) => {
  try {
    await authService.requestOtp(req.body.email);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};

const verifyOtp = async (req, res, next) => {
  try {
    const user = await authService.verifyOtp(req.body.email, req.body.code);
    const tokens = await tokenService.generateAuthTokens(user);
    const { password: _, ...userWithoutPassword } = user;
    res.send({ user: userWithoutPassword, tokens });
  } catch (error) {
    next(error);
  }
};

const getCurrentUser = async (req, res) => {
  res.send(req.user);
};

module.exports = {
  register,
  login,
  logout,
  refreshTokens,
  requestOtp,
  verifyOtp,
  getCurrentUser,
};
