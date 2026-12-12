const mongoose = require('mongoose');
const { validationResult } = require('express-validator');
const Elder = require('../models/Elder');
const User = require('../models/User');
const { maskPhone } = require('../services/voiceService');

// @desc    Create an elder profile (family only)
// @route   POST /api/elders
const createElder = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg,
        data: errors.array(),
      });
    }

    const {
      name,
      age,
      gender,
      address,
      conditions,
      allergies,
      emergencyContacts,
    } = req.body;

    const elder = await Elder.create({
      name: name.trim(),
      age,
      gender: gender || 'other',
      address: address ? address.trim() : '',
      conditions: Array.isArray(conditions) ? conditions : [],
      allergies: Array.isArray(allergies) ? allergies : [],
      emergencyContacts: Array.isArray(emergencyContacts) ? emergencyContacts : [],
      familyMembers: [req.user._id],
      createdBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: 'Elder profile created successfully',
      data: { elder },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    List elders linked to logged-in user (admin gets all)
// @route   GET /api/elders
const getElders = async (req, res, next) => {
  try {
    let filter = {};

    if (req.user.role !== 'admin') {
      const userId = req.user._id;
      filter = {
        $or: [
          { familyMembers: userId },
          { caregivers: userId },
          { doctor: userId },
        ],
      };
    }

    const elders = await Elder.find(filter)
      .populate('familyMembers', 'name email phone role')
      .populate('caregivers', 'name email phone role')
      .populate('doctor', 'name email phone role')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: 'Elders fetched successfully',
      data: { elders },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single elder profile
// @route   GET /api/elders/:id
const getElderById = async (req, res, next) => {
  try {
    const elder = await Elder.findById(req.elder._id)
      .populate('familyMembers', 'name email phone role')
      .populate('caregivers', 'name')
      .populate('doctor', 'name')
      .populate('voiceReminders.consentBy', 'name')
      .populate('createdBy', 'name email role');

    const elderObj = elder.toObject();
    if (elderObj.phone) {
      elderObj.phone = maskPhone(elderObj.phone);
    }

    return res.status(200).json({
      success: true,
      message: 'Elder profile fetched successfully',
      data: { elder: elderObj },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update elder profile (family or admin)
// @route   PUT /api/elders/:id
const updateElder = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg,
        data: errors.array(),
      });
    }

    const allowedFields = [
      'name',
      'age',
      'gender',
      'address',
      'conditions',
      'allergies',
      'emergencyContacts',
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        req.elder[field] = req.body[field];
      }
    });

    await req.elder.save();

    return res.status(200).json({
      success: true,
      message: 'Elder profile updated successfully',
      data: { elder: req.elder },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete elder profile (creator family or admin)
// @route   DELETE /api/elders/:id
const deleteElder = async (req, res, next) => {
  try {
    const isCreator =
      req.elder.createdBy.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isCreator && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Only the family creator or admin can delete this elder profile',
        data: null,
      });
    }

    await req.elder.deleteOne();

    return res.status(200).json({
      success: true,
      message: 'Elder profile deleted successfully',
      data: null,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Assign a caregiver to an elder (family or admin)
// @route   PUT /api/elders/:id/assign-caregiver
const assignCaregiver = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg,
        data: errors.array(),
      });
    }

    const { caregiverId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(caregiverId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid caregiverId',
        data: null,
      });
    }

    const caregiver = await User.findById(caregiverId).select('-password');
    if (!caregiver || caregiver.role !== 'caregiver') {
      return res.status(400).json({
        success: false,
        message: 'User must exist and have the caregiver role',
        data: null,
      });
    }

    // Add caregiver only if not already assigned
    const alreadyAssigned = req.elder.caregivers.some(
      (id) => id.toString() === caregiverId
    );
    if (!alreadyAssigned) {
      req.elder.caregivers.push(caregiver._id);
      await req.elder.save();
    }

    return res.status(200).json({
      success: true,
      message: 'Caregiver assigned successfully',
      data: { elder: req.elder },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Assign a doctor to an elder (family or admin)
// @route   PUT /api/elders/:id/assign-doctor
const assignDoctor = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg,
        data: errors.array(),
      });
    }

    const { doctorId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(doctorId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid doctorId',
        data: null,
      });
    }

    const doctor = await User.findById(doctorId).select('-password');
    if (!doctor || doctor.role !== 'doctor') {
      return res.status(400).json({
        success: false,
        message: 'User must exist and have the doctor role',
        data: null,
      });
    }

    req.elder.doctor = doctor._id;
    await req.elder.save();

    return res.status(200).json({
      success: true,
      message: 'Doctor assigned successfully',
      data: { elder: req.elder },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createElder,
  getElders,
  getElderById,
  updateElder,
  deleteElder,
  assignCaregiver,
  assignDoctor,
};
