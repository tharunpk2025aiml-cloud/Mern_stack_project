const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { AppError } = require('../utils/response');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const DOCS_UPLOADS_DIR = path.join(UPLOADS_DIR, 'documents');

const ensureUploadDirs = () => {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  if (!fs.existsSync(DOCS_UPLOADS_DIR)) {
    fs.mkdirSync(DOCS_UPLOADS_DIR, { recursive: true });
  }
};

ensureUploadDirs();

const ALLOWED_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg']);
const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg']);
const MAX_ATTACHMENT_SIZE = 5 * 1024 * 1024; // 5 MB

const attachmentStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    ensureUploadDirs();
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, uniqueName);
  },
});

const attachmentFileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (!ALLOWED_IMAGE_EXTS.has(ext) || !ALLOWED_IMAGE_MIMES.has(mime)) {
    return cb(
      new AppError('Unsupported file format. Only PNG, JPG, and JPEG files are allowed.', 400),
      false
    );
  }
  return cb(null, true);
};

const uploadAttachment = multer({
  storage: attachmentStorage,
  fileFilter: attachmentFileFilter,
  limits: {
    fileSize: MAX_ATTACHMENT_SIZE,
    files: 1,
  },
}).single('file');

// Separate uploader for Ask Your Documents (PDF, DOCX, TXT, MD)
const ALLOWED_DOC_EXTS = new Set(['.pdf', '.docx', '.txt', '.md']);
const ALLOWED_DOC_MIMES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
  'text/x-markdown',
  'application/octet-stream',
]);
const MAX_DOC_SIZE = 10 * 1024 * 1024; // 10 MB

const documentStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    ensureUploadDirs();
    cb(null, DOCS_UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueName = `doc-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, uniqueName);
  },
});

const documentFileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (!ALLOWED_DOC_EXTS.has(ext) || !ALLOWED_DOC_MIMES.has(mime)) {
    return cb(
      new AppError('Unsupported document format. Allowed formats: PDF, DOCX, TXT, MD.', 400),
      false
    );
  }
  return cb(null, true);
};

const uploadDocument = multer({
  storage: documentStorage,
  fileFilter: documentFileFilter,
  limits: {
    fileSize: MAX_DOC_SIZE,
    files: 1,
  },
}).single('file');

module.exports = {
  uploadAttachment,
  uploadDocument,
  UPLOADS_DIR,
  DOCS_UPLOADS_DIR,
  MAX_ATTACHMENT_SIZE,
};

