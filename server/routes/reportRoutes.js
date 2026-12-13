const express = require('express');
const {
  getAdherenceReportJson,
  getAdherenceReportPdf,
} = require('../controllers/reportController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { checkElderAccess } = require('../middleware/elderAccess');

const router = express.Router();

// Protected report routes: family, doctor, or admin only (caregivers get 403)
router.get(
  '/elders/:elderId/reports/adherence',
  protect,
  authorizeRoles('family', 'doctor', 'admin'),
  checkElderAccess,
  getAdherenceReportJson
);

router.get(
  '/elders/:elderId/reports/adherence.pdf',
  protect,
  authorizeRoles('family', 'doctor', 'admin'),
  checkElderAccess,
  getAdherenceReportPdf
);

module.exports = router;
