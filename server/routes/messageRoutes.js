const express = require('express');
const { body } = require('express-validator');
const {
  createMessage,
  getElderMessages,
  deleteMessage,
} = require('../controllers/messageController');
const { protect } = require('../middleware/authMiddleware');
const { checkElderAccess } = require('../middleware/elderAccess');

const router = express.Router();

// All message routes require authentication
router.use(protect);

const createMessageValidation = [
  body('text')
    .trim()
    .notEmpty()
    .withMessage('Message text is required')
    .isLength({ max: 1000 })
    .withMessage('Message cannot exceed 1000 characters'),
  body('type')
    .optional()
    .isIn(['chat', 'note'])
    .withMessage('type must be chat or note'),
];

// Elder-scoped chat & notes routes
router.post(
  '/elders/:elderId/messages',
  checkElderAccess,
  createMessageValidation,
  createMessage
);
router.get('/elders/:elderId/messages', checkElderAccess, getElderMessages);

// Delete a message (sender or admin)
router.delete('/messages/:messageId', deleteMessage);

module.exports = router;
