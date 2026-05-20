const express = require('express');
const authController = require('../controllers/auth.controller');
const validate = require('../middlewares/validate');
const authValidation = require('../validations/auth.validation');
const { authLimiter } = require('../middlewares/rateLimiter');
const auth = require('../middlewares/auth');

const router = express.Router();

router.post('/register', authLimiter, validate(authValidation.register), authController.register);
router.post('/login', authLimiter, validate(authValidation.login), authController.login);
router.post('/logout', validate(authValidation.refreshTokens), authController.logout);
router.post('/refresh-tokens', validate(authValidation.refreshTokens), authController.refreshTokens);
router.post('/otp/request', authLimiter, validate(authValidation.requestOtp), authController.requestOtp);
router.post('/otp/verify', authLimiter, validate(authValidation.verifyOtp), authController.verifyOtp);

router.get('/me', auth, authController.getCurrentUser);

module.exports = router;
