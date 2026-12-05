const express = require('express');
const {
  getWorkspaces,
  createWorkspace,
  updateWorkspace,
  switchWorkspace,
} = require('../controllers/workspaceController');
const { authenticate } = require('../middleware/authMiddleware');
const { createWorkspaceSchema, validateBody } = require('../utils/validators');

const router = express.Router();

router.use(authenticate);

router.get('/', getWorkspaces);
router.post('/', validateBody(createWorkspaceSchema), createWorkspace);
router.patch('/:id', validateBody(createWorkspaceSchema), updateWorkspace);
router.post('/:id/switch', switchWorkspace);

module.exports = router;

