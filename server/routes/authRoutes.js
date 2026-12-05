const express = require('express');
const {
  signup,
  login,
  logout,
  getMe,
  updateProfile,
  changePassword,
} = require('../controllers/authController');
const { authenticate } = require('../middleware/authMiddleware');
const {
  signupSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
  validateBody,
} = require('../utils/validators');

const router = express.Router();

router.post('/signup', validateBody(signupSchema), signup);
router.post('/login', validateBody(loginSchema), login);
router.post('/logout', logout);
router.get('/me', authenticate, getMe);
router.patch('/profile', authenticate, validateBody(updateProfileSchema), updateProfile);
router.patch('/password', authenticate, validateBody(changePasswordSchema), changePassword);

module.exports = router;

