const User = require('../models/User');
const Task = require('../models/Task');
const Workspace = require('../models/Workspace');
const Activity = require('../models/Activity');
const { AppError, sendSuccess } = require('../utils/response');

const getAdminUsers = async (req, res, next) => {
  try {
    const [users, totalTasks, totalWorkspaces, recentActivities] = await Promise.all([
      User.find({})
        .select('-password')
        .populate('workspaces', 'name')
        .sort({ createdAt: -1 })
        .lean(),
      Task.countDocuments({}),
      Workspace.countDocuments({}),
      Activity.find({})
        .populate('user', 'name email role')
        .populate('workspace', 'name')
        .sort({ timestamp: -1 })
        .limit(25)
        .lean(),
    ]);

    const totalUsers = users.length;
    const activeMembers = users.filter((u) => u.role === 'member' && u.isActive).length;
    const adminCount = users.filter((u) => u.role === 'admin').length;

    return sendSuccess(res, 200, 'Admin overview retrieved', {
      stats: {
        totalUsers,
        totalTasks,
        activeMembers,
        adminCount,
        totalWorkspaces,
      },
      users,
      recentActivities,
    });
  } catch (err) {
    return next(err);
  }
};

const updateUserStatusOrRole = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role, isActive } = req.body;

    if (req.user._id.toString() === id) {
      return next(new AppError('Administrators cannot modify their own role or active status here', 400));
    }

    const targetUser = await User.findById(id);
    if (!targetUser) {
      return next(new AppError('User not found', 404));
    }

    if (role !== undefined) {
      if (!['member', 'admin'].includes(role)) {
        return next(new AppError('Invalid role. Must be member or admin', 400));
      }
      targetUser.role = role;
    }

    if (isActive !== undefined) {
      if (typeof isActive !== 'boolean') {
        return next(new AppError('isActive must be a boolean', 400));
      }
      targetUser.isActive = isActive;
    }

    await targetUser.save();

    return sendSuccess(res, 200, 'User updated successfully', {
      user: targetUser.toSafeObject(),
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getAdminUsers,
  updateUserStatusOrRole,
};

