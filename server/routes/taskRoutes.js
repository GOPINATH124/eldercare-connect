const express = require('express');
const { body } = require('express-validator');
const {
  createTask,
  getElderTasks,
  updateTask,
  completeTask,
  deleteTask,
  getMyTasks,
} = require('../controllers/taskController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { checkElderAccess } = require('../middleware/elderAccess');

const router = express.Router();

// All task routes require authentication
router.use(protect);

const createTaskValidation = [
  body('title').trim().notEmpty().withMessage('Task title is required'),
  body('assignedTo').notEmpty().withMessage('assignedTo caregiverId is required'),
  body('dueTime').isISO8601().withMessage('Valid dueTime is required'),
];

const updateTaskValidation = [
  body('title')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Task title cannot be empty'),
  body('dueTime')
    .optional()
    .isISO8601()
    .withMessage('Valid dueTime is required'),
];

// Caregiver's own pending tasks across elders
router.get('/tasks/my', authorizeRoles('caregiver'), getMyTasks);

// Elder-scoped task routes
router.post(
  '/elders/:elderId/tasks',
  checkElderAccess,
  authorizeRoles('family', 'admin'),
  createTaskValidation,
  createTask
);
router.get('/elders/:elderId/tasks', checkElderAccess, getElderTasks);

// Task-specific routes
router.put(
  '/tasks/:taskId',
  authorizeRoles('family', 'admin'),
  updateTaskValidation,
  updateTask
);
router.put('/tasks/:taskId/complete', completeTask);
router.delete(
  '/tasks/:taskId',
  authorizeRoles('family', 'admin'),
  deleteTask
);

module.exports = router;
