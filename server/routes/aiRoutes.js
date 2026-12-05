const express = require('express');
const {
  summarizeTask,
  uploadTaskDocument,
  deleteTaskDocument,
  askTaskDocuments,
} = require('../controllers/aiController');
const { authenticate } = require('../middleware/authMiddleware');
const { uploadDocument } = require('../middleware/uploadMiddleware');
const { askDocumentSchema, validateBody } = require('../utils/validators');

const router = express.Router();

router.use(authenticate);

router.post('/tasks/:id/summarize', summarizeTask);
router.post('/tasks/:id/documents', uploadDocument, uploadTaskDocument);
router.delete('/tasks/:id/documents/:documentId', deleteTaskDocument);
router.post('/tasks/:id/ask', validateBody(askDocumentSchema), askTaskDocuments);

module.exports = router;

