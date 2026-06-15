const authService = require('../services/auth.service');
const supabaseService = require('../services/supabase.service');
const otpService = require('../services/otp.service');
const resendService = require('../services/resend.service');

const register = async (req, res, next) => {
  try {
    const user = await authService.createUser(req.body);
    const code = await otpService.generateOtp(user.id);
    await resendService.sendOtpEmail(user.email, code);
    res.status(200).json({ requireOtp: true, email: user.email, message: 'Registration successful. OTP sent to email.' });
  } catch (error) {
    next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await authService.loginUserWithEmailAndPassword(email, password);
    const code = await otpService.generateOtp(user.id);
    await resendService.sendOtpEmail(user.email, code);
    res.status(200).json({ requireOtp: true, email: user.email, message: 'Password accepted. OTP sent to email.' });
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

const sendOtp = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await authService.getUserByEmail(email);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    const code = await otpService.generateOtp(user.id);
    await resendService.sendOtpEmail(email, code);
    res.status(200).json({ message: 'OTP sent to email successfully.' });
  } catch (error) {
    next(error);
  }
};

const verifyOtp = async (req, res, next) => {
  try {
    const { email, code } = req.body;
    const user = await authService.getUserByEmail(email);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    await otpService.verifyOtp(user.id, code);

    const tokens = {
      access: { token: 'dummy-access-token', expires: new Date(Date.now() + 3600000).toISOString() },
      refresh: { token: 'dummy-refresh-token', expires: new Date(Date.now() + 86400000).toISOString() },
    };
    const { password: _, ...userWithoutPassword } = user;

    // Save login details to Supabase asynchronously
    supabaseService.saveUserLogin(user.id, user.email, req.ip, req.headers['user-agent']).catch(() => {});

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
  sendOtp,
  verifyOtp,
  getCurrentUser,
};
