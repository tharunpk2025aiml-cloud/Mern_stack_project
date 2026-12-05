const express = require('express');
const {
  getTasks,
  createTask,
  getTaskById,
  updateTask,
  deleteTask,
  getAnalytics,
  getActivities,
} = require('../controllers/taskController');
const {
  uploadTaskAttachment,
  deleteTaskAttachment,
} = require('../controllers/attachmentController');
const { authenticate } = require('../middleware/authMiddleware');
const { uploadAttachment } = require('../middleware/uploadMiddleware');
const { createTaskSchema, updateTaskSchema, validateBody } = require('../utils/validators');

const router = express.Router();

router.use(authenticate);

router.get('/analytics', getAnalytics);
router.get('/activities', getActivities);

router.get('/', getTasks);
router.post('/', validateBody(createTaskSchema), createTask);
router.get('/:id', getTaskById);
router.patch('/:id', validateBody(updateTaskSchema), updateTask);
router.delete('/:id', deleteTask);

router.post('/:id/attachments', uploadAttachment, uploadTaskAttachment);
router.delete('/:id/attachments/:attachmentId', deleteTaskAttachment);

module.exports = router;

