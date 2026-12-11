const mongoose = require('mongoose');
const { validationResult } = require('express-validator');
const Appointment = require('../models/Appointment');
const Elder = require('../models/Elder');
const User = require('../models/User');
const { emitToElder } = require('../config/socket');

// @desc    Request a doctor appointment for an elder
// @route   POST /api/elders/:elderId/appointments
const createAppointment = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg,
        data: errors.array(),
      });
    }

    const { dateTime, reason } = req.body;
    const appointmentDate = new Date(dateTime);

    if (appointmentDate <= new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Appointment dateTime must be in the future',
        data: null,
      });
    }

    // Elder must have an assigned doctor
    if (!req.elder.doctor) {
      return res.status(400).json({
        success: false,
        message: 'This elder does not have an assigned doctor yet',
        data: null,
      });
    }

    const doctorUser = await User.findById(req.elder.doctor).select('role');
    if (!doctorUser || doctorUser.role !== 'doctor') {
      return res.status(400).json({
        success: false,
        message: 'Assigned doctor account is invalid',
        data: null,
      });
    }

    // Block double booking for the same doctor at the exact same dateTime
    const conflict = await Appointment.findOne({
      doctor: req.elder.doctor,
      dateTime: appointmentDate,
      status: { $in: ['requested', 'confirmed'] },
    });

    if (conflict) {
      return res.status(409).json({
        success: false,
        message: 'Doctor already has an appointment booked at this date and time',
        data: null,
      });
    }

    const appointment = await Appointment.create({
      elder: req.elder._id,
      doctor: req.elder.doctor,
      requestedBy: req.user._id,
      dateTime: appointmentDate,
      reason: reason.trim(),
    });

    emitToElder(req.elder._id, 'appointment:updated', appointment);

    return res.status(201).json({
      success: true,
      message: 'Appointment requested successfully',
      data: { appointment },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    List appointments for an elder (?status=)
// @route   GET /api/elders/:elderId/appointments
const getElderAppointments = async (req, res, next) => {
  try {
    const filter = { elder: req.elder._id };
    if (req.query.status) {
      filter.status = req.query.status;
    }

    const appointments = await Appointment.find(filter)
      .populate('doctor', 'name email role')
      .populate('requestedBy', 'name role')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: 'Appointments fetched successfully',
      data: { appointments },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Doctor sees their own appointments; family sees their elders' appointments
// @route   GET /api/appointments/my
const getMyAppointments = async (req, res, next) => {
  try {
    let filter = {};

    if (req.user.role === 'doctor') {
      filter = { doctor: req.user._id };
    } else if (req.user.role === 'family') {
      const elders = await Elder.find({ familyMembers: req.user._id }).select(
        '_id'
      );
      const elderIds = elders.map((e) => e._id);
      filter = { elder: { $in: elderIds } };
    } else if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You are not allowed to access this resource',
        data: null,
      });
    }

    const appointments = await Appointment.find(filter)
      .populate('elder', 'name age')
      .populate('doctor', 'name email')
      .populate('requestedBy', 'name role')
      .sort({ dateTime: 1 });

    return res.status(200).json({
      success: true,
      message: 'My appointments fetched successfully',
      data: { appointments },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Confirm an appointment (assigned doctor only)
// @route   PUT /api/appointments/:id/confirm
const confirmAppointment = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found',
        data: null,
      });
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found',
        data: null,
      });
    }

    if (appointment.doctor.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only the assigned doctor can confirm this appointment',
        data: null,
      });
    }

    if (appointment.status !== 'requested') {
      return res.status(400).json({
        success: false,
        message: `Cannot confirm an appointment with status "${appointment.status}"`,
        data: null,
      });
    }

    appointment.status = 'confirmed';
    await appointment.save();

    emitToElder(appointment.elder, 'appointment:updated', appointment);

    return res.status(200).json({
      success: true,
      message: 'Appointment confirmed',
      data: { appointment },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Complete an appointment with optional doctorNotes (assigned doctor only)
// @route   PUT /api/appointments/:id/complete
const completeAppointment = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found',
        data: null,
      });
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found',
        data: null,
      });
    }

    if (appointment.doctor.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Only the assigned doctor can complete this appointment',
        data: null,
      });
    }

    if (appointment.status !== 'confirmed') {
      return res.status(400).json({
        success: false,
        message: `Only confirmed appointments can be completed (current: "${appointment.status}")`,
        data: null,
      });
    }

    appointment.status = 'completed';
    if (req.body.doctorNotes !== undefined) {
      appointment.doctorNotes = String(req.body.doctorNotes).trim();
    }
    await appointment.save();

    emitToElder(appointment.elder, 'appointment:updated', appointment);

    return res.status(200).json({
      success: true,
      message: 'Appointment marked as completed',
      data: { appointment },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Cancel an appointment (requester family, assigned doctor, or admin)
// @route   PUT /api/appointments/:id/cancel
const cancelAppointment = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found',
        data: null,
      });
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found',
        data: null,
      });
    }

    const userId = req.user._id.toString();
    const isRequester = appointment.requestedBy.toString() === userId;
    const isAssignedDoctor = appointment.doctor.toString() === userId;
    const isAdmin = req.user.role === 'admin';

    if (!isRequester && !isAssignedDoctor && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'You are not allowed to cancel this appointment',
        data: null,
      });
    }

    if (
      appointment.status === 'completed' ||
      appointment.status === 'cancelled'
    ) {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel an appointment with status "${appointment.status}"`,
        data: null,
      });
    }

    appointment.status = 'cancelled';
    await appointment.save();

    emitToElder(appointment.elder, 'appointment:updated', appointment);

    return res.status(200).json({
      success: true,
      message: 'Appointment cancelled',
      data: { appointment },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createAppointment,
  getElderAppointments,
  getMyAppointments,
  confirmAppointment,
  completeAppointment,
  cancelAppointment,
};
