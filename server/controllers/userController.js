const User = require('../models/User');

const ALLOWED_LOOKUP_ROLES = ['caregiver', 'doctor'];

// @desc    Exact email lookup for an active caregiver or doctor
// @route   GET /api/users/lookup?email=&role=caregiver|doctor
const lookupUser = async (req, res, next) => {
  try {
    const { email, role } = req.query;

    if (!email || !role || !ALLOWED_LOOKUP_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Provide an exact email and role (caregiver or doctor)',
        data: null,
      });
    }

    const user = await User.findOne({
      email: String(email).toLowerCase().trim(),
      role,
      isActive: true,
    }).select('_id name role');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: `No active ${role} found with that email`,
        data: null,
      });
    }

    // Never return email, phone, or password
    return res.status(200).json({
      success: true,
      message: 'User found',
      data: {
        user: {
          id: user._id,
          name: user.name,
          role: user.role,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { lookupUser };
