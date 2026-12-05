const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { AppError } = require('../utils/response');

const COOKIE_NAME = 'pulseworks_token';

const authenticate = async (req, res, next) => {
  try {
    let token = req.cookies?.[COOKIE_NAME];

    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return next(new AppError('Authentication required. Please log in.', 401));
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return next(new AppError('Server authentication configuration error', 500));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, secret);
    } catch (err) {
      return next(new AppError('Invalid or expired authentication session', 401));
    }

    const user = await User.findById(decoded.userId).populate('workspaces', 'name description owner');
    if (!user) {
      return next(new AppError('User account no longer exists', 401));
    }

    if (!user.isActive) {
      return next(new AppError('Your account has been deactivated. Contact an administrator.', 403));
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = { authenticate, COOKIE_NAME };

