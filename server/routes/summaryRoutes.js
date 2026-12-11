const express = require('express');
const { getElderSummary } = require('../controllers/summaryController');
const { protect } = require('../middleware/authMiddleware');
const { checkElderAccess } = require('../middleware/elderAccess');

const router = express.Router();

// Protected summary route for any user linked to the elder
router.get(
  '/elders/:elderId/summary',
  protect,
  checkElderAccess,
  getElderSummary
);

module.exports = router;
