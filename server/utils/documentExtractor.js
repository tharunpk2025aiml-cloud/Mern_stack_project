const fs = require('fs/promises');
const path = require('path');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

const SUPPORTED_DOC_EXTENSIONS = new Set(['.pdf', '.docx', '.txt', '.md']);

const extractTextFromDocument = async (filePath, originalName = '') => {
  const ext = path.extname(originalName || filePath).toLowerCase();
  if (!SUPPORTED_DOC_EXTENSIONS.has(ext)) {
    throw new Error(`Unsupported document format "${ext}". Supported formats: PDF, DOCX, TXT, MD.`);
  }

  const buffer = await fs.readFile(filePath);

  if (ext === '.txt' || ext === '.md') {
    return buffer.toString('utf8').replace(/\r\n/g, '\n').trim();
  }

  if (ext === '.pdf') {
    const parsed = await pdfParse(buffer);
    return (parsed.text || '').replace(/\r\n/g, '\n').trim();
  }

  if (ext === '.docx') {
    const result = await mammoth.extractRawText({ buffer });
    return (result.value || '').replace(/\r\n/g, '\n').trim();
  }

  return '';
};

module.exports = {
  extractTextFromDocument,
  SUPPORTED_DOC_EXTENSIONS,
};

