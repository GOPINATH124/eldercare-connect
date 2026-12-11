const express = require('express');
const { body } = require('express-validator');
const {
  createAppointment,
  getElderAppointments,
  getMyAppointments,
  confirmAppointment,
  completeAppointment,
  cancelAppointment,
} = require('../controllers/appointmentController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { checkElderAccess } = require('../middleware/elderAccess');

const router = express.Router();

// All appointment routes require authentication
router.use(protect);

const createAppointmentValidation = [
  body('dateTime').isISO8601().withMessage('Valid dateTime is required'),
  body('reason').trim().notEmpty().withMessage('Reason is required'),
];

// Doctor's or family's own appointments across elders
router.get('/appointments/my', getMyAppointments);

// Elder-scoped appointment routes
router.post(
  '/elders/:elderId/appointments',
  checkElderAccess,
  authorizeRoles('family', 'admin'),
  createAppointmentValidation,
  createAppointment
);
router.get('/elders/:elderId/appointments', checkElderAccess, getElderAppointments);

// Appointment status actions
router.put(
  '/appointments/:id/confirm',
  authorizeRoles('doctor'),
  confirmAppointment
);
router.put(
  '/appointments/:id/complete',
  authorizeRoles('doctor'),
  completeAppointment
);
router.put('/appointments/:id/cancel', cancelAppointment);

module.exports = router;
