const multer = require('multer');
const { sendError } = require('../utils/response');

const notFoundHandler = (req, res) => {
  return sendError(res, 404, `Route not found: ${req.method} ${req.originalUrl}`);
};

const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return sendError(res, 400, 'File size exceeds the maximum allowed limit (5 MB for attachments, 10 MB for documents).');
    }
    return sendError(res, 400, `Upload error: ${err.message}`);
  }

  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    return sendError(res, 400, messages[0] || 'Validation failed', messages);
  }

  if (err.name === 'CastError') {
    return sendError(res, 400, `Invalid ${err.path || 'resource'} identifier`);
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return sendError(res, 400, `Duplicate value for ${field}`);
  }

  const statusCode = err.statusCode || 500;
  const message =
    statusCode === 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error';

  if (statusCode >= 500) {
    console.error('Unhandled error:', err);
  }

  return sendError(res, statusCode, message, err.errors);
};

module.exports = { notFoundHandler, errorHandler };

