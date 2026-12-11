const mongoose = require('mongoose');
const Elder = require('../models/Elder');

// Check if the logged-in user is linked to the elder (or is admin)
const checkElderAccess = async (req, res, next) => {
  try {
    const elderId = req.params.id || req.params.elderId;

    if (!mongoose.Types.ObjectId.isValid(elderId)) {
      return res.status(404).json({
        success: false,
        message: 'Elder not found',
        data: null,
      });
    }

    const elder = await Elder.findById(elderId);
    if (!elder) {
      return res.status(404).json({
        success: false,
        message: 'Elder not found',
        data: null,
      });
    }

    const userId = req.user._id.toString();

    // Admin has access to all elders
    if (req.user.role === 'admin') {
      req.elder = elder;
      return next();
    }

    const isFamily = elder.familyMembers.some((id) => id.toString() === userId);
    const isCaregiver = elder.caregivers.some((id) => id.toString() === userId);
    const isDoctor = elder.doctor && elder.doctor.toString() === userId;

    if (!isFamily && !isCaregiver && !isDoctor) {
      return res.status(403).json({
        success: false,
        message: 'You are not allowed to access this elder profile',
        data: null,
      });
    }

    // Attach elder document for downstream controllers
    req.elder = elder;
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = { checkElderAccess };
