const express = require('express');
const { body } = require('express-validator');
const {
  createVital,
  getElderVitals,
  getLatestVitals,
  deleteVital,
} = require('../controllers/vitalController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { checkElderAccess } = require('../middleware/elderAccess');

const router = express.Router();

// All vital routes require authentication
router.use(protect);

const createVitalValidation = [
  body('type')
    .isIn(['bp', 'sugar', 'pulse', 'weight', 'temperature'])
    .withMessage('type must be bp, sugar, pulse, weight, or temperature'),
  body('value')
    .isFloat({ gt: 0 })
    .withMessage('value must be a positive number'),
  body('value2').custom((val, { req }) => {
    if (req.body.type === 'bp') {
      if (val === undefined || val === null || Number(val) <= 0 || isNaN(Number(val))) {
        throw new Error('bp requires a positive value2 (diastolic)');
      }
    }
    return true;
  }),
  body('recordedAt')
    .optional()
    .isISO8601()
    .withMessage('Valid recordedAt date is required'),
];

// Elder-scoped vital routes
router.post(
  '/elders/:elderId/vitals',
  checkElderAccess,
  authorizeRoles('caregiver', 'family', 'doctor', 'admin'),
  createVitalValidation,
  createVital
);
router.get('/elders/:elderId/vitals', checkElderAccess, getElderVitals);
router.get(
  '/elders/:elderId/vitals/latest',
  checkElderAccess,
  getLatestVitals
);

// Delete a vital reading (family or admin only)
router.delete(
  '/vitals/:vitalId',
  authorizeRoles('family', 'admin'),
  deleteVital
);

module.exports = router;
