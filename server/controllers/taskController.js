const fs = require('fs/promises');
const Task = require('../models/Task');
const Workspace = require('../models/Workspace');
const Activity = require('../models/Activity');
const { AppError, sendSuccess } = require('../utils/response');
const { logActivity } = require('../utils/activityLogger');
const { userBelongsToWorkspace } = require('./workspaceController');

const resolveAuthorizedWorkspace = async (user, requestedWorkspaceId) => {
  const targetId = requestedWorkspaceId || user.activeWorkspace;
  if (!targetId) {
    throw new AppError('No active workspace selected', 400);
  }
  const workspace = await Workspace.findById(targetId);
  if (!workspace) {
    throw new AppError('Workspace not found', 404);
  }
  if (!userBelongsToWorkspace(workspace, user._id)) {
    throw new AppError('Forbidden: you do not have access to this workspace', 403);
  }
  return workspace;
};

const formatTaskResponse = (taskDoc) => {
  const obj = taskDoc.toObject ? taskDoc.toObject() : taskDoc;
  return {
    ...obj,
    attachments: (obj.attachments || []).map((att) => ({
      _id: att._id,
      originalName: att.originalName,
      filename: att.filename,
      mimeType: att.mimeType,
      size: att.size,
      url: att.url,
      uploadedBy: att.uploadedBy,
      uploadedAt: att.uploadedAt,
    })),
    documents: (obj.documents || []).map((doc) => ({
      _id: doc._id,
      originalName: doc.originalName,
      filename: doc.filename,
      mimeType: doc.mimeType,
      size: doc.size,
      hasExtractedText: Boolean(doc.extractedText && doc.extractedText.trim()),
      textLength: doc.extractedText ? doc.extractedText.length : 0,
      uploadedBy: doc.uploadedBy,
      uploadedAt: doc.uploadedAt,
    })),
  };
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getTasks = async (req, res, next) => {
  try {
    const { status, priority, search, workspaceId } = req.query;
    const workspace = await resolveAuthorizedWorkspace(req.user, workspaceId);

    const filter = { workspace: workspace._id };

    if (status && ['To do', 'Doing', 'Done'].includes(status)) {
      filter.status = status;
    }

    if (priority && ['Low', 'Medium', 'High', 'Urgent'].includes(priority)) {
      filter.priority = priority;
    }

    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { title: regex },
        { description: regex },
        { status: regex },
        { priority: regex },
      ];
    }

    const tasks = await Task.find(filter)
      .populate('createdBy', 'name email role')
      .sort({ createdAt: -1 });

    return sendSuccess(res, 200, 'Tasks retrieved successfully', {
      tasks: tasks.map(formatTaskResponse),
      workspaceId: workspace._id,
    });
  } catch (err) {
    return next(err);
  }
};

const createTask = async (req, res, next) => {
  try {
    const { title, description, status, priority, dueDate, workspaceId } = req.validatedBody;
    const workspace = await resolveAuthorizedWorkspace(req.user, workspaceId);

    const task = await Task.create({
      title,
      description: description || '',
      status: status || 'To do',
      priority: priority || 'Medium',
      dueDate: dueDate || null,
      createdBy: req.user._id,
      workspace: workspace._id,
    });

    await logActivity({
      userId: req.user._id,
      workspaceId: workspace._id,
      taskId: task._id,
      taskTitle: task.title,
      action: 'task_created',
      description: `Created task "${task.title}" (${task.status}, ${task.priority})`,
    });

    const populated = await Task.findById(task._id).populate('createdBy', 'name email role');

    return sendSuccess(res, 201, 'Task created successfully', {
      task: formatTaskResponse(populated),
    });
  } catch (err) {
    return next(err);
  }
};

const getTaskById = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id).populate('createdBy', 'name email role');
    if (!task) {
      return next(new AppError('Task not found', 404));
    }

    const workspace = await Workspace.findById(task.workspace);
    if (!workspace || !userBelongsToWorkspace(workspace, req.user._id)) {
      return next(new AppError('Forbidden: you do not have access to this task', 403));
    }

    return sendSuccess(res, 200, 'Task retrieved successfully', {
      task: formatTaskResponse(task),
    });
  } catch (err) {
    return next(err);
  }
};

const updateTask = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return next(new AppError('Task not found', 404));
    }

    const workspace = await Workspace.findById(task.workspace);
    if (!workspace || !userBelongsToWorkspace(workspace, req.user._id)) {
      return next(new AppError('Forbidden: you do not have permission to update this task', 403));
    }

    const updates = req.validatedBody;
    const previousStatus = task.status;

    if (updates.title !== undefined) task.title = updates.title;
    if (updates.description !== undefined) task.description = updates.description;
    if (updates.status !== undefined) task.status = updates.status;
    if (updates.priority !== undefined) task.priority = updates.priority;
    if (updates.dueDate !== undefined) task.dueDate = updates.dueDate;

    await task.save();

    if (updates.status !== undefined && updates.status !== previousStatus) {
      await logActivity({
        userId: req.user._id,
        workspaceId: task.workspace,
        taskId: task._id,
        taskTitle: task.title,
        action: 'status_changed',
        description: `Moved "${task.title}" from ${previousStatus} to ${task.status}`,
      });
    } else {
      await logActivity({
        userId: req.user._id,
        workspaceId: task.workspace,
        taskId: task._id,
        taskTitle: task.title,
        action: 'task_updated',
        description: `Updated task "${task.title}"`,
      });
    }

    const populated = await Task.findById(task._id).populate('createdBy', 'name email role');
    return sendSuccess(res, 200, 'Task updated successfully', {
      task: formatTaskResponse(populated),
    });
  } catch (err) {
    return next(err);
  }
};

const deleteTask = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return next(new AppError('Task not found', 404));
    }

    const workspace = await Workspace.findById(task.workspace);
    if (!workspace || !userBelongsToWorkspace(workspace, req.user._id)) {
      return next(new AppError('Forbidden: you do not have access to this task', 403));
    }

    const canDelete =
      task.createdBy.equals(req.user._id) ||
      workspace.owner.equals(req.user._id) ||
      req.user.role === 'admin';

    if (!canDelete) {
      return next(new AppError('Forbidden: you do not have permission to delete this task', 403));
    }

    // Remove associated stored files cleanly
    const filePaths = [
      ...(task.attachments || []).map((a) => a.path),
      ...(task.documents || []).map((d) => d.path),
    ].filter(Boolean);

    await Promise.all(
      filePaths.map((p) => fs.unlink(p).catch(() => null))
    );

    const deletedTitle = task.title;
    const deletedWorkspace = task.workspace;
    const deletedId = task._id;

    await task.deleteOne();

    await logActivity({
      userId: req.user._id,
      workspaceId: deletedWorkspace,
      taskId: deletedId,
      taskTitle: deletedTitle,
      action: 'task_deleted',
      description: `Deleted task "${deletedTitle}"`,
    });

    return sendSuccess(res, 200, 'Task deleted successfully');
  } catch (err) {
    return next(err);
  }
};

const getAnalytics = async (req, res, next) => {
  try {
    const workspace = await resolveAuthorizedWorkspace(req.user, req.query.workspaceId);
    const tasks = await Task.find({ workspace: workspace._id }).lean();

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => t.status === 'Done').length;
    const pendingTasks = tasks.filter((t) => t.status === 'To do').length;
    const inProgressTasks = tasks.filter((t) => t.status === 'Doing').length;
    const overdueTasks = tasks.filter(
      (t) => t.dueDate && new Date(t.dueDate) < startOfToday && t.status !== 'Done'
    ).length;

    const completionPercentage =
      totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const byStatus = [
      { name: 'To do', count: pendingTasks },
      { name: 'Doing', count: inProgressTasks },
      { name: 'Done', count: completedTasks },
    ];

    const priorities = ['Low', 'Medium', 'High', 'Urgent'];
    const byPriority = priorities.map((level) => ({
      name: level,
      count: tasks.filter((t) => t.priority === level).length,
    }));

    const recentActivity = await Activity.find({ workspace: workspace._id })
      .populate('user', 'name email role')
      .sort({ timestamp: -1 })
      .limit(10)
      .lean();

    return sendSuccess(res, 200, 'Analytics retrieved successfully', {
      summary: {
        totalTasks,
        completedTasks,
        pendingTasks,
        inProgressTasks,
        overdueTasks,
        completionPercentage,
      },
      byStatus,
      byPriority,
      recentActivity,
    });
  } catch (err) {
    return next(err);
  }
};

const getActivities = async (req, res, next) => {
  try {
    const workspace = await resolveAuthorizedWorkspace(req.user, req.query.workspaceId);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);

    const activities = await Activity.find({ workspace: workspace._id })
      .populate('user', 'name email role')
      .sort({ timestamp: -1 })
      .limit(limit)
      .lean();

    return sendSuccess(res, 200, 'Workspace activities retrieved', { activities });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getTasks,
  createTask,
  getTaskById,
  updateTask,
  deleteTask,
  getAnalytics,
  getActivities,
  formatTaskResponse,
  resolveAuthorizedWorkspace,
};

