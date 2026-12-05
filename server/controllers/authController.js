const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Workspace = require('../models/Workspace');
const { AppError, sendSuccess } = require('../utils/response');
const { logActivity } = require('../utils/activityLogger');
const { COOKIE_NAME } = require('../middleware/authMiddleware');

const signToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });
};

const getCookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  path: '/',
});

const signup = async (req, res, next) => {
  try {
    const { name, email, password } = req.validatedBody;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return next(new AppError('An account with this email already exists', 400));
    }

    // Public signup always creates a 'member' account
    const user = new User({
      name,
      email,
      password,
      role: 'member',
    });

    await user.save();

    const workspace = await Workspace.create({
      name: `${name}'s Workspace`,
      description: 'Default personal workspace',
      owner: user._id,
      members: [{ user: user._id, role: 'owner' }],
    });

    user.workspaces = [workspace._id];
    user.activeWorkspace = workspace._id;
    await user.save();

    await logActivity({
      userId: user._id,
      workspaceId: workspace._id,
      action: 'workspace_created',
      description: `Workspace "${workspace.name}" created`,
    });

    const populatedUser = await User.findById(user._id).populate('workspaces', 'name description owner');

    const token = signToken(user._id.toString());
    res.cookie(COOKIE_NAME, token, getCookieOptions());

    return sendSuccess(res, 201, 'Account created successfully', {
      user: populatedUser.toSafeObject(),
    });
  } catch (err) {
    return next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.validatedBody;

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return next(new AppError('Invalid email or password', 401));
    }

    if (!user.isActive) {
      return next(new AppError('Your account has been deactivated. Contact an administrator.', 403));
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return next(new AppError('Invalid email or password', 401));
    }

    if (!user.activeWorkspace) {
      if (user.workspaces && user.workspaces.length > 0) {
        user.activeWorkspace = user.workspaces[0];
        await user.save();
      } else {
        const workspace = await Workspace.create({
          name: `${user.name}'s Workspace`,
          description: 'Default workspace',
          owner: user._id,
          members: [{ user: user._id, role: 'owner' }],
        });
        user.workspaces = [workspace._id];
        user.activeWorkspace = workspace._id;
        await user.save();
      }
    }

    const populatedUser = await User.findById(user._id).populate('workspaces', 'name description owner');

    const token = signToken(user._id.toString());
    res.cookie(COOKIE_NAME, token, getCookieOptions());

    return sendSuccess(res, 200, 'Logged in successfully', {
      user: populatedUser.toSafeObject(),
    });
  } catch (err) {
    return next(err);
  }
};

const logout = async (req, res) => {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
  return sendSuccess(res, 200, 'Logged out successfully');
};

const getMe = async (req, res) => {
  return sendSuccess(res, 200, 'Current user retrieved', {
    user: req.user.toSafeObject(),
  });
};

const updateProfile = async (req, res, next) => {
  try {
    const { name, email, activeWorkspace } = req.validatedBody;
    const user = await User.findById(req.user._id);

    if (!user) {
      return next(new AppError('User not found', 404));
    }

    if (name !== undefined) {
      user.name = name;
    }

    if (email !== undefined && email !== user.email) {
      const duplicate = await User.findOne({ email, _id: { $ne: user._id } });
      if (duplicate) {
        return next(new AppError('Email address is already in use', 400));
      }
      user.email = email;
    }

    if (activeWorkspace !== undefined) {
      const workspace = await Workspace.findById(activeWorkspace);
      if (!workspace) {
        return next(new AppError('Workspace not found', 404));
      }
      const isMember =
        workspace.owner.equals(user._id) ||
        workspace.members.some((m) => m.user.equals(user._id));
      if (!isMember) {
        return next(new AppError('Forbidden: you do not belong to this workspace', 403));
      }
      user.activeWorkspace = workspace._id;
    }

    await user.save();
    const updatedUser = await User.findById(user._id).populate('workspaces', 'name description owner');

    return sendSuccess(res, 200, 'Profile updated successfully', {
      user: updatedUser.toSafeObject(),
    });
  } catch (err) {
    return next(err);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.validatedBody;
    const user = await User.findById(req.user._id).select('+password');

    if (!user) {
      return next(new AppError('User not found', 404));
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return next(new AppError('Current password is incorrect', 400));
    }

    user.password = newPassword;
    await user.save();

    return sendSuccess(res, 200, 'Password updated successfully');
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  signup,
  login,
  logout,
  getMe,
  updateProfile,
  changePassword,
};

