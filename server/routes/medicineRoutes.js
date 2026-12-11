const express = require('express');
const { body } = require('express-validator');
const {
  createMedicine,
  getMedicines,
  getMedicineById,
  updateMedicine,
  deleteMedicine,
} = require('../controllers/medicineController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { checkElderAccess } = require('../middleware/elderAccess');

// mergeParams: true allows reading :elderId from parent route
const router = express.Router({ mergeParams: true });

// 24-hour HH:mm format regex (00:00 to 23:59)
const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

const validateTimesArray = (times) => {
  if (!Array.isArray(times) || times.length === 0) {
    throw new Error('At least one time is required');
  }
  const allValid = times.every(
    (t) => typeof t === 'string' && TIME_24H_REGEX.test(t)
  );
  if (!allValid) {
    throw new Error('Every time must match HH:mm in 24-hour format');
  }
  return true;
};

const createMedicineValidation = [
  body('name').trim().notEmpty().withMessage('Medicine name is required'),
  body('dosage').trim().notEmpty().withMessage('Dosage is required'),
  body('times').custom(validateTimesArray),
  body('startDate').isISO8601().withMessage('Valid startDate is required'),
  body('endDate')
    .optional({ nullable: true })
    .isISO8601()
    .withMessage('Valid endDate is required'),
];

const updateMedicineValidation = [
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Medicine name cannot be empty'),
  body('dosage')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Dosage cannot be empty'),
  body('times').optional().custom(validateTimesArray),
  body('startDate')
    .optional()
    .isISO8601()
    .withMessage('Valid startDate is required'),
  body('endDate')
    .optional({ nullable: true })
    .isISO8601()
    .withMessage('Valid endDate is required'),
];

// All medicine routes require auth and access to the elder
router.use(protect, checkElderAccess);

router.post(
  '/',
  authorizeRoles('family', 'doctor', 'admin'),
  createMedicineValidation,
  createMedicine
);
router.get('/', getMedicines);
router.get('/:medicineId', getMedicineById);
router.put(
  '/:medicineId',
  authorizeRoles('family', 'doctor', 'admin'),
  updateMedicineValidation,
  updateMedicine
);
router.delete(
  '/:medicineId',
  authorizeRoles('family', 'admin'),
  deleteMedicine
);

module.exports = router;
