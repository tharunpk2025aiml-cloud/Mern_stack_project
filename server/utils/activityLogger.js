const Activity = require('../models/Activity');

const logActivity = async ({ userId, workspaceId, taskId = null, taskTitle = '', action, description }) => {
  if (!userId || !workspaceId || !action || !description) return null;
  try {
    return await Activity.create({
      user: userId,
      workspace: workspaceId,
      task: taskId,
      taskTitle,
      action,
      description,
      timestamp: new Date(),
    });
  } catch (err) {
    console.error('Failed to record activity:', err.message);
    return null;
  }
};

module.exports = { logActivity };

