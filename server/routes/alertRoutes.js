const express = require('express');
const {
  triggerSos,
  getAlerts,
  acknowledgeAlert,
  resolveAlert,
} = require('../controllers/alertController');
const { protect } = require('../middleware/authMiddleware');
const { checkElderAccess } = require('../middleware/elderAccess');

const router = express.Router();

// All alert routes require authentication
router.use(protect);

// Trigger SOS for a specific elder (any linked user)
router.post('/elders/:elderId/sos', checkElderAccess, triggerSos);

// List alerts across all elders linked to the logged-in user
router.get('/alerts', getAlerts);

// Acknowledge or resolve an alert (user must be linked to alert's elder)
router.put('/alerts/:alertId/acknowledge', acknowledgeAlert);
router.put('/alerts/:alertId/resolve', resolveAlert);

module.exports = router;
