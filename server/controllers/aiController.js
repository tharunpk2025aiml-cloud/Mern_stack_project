const fs = require('fs/promises');
const Task = require('../models/Task');
const Workspace = require('../models/Workspace');
const { AppError, sendSuccess } = require('../utils/response');
const { logActivity } = require('../utils/activityLogger');
const { extractTextFromDocument } = require('../utils/documentExtractor');
const { summarizeTaskContent, answerDocumentQuestion } = require('../utils/aiService');
const { userBelongsToWorkspace } = require('./workspaceController');
const { formatTaskResponse } = require('./taskController');

const summarizeTask = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return next(new AppError('Task not found', 404));
    }

    const workspace = await Workspace.findById(task.workspace);
    if (!workspace || !userBelongsToWorkspace(workspace, req.user._id)) {
      return next(new AppError('Forbidden: you do not have access to this task', 403));
    }

    const result = await summarizeTaskContent({
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate,
      documents: task.documents || [],
    });

    task.aiSummary = {
      text: result.summary,
      provider: result.provider,
      isFallback: result.isFallback,
      generatedAt: new Date(),
    };
    await task.save();

    return sendSuccess(res, 200, 'Task summary generated', {
      summary: result.summary,
      provider: result.provider,
      isFallback: result.isFallback,
      notice: result.notice,
      generatedAt: task.aiSummary.generatedAt,
    });
  } catch (err) {
    return next(err);
  }
};

const uploadTaskDocument = async (req, res, next) => {
  const uploadedFile = req.file;
  try {
    if (!uploadedFile) {
      return next(new AppError('Please select a PDF, DOCX, TXT, or MD document to upload', 400));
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

    let extractedText = '';
    try {
      extractedText = await extractTextFromDocument(uploadedFile.path, uploadedFile.originalname);
    } catch (extractErr) {
      await fs.unlink(uploadedFile.path).catch(() => null);
      return next(new AppError(`Failed to extract text from document: ${extractErr.message}`, 400));
    }

    task.documents.push({
      originalName: uploadedFile.originalname,
      filename: uploadedFile.filename,
      mimeType: uploadedFile.mimetype,
      size: uploadedFile.size,
      path: uploadedFile.path,
      extractedText,
      uploadedBy: req.user._id,
      uploadedAt: new Date(),
    });

    await task.save();

    await logActivity({
      userId: req.user._id,
      workspaceId: task.workspace,
      taskId: task._id,
      taskTitle: task.title,
      action: 'document_uploaded',
      description: `Uploaded document "${uploadedFile.originalname}" for AI Q&A on "${task.title}"`,
    });

    const updated = await Task.findById(task._id).populate('createdBy', 'name email role');
    return sendSuccess(res, 201, 'Document uploaded and indexed for Q&A', {
      task: formatTaskResponse(updated),
    });
  } catch (err) {
    if (uploadedFile?.path) {
      await fs.unlink(uploadedFile.path).catch(() => null);
    }
    return next(err);
  }
};

const deleteTaskDocument = async (req, res, next) => {
  try {
    const { id, documentId } = req.params;
    const task = await Task.findById(id);
    if (!task) {
      return next(new AppError('Task not found', 404));
    }

    const workspace = await Workspace.findById(task.workspace);
    if (!workspace || !userBelongsToWorkspace(workspace, req.user._id)) {
      return next(new AppError('Forbidden: you do not have access to this task', 403));
    }

    const doc = task.documents.id(documentId);
    if (!doc) {
      return next(new AppError('Document not found', 404));
    }

    const filePath = doc.path;
    const originalName = doc.originalName;
    task.documents.pull({ _id: documentId });
    await task.save();

    if (filePath) {
      await fs.unlink(filePath).catch(() => null);
    }

    await logActivity({
      userId: req.user._id,
      workspaceId: task.workspace,
      taskId: task._id,
      taskTitle: task.title,
      action: 'document_deleted',
      description: `Removed document "${originalName}" from "${task.title}"`,
    });

    const updated = await Task.findById(task._id).populate('createdBy', 'name email role');
    return sendSuccess(res, 200, 'Document removed successfully', {
      task: formatTaskResponse(updated),
    });
  } catch (err) {
    return next(err);
  }
};

const askTaskDocuments = async (req, res, next) => {
  try {
    const { question } = req.validatedBody;
    const task = await Task.findById(req.params.id);
    if (!task) {
      return next(new AppError('Task not found', 404));
    }

    const workspace = await Workspace.findById(task.workspace);
    if (!workspace || !userBelongsToWorkspace(workspace, req.user._id)) {
      return next(new AppError('Forbidden: you do not have access to this task', 403));
    }

    const result = await answerDocumentQuestion({
      question,
      documents: task.documents || [],
    });

    return sendSuccess(res, 200, 'Document question processed', result);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  summarizeTask,
  uploadTaskDocument,
  deleteTaskDocument,
  askTaskDocuments,
};

