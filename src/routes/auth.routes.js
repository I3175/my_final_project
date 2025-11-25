const express = require('express');
const router = express.Router();

const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const {
  validateRegister,
  validateLogin,
  validateForgotPassword,
  validateVerifyOtp,
  validateResetPassword,
  checkValidation
} = require('../utils/validators');

// Public routes
router.post('/register', validateRegister, checkValidation, authController.register);
router.post('/login', validateLogin, checkValidation, authController.login);
router.get('/google', authController.googleAuth);
router.get('/google/callback', authController.googleCallback);
router.post('/forgot-password', validateForgotPassword, checkValidation, authController.requestPasswordReset);
router.post('/verify-otp', validateVerifyOtp, checkValidation, authController.verifyPasswordResetOtp);
router.post('/reset-password', validateResetPassword, checkValidation, authController.resetPassword);

// Protected routes (require authentication)
router.post('/logout', authenticate, authController.logout);
router.get('/profile', authenticate, authController.getProfile);
router.put('/profile', authenticate, authController.updateProfile);
router.post('/change-password', authenticate, authController.changePassword);

module.exports = router;