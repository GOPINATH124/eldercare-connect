const bcrypt = require('bcryptjs');
const { validationResult } = require('express-validator');
const User = require('../models/User');

const ALL_ROLES = ['family', 'caregiver', 'doctor', 'admin'];

// Format user without exposing password
const formatUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  isActive: user.isActive,
  createdAt: user.createdAt,
});

// @desc    Admin creates a user with any role (including admin)
// @route   POST /api/admin/users
const createUser = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg,
        data: errors.array(),
      });
    }

    const { name, email, password, phone, role } = req.body;
    const selectedRole = role || 'family';

    if (!ALL_ROLES.includes(selectedRole)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role specified',
        data: null,
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Email is already registered',
        data: null,
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      phone: phone ? phone.trim() : '',
      role: selectedRole,
    });

    return res.status(201).json({
      success: true,
      message: 'User created successfully',
      data: { user: formatUser(user) },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    List all users without passwords
// @route   GET /api/admin/users
const getAllUsers = async (req, res, next) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: 'Users fetched successfully',
      data: { users },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Activate or deactivate a user
// @route   PUT /api/admin/users/:id/status
const updateUserStatus = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        data: null,
      });
    }

    // Use provided isActive boolean, or toggle current status if omitted
    const nextStatus =
      typeof req.body.isActive === 'boolean' ? req.body.isActive : !user.isActive;

    user.isActive = nextStatus;
    await user.save();

    return res.status(200).json({
      success: true,
      message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully`,
      data: { user: formatUser(user) },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { createUser, getAllUsers, updateUserStatus };
