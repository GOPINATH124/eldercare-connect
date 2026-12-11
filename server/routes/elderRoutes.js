const express = require('express');
const { body } = require('express-validator');
const {
  createElder,
  getElders,
  getElderById,
  updateElder,
  deleteElder,
  assignCaregiver,
  assignDoctor,
} = require('../controllers/elderController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { checkElderAccess } = require('../middleware/elderAccess');

const router = express.Router();

// All elder routes require authentication
router.use(protect);

const createElderValidation = [
  body('name').trim().notEmpty().withMessage('Elder name is required'),
  body('age')
    .isInt({ min: 0 })
    .withMessage('Age must be a valid positive number'),
];

const updateElderValidation = [
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Elder name cannot be empty'),
  body('age')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Age must be a valid positive number'),
];

// Core elder CRUD routes
router.post('/', authorizeRoles('family'), createElderValidation, createElder);
router.get('/', getElders);
router.get('/:id', checkElderAccess, getElderById);
router.put(
  '/:id',
  authorizeRoles('family', 'admin'),
  checkElderAccess,
  updateElderValidation,
  updateElder
);
router.delete('/:id', checkElderAccess, deleteElder);

// Caregiver and doctor assignment routes
router.put(
  '/:id/assign-caregiver',
  authorizeRoles('family', 'admin'),
  checkElderAccess,
  [body('caregiverId').notEmpty().withMessage('caregiverId is required')],
  assignCaregiver
);

router.put(
  '/:id/assign-doctor',
  authorizeRoles('family', 'admin'),
  checkElderAccess,
  [body('doctorId').notEmpty().withMessage('doctorId is required')],
  assignDoctor
);

module.exports = router;
