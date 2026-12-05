const Workspace = require('../models/Workspace');
const User = require('../models/User');
const { AppError, sendSuccess } = require('../utils/response');
const { logActivity } = require('../utils/activityLogger');

const userBelongsToWorkspace = (workspace, userId) => {
  if (!workspace || !userId) return false;
  return (
    workspace.owner.equals(userId) ||
    workspace.members.some((m) => m.user.equals(userId))
  );
};

const getWorkspaces = async (req, res, next) => {
  try {
    const workspaces = await Workspace.find({
      $or: [{ owner: req.user._id }, { 'members.user': req.user._id }],
    })
      .populate('owner', 'name email')
      .sort({ createdAt: 1 });

    return sendSuccess(res, 200, 'Workspaces retrieved', { workspaces });
  } catch (err) {
    return next(err);
  }
};

const createWorkspace = async (req, res, next) => {
  try {
    const { name, description } = req.validatedBody;

    const workspace = await Workspace.create({
      name,
      description: description || '',
      owner: req.user._id,
      members: [{ user: req.user._id, role: 'owner' }],
    });

    await User.findByIdAndUpdate(req.user._id, {
      $addToSet: { workspaces: workspace._id },
      $set: { activeWorkspace: workspace._id },
    });

    await logActivity({
      userId: req.user._id,
      workspaceId: workspace._id,
      action: 'workspace_created',
      description: `Workspace "${workspace.name}" created`,
    });

    return sendSuccess(res, 201, 'Workspace created successfully', { workspace });
  } catch (err) {
    return next(err);
  }
};

const updateWorkspace = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, description } = req.validatedBody;

    const workspace = await Workspace.findById(id);
    if (!workspace) {
      return next(new AppError('Workspace not found', 404));
    }

    if (!workspace.owner.equals(req.user._id) && req.user.role !== 'admin') {
      return next(new AppError('Forbidden: only the workspace owner can update it', 403));
    }

    workspace.name = name;
    if (description !== undefined) {
      workspace.description = description;
    }
    await workspace.save();

    await logActivity({
      userId: req.user._id,
      workspaceId: workspace._id,
      action: 'workspace_updated',
      description: `Workspace renamed to "${workspace.name}"`,
    });

    return sendSuccess(res, 200, 'Workspace updated successfully', { workspace });
  } catch (err) {
    return next(err);
  }
};

const switchWorkspace = async (req, res, next) => {
  try {
    const { id } = req.params;
    const workspace = await Workspace.findById(id);
    if (!workspace) {
      return next(new AppError('Workspace not found', 404));
    }

    if (!userBelongsToWorkspace(workspace, req.user._id)) {
      return next(new AppError('Forbidden: you are not a member of this workspace', 403));
    }

    await User.findByIdAndUpdate(req.user._id, { activeWorkspace: workspace._id });
    const updatedUser = await User.findById(req.user._id).populate('workspaces', 'name description owner');

    return sendSuccess(res, 200, 'Switched active workspace', {
      user: updatedUser.toSafeObject(),
      workspace,
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  userBelongsToWorkspace,
  getWorkspaces,
  createWorkspace,
  updateWorkspace,
  switchWorkspace,
};

