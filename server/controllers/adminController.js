const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { validationResult } = require('express-validator');
const User = require('../models/User');
const Elder = require('../models/Elder');
const MedicineLog = require('../models/MedicineLog');
const Alert = require('../models/Alert');
const Appointment = require('../models/Appointment');
const Task = require('../models/Task');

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

// @desc    Admin creates a user with any role (skips if email already exists)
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

    const existingUser = await User.findOne({
      email: email.toLowerCase().trim(),
    }).select('-password');

    if (existingUser) {
      return res.status(200).json({
        success: true,
        message: 'User already exists, skipped',
        data: { user: formatUser(existingUser), skipped: true },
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

// @desc    List users with filters (?role=&isActive=) and pagination (?page=&limit=)
// @route   GET /api/admin/users
const getAllUsers = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.role) {
      filter.role = req.query.role;
    }
    if (req.query.isActive === 'true') {
      filter.isActive = true;
    } else if (req.query.isActive === 'false') {
      filter.isActive = false;
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .select('-password')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      User.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Users fetched successfully',
      data: {
        users,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Activate or deactivate a user (admin cannot deactivate themselves)
// @route   PUT /api/admin/users/:id/status
const updateUserStatus = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        data: null,
      });
    }

    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        data: null,
      });
    }

    const nextStatus =
      typeof req.body.isActive === 'boolean' ? req.body.isActive : !user.isActive;

    // Prevent admin from deactivating their own account
    if (
      user._id.toString() === req.user._id.toString() &&
      nextStatus === false
    ) {
      return res.status(400).json({
        success: false,
        message: 'Admin cannot deactivate their own account',
        data: null,
      });
    }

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

// @desc    List all elders with linked family, caregivers, and doctor names
// @route   GET /api/admin/elders
const getAllElders = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const [elders, total] = await Promise.all([
      Elder.find()
        .populate('familyMembers', 'name email')
        .populate('caregivers', 'name email')
        .populate('doctor', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Elder.countDocuments(),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Elders fetched successfully',
      data: {
        elders,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Platform-wide analytics using MongoDB aggregations
// @route   GET /api/admin/stats
const getAdminStats = async (req, res, next) => {
  try {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const eightWeeksAgo = new Date(now.getTime() - 56 * 24 * 60 * 60 * 1000);

    const [
      usersAgg,
      totalElders,
      adherenceAgg,
      alertsPerWeekAgg,
      alertsByTypeAgg,
      openAlerts,
      appointmentsAgg,
      tasksAgg,
    ] = await Promise.all([
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      Elder.countDocuments(),
      MedicineLog.aggregate([
        { $match: { scheduledTime: { $gte: thirtyDaysAgo } } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Alert.aggregate([
        { $match: { createdAt: { $gte: eightWeeksAgo } } },
        {
          $group: {
            _id: {
              $dateTrunc: {
                date: '$createdAt',
                unit: 'week',
                startOfWeek: 'monday',
                timezone: 'Asia/Kolkata',
              },
            },
            total: { $sum: 1 },
            low: {
              $sum: { $cond: [{ $eq: ['$severity', 'low'] }, 1, 0] },
            },
            medium: {
              $sum: { $cond: [{ $eq: ['$severity', 'medium'] }, 1, 0] },
            },
            high: {
              $sum: { $cond: [{ $eq: ['$severity', 'high'] }, 1, 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Alert.aggregate([{ $group: { _id: '$type', count: { $sum: 1 } } }]),
      Alert.countDocuments({ status: 'open' }),
      Appointment.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Task.aggregate([
        { $match: { dueTime: { $gte: thirtyDaysAgo } } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            done: {
              $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] },
            },
          },
        },
      ]),
    ]);

    const usersByRole = { family: 0, caregiver: 0, doctor: 0, admin: 0 };
    usersAgg.forEach((item) => {
      if (item._id) usersByRole[item._id] = item.count;
    });

    const adherenceCounts = { taken: 0, missed: 0, pending: 0 };
    adherenceAgg.forEach((item) => {
      if (item._id) adherenceCounts[item._id] = item.count;
    });
    const resolvedDoses = adherenceCounts.taken + adherenceCounts.missed;
    const adherencePercentage =
      resolvedDoses > 0
        ? Math.round((adherenceCounts.taken / resolvedDoses) * 100)
        : 0;

    const alertsPerWeek = alertsPerWeekAgg.map((w) => ({
      weekStart: w._id,
      total: w.total,
      bySeverity: {
        low: w.low,
        medium: w.medium,
        high: w.high,
      },
    }));

    const alertsByType = {
      missed_dose: 0,
      inactivity: 0,
      sos: 0,
      vitals: 0,
    };
    alertsByTypeAgg.forEach((item) => {
      if (item._id) alertsByType[item._id] = item.count;
    });

    const appointmentsByStatus = {
      requested: 0,
      confirmed: 0,
      completed: 0,
      cancelled: 0,
    };
    appointmentsAgg.forEach((item) => {
      if (item._id) appointmentsByStatus[item._id] = item.count;
    });

    const taskStats = tasksAgg[0] || { total: 0, done: 0 };
    const tasksCompletionRate =
      taskStats.total > 0
        ? Math.round((taskStats.done / taskStats.total) * 100)
        : 0;

    return res.status(200).json({
      success: true,
      message: 'Admin stats fetched successfully',
      data: {
        usersByRole,
        totalElders,
        adherence: {
          taken: adherenceCounts.taken,
          missed: adherenceCounts.missed,
          pending: adherenceCounts.pending,
          percentage: adherencePercentage,
        },
        alertsPerWeek,
        alertsByType,
        openAlerts,
        appointmentsByStatus,
        tasksCompletionRate,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    30-day adherence percentage and missed count per elder (lowest first, limit 10)
// @route   GET /api/admin/stats/adherence-by-elder
const getAdherenceByElder = async (req, res, next) => {
  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const results = await MedicineLog.aggregate([
      {
        $match: {
          scheduledTime: { $gte: thirtyDaysAgo },
          status: { $in: ['taken', 'missed'] },
        },
      },
      {
        $group: {
          _id: '$elder',
          taken: { $sum: { $cond: [{ $eq: ['$status', 'taken'] }, 1, 0] } },
          missed: { $sum: { $cond: [{ $eq: ['$status', 'missed'] }, 1, 0] } },
        },
      },
      {
        $addFields: {
          total: { $add: ['$taken', '$missed'] },
          percentage: {
            $round: [
              {
                $multiply: [
                  { $divide: ['$taken', { $add: ['$taken', '$missed'] }] },
                  100,
                ],
              },
              0,
            ],
          },
        },
      },
      { $sort: { percentage: 1, missed: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: 'elders',
          localField: '_id',
          foreignField: '_id',
          as: 'elderInfo',
        },
      },
      { $unwind: { path: '$elderInfo', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          elderId: '$_id',
          elderName: { $ifNull: ['$elderInfo.name', 'Unknown'] },
          taken: 1,
          missed: 1,
          percentage: 1,
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      message: 'Adherence by elder fetched successfully',
      data: { elders: results },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createUser,
  getAllUsers,
  updateUserStatus,
  getAllElders,
  getAdminStats,
  getAdherenceByElder,
};
