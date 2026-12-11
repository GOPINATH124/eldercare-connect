const express = require('express');
const { body } = require('express-validator');
const {
  createUser,
  getAllUsers,
  updateUserStatus,
  getAllElders,
  getAdminStats,
  getAdherenceByElder,
} = require('../controllers/adminController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');

const router = express.Router();

// Protect all admin routes and restrict to admin role only
router.use(protect, authorizeRoles('admin'));

const createUserValidation = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters'),
];

// User management routes
router.post('/users', createUserValidation, createUser);
router.get('/users', getAllUsers);
router.put('/users/:id/status', updateUserStatus);

// Elder overview and analytics routes
router.get('/elders', getAllElders);
router.get('/stats', getAdminStats);
router.get('/stats/adherence-by-elder', getAdherenceByElder);

module.exports = router;
