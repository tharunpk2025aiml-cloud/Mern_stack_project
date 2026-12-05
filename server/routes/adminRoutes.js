const express = require('express');
const { getAdminUsers, updateUserStatusOrRole } = require('../controllers/adminController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(authenticate);
router.use(authorizeRoles('admin'));

router.get('/users', getAdminUsers);
router.patch('/users/:id', updateUserStatusOrRole);

module.exports = router;

