const fs = require('fs/promises');
const Task = require('../models/Task');
const Workspace = require('../models/Workspace');
const { AppError, sendSuccess } = require('../utils/response');
const { logActivity } = require('../utils/activityLogger');
const { userBelongsToWorkspace } = require('./workspaceController');
const { formatTaskResponse } = require('./taskController');

const uploadTaskAttachment = async (req, res, next) => {
  const uploadedFile = req.file;
  try {
    if (!uploadedFile) {
      return next(new AppError('Please select a PNG, JPG, or JPEG file to upload', 400));
    }

    const task = await Task.findById(req.params.id);
    if (!task) {
      await fs.unlink(uploadedFile.path).catch(() => null);
      return next(new AppError('Task not found', 404));
    }

    const workspace = await Workspace.findById(task.workspace);
    if (!workspace || !userBelongsToWorkspace(workspace, req.user._id)) {
      await fs.unlink(uploadedFile.path).catch(() => null);
      return next(new AppError('Forbidden: you do not have access to this task', 403));
    }

    const attachmentRecord = {
      originalName: uploadedFile.originalname,
      filename: uploadedFile.filename,
      mimeType: uploadedFile.mimetype,
      size: uploadedFile.size,
      path: uploadedFile.path,
      url: `/uploads/${uploadedFile.filename}`,
      uploadedBy: req.user._id,
      uploadedAt: new Date(),
    };

    task.attachments.push(attachmentRecord);
    await task.save();

    await logActivity({
      userId: req.user._id,
      workspaceId: task.workspace,
      taskId: task._id,
      taskTitle: task.title,
      action: 'attachment_uploaded',
      description: `Uploaded attachment "${uploadedFile.originalname}" to "${task.title}"`,
    });

    const updated = await Task.findById(task._id).populate('createdBy', 'name email role');
    const createdAttachment = updated.attachments[updated.attachments.length - 1];

    return sendSuccess(res, 201, 'Attachment uploaded successfully', {
      attachment: {
        _id: createdAttachment._id,
        originalName: createdAttachment.originalName,
        filename: createdAttachment.filename,
        mimeType: createdAttachment.mimeType,
        size: createdAttachment.size,
        url: createdAttachment.url,
        uploadedBy: createdAttachment.uploadedBy,
        uploadedAt: createdAttachment.uploadedAt,
      },
      task: formatTaskResponse(updated),
    });
  } catch (err) {
    if (uploadedFile?.path) {
      await fs.unlink(uploadedFile.path).catch(() => null);
    }
    return next(err);
  }
};

const deleteTaskAttachment = async (req, res, next) => {
  try {
    const { id, attachmentId } = req.params;
    const task = await Task.findById(id);
    if (!task) {
      return next(new AppError('Task not found', 404));
    }

    const workspace = await Workspace.findById(task.workspace);
    if (!workspace || !userBelongsToWorkspace(workspace, req.user._id)) {
      return next(new AppError('Forbidden: you do not have access to this task', 403));
    }

    const attachment = task.attachments.id(attachmentId);
    if (!attachment) {
      return next(new AppError('Attachment not found', 404));
    }

    const canDelete =
      attachment.uploadedBy.equals(req.user._id) ||
      task.createdBy.equals(req.user._id) ||
      workspace.owner.equals(req.user._id) ||
      req.user.role === 'admin';

    if (!canDelete) {
      return next(new AppError('Forbidden: you do not have permission to remove this attachment', 403));
    }

    const filePath = attachment.path;
    const originalName = attachment.originalName;

    task.attachments.pull({ _id: attachmentId });
    await task.save();

    if (filePath) {
      await fs.unlink(filePath).catch(() => null);
    }

    await logActivity({
      userId: req.user._id,
      workspaceId: task.workspace,
      taskId: task._id,
      taskTitle: task.title,
      action: 'attachment_deleted',
      description: `Removed attachment "${originalName}" from "${task.title}"`,
    });

    const updated = await Task.findById(task._id).populate('createdBy', 'name email role');
    return sendSuccess(res, 200, 'Attachment deleted successfully', {
      task: formatTaskResponse(updated),
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  uploadTaskAttachment,
  deleteTaskAttachment,
};

