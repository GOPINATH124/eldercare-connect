const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');

const router = express.Router();

// Protected role-specific test routes
router.get('/family', protect, authorizeRoles('family'), (req, res) => {
  res.json({
    success: true,
    message: 'Hello family',
    data: { user: req.user },
  });
});

router.get('/caregiver', protect, authorizeRoles('caregiver'), (req, res) => {
  res.json({
    success: true,
    message: 'Hello caregiver',
    data: { user: req.user },
  });
});

router.get('/doctor', protect, authorizeRoles('doctor'), (req, res) => {
  res.json({
    success: true,
    message: 'Hello doctor',
    data: { user: req.user },
  });
});

router.get('/admin', protect, authorizeRoles('admin'), (req, res) => {
  res.json({
    success: true,
    message: 'Hello admin',
    data: { user: req.user },
  });
});

module.exports = router;
