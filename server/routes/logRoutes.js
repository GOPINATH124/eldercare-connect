const express = require('express');
const {
  getElderLogs,
  markLogTaken,
  getElderAlerts,
} = require('../controllers/logController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { checkElderAccess } = require('../middleware/elderAccess');

const router = express.Router();

// All routes require authentication
router.use(protect);

// Elder medicine logs & alerts (accessible to users linked to the elder)
router.get('/elders/:elderId/logs', checkElderAccess, getElderLogs);
router.get('/elders/:elderId/alerts', checkElderAccess, getElderAlerts);

// Mark a specific dose log as taken (family, caregiver, or admin linked to elder)
router.put(
  '/logs/:logId/taken',
  authorizeRoles('family', 'caregiver', 'admin'),
  markLogTaken
);

module.exports = router;
