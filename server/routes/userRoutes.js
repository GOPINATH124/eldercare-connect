const express = require('express');
const { lookupUser } = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');

const router = express.Router();

// Exact email lookup for assigning caregivers/doctors (family or admin only)
router.get('/lookup', protect, authorizeRoles('family', 'admin'), lookupUser);

module.exports = router;
