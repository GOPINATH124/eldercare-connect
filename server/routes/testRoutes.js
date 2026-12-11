const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');

const router = express.Router();

// Role-specific test routes (each route allows only one role)
router.get('/family', protect, authorizeRoles('family'), (req, res) => {
  res.json({ message: 'Welcome Family Member', user: req.user.email });
});

router.get('/caregiver', protect, authorizeRoles('caregiver'), (req, res) => {
  res.json({ message: 'Welcome Caregiver', user: req.user.email });
});

router.get('/doctor', protect, authorizeRoles('doctor'), (req, res) => {
  res.json({ message: 'Welcome Doctor', user: req.user.email });
});

router.get('/admin', protect, authorizeRoles('admin'), (req, res) => {
  res.json({ message: 'Welcome Admin', user: req.user.email });
});

module.exports = router;
