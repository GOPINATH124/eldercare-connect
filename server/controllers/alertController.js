const mongoose = require('mongoose');
const nodemailer = require('nodemailer');
const Alert = require('../models/Alert');
const Elder = require('../models/Elder');
const { emitToElder } = require('../config/socket');

// Helper to check if a user is linked to an elder (or is admin)
const isUserLinkedToElder = (user, elder) => {
  if (!elder) return false;
  if (user.role === 'admin') return true;
  const userId = user._id.toString();
  const isFamily = elder.familyMembers.some((id) => id.toString() === userId);
  const isCaregiver = elder.caregivers.some((id) => id.toString() === userId);
  const isDoctor = elder.doctor && elder.doctor.toString() === userId;
  return isFamily || isCaregiver || isDoctor;
};

// Helper to send SOS email notifications if EMAIL_USER and EMAIL_PASS are configured
const sendSosEmails = async (elder, alert, triggeredBy) => {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.log('SOS email skipped: EMAIL_USER or EMAIL_PASS not configured');
    return;
  }

  try {
    const populatedElder = await Elder.findById(elder._id).populate(
      'familyMembers',
      'email name'
    );

    const recipients = new Set();
    if (populatedElder && populatedElder.familyMembers) {
      populatedElder.familyMembers.forEach((member) => {
        if (member.email) recipients.add(member.email);
      });
    }
    if (populatedElder && populatedElder.emergencyContacts) {
      populatedElder.emergencyContacts.forEach((contact) => {
        if (contact.email) recipients.add(contact.email);
      });
    }

    if (recipients.size === 0) return;

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: Array.from(recipients).join(','),
      subject: `URGENT SOS Alert for ${elder.name}`,
      text: `An SOS alert was triggered for ${elder.name} by ${triggeredBy.name} (${triggeredBy.role}).\n\nMessage: ${alert.message}\nTime: ${alert.createdAt}`,
    });
  } catch (error) {
    console.error('SOS email error:', error.message);
  }
};

// @desc    Trigger an SOS alert for an elder
// @route   POST /api/elders/:elderId/sos
const triggerSos = async (req, res, next) => {
  try {
    const customMessage =
      req.body && req.body.message ? String(req.body.message).trim() : '';

    const alert = await Alert.create({
      elder: req.elder._id,
      type: 'sos',
      severity: 'high',
      status: 'open',
      message:
        customMessage ||
        `SOS emergency alert triggered for ${req.elder.name} by ${req.user.name}`,
    });

    // Broadcast live SOS alert to the elder room
    emitToElder(req.elder._id, 'alert:new', alert);

    // Send email in background if configured
    await sendSosEmails(req.elder, alert, req.user);

    return res.status(201).json({
      success: true,
      message: 'SOS alert triggered successfully',
      data: { alert },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get alerts for all elders linked to the logged-in user
// @route   GET /api/alerts
const getAlerts = async (req, res, next) => {
  try {
    let elderFilter = {};

    if (req.user.role !== 'admin') {
      const userId = req.user._id;
      elderFilter = {
        $or: [
          { familyMembers: userId },
          { caregivers: userId },
          { doctor: userId },
        ],
      };
    }

    const elders = await Elder.find(elderFilter).select('_id');
    const elderIds = elders.map((e) => e._id);

    const filter = { elder: { $in: elderIds } };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.type) filter.type = req.query.type;

    const alerts = await Alert.find(filter)
      .populate('elder', 'name')
      .populate('acknowledgedBy', 'name role')
      .populate('resolvedBy', 'name role')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: 'Alerts fetched successfully',
      data: { alerts },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Acknowledge an alert
// @route   PUT /api/alerts/:alertId/acknowledge
const acknowledgeAlert = async (req, res, next) => {
  try {
    const { alertId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(alertId)) {
      return res.status(404).json({
        success: false,
        message: 'Alert not found',
        data: null,
      });
    }

    const alert = await Alert.findById(alertId);
    if (!alert) {
      return res.status(404).json({
        success: false,
        message: 'Alert not found',
        data: null,
      });
    }

    const elder = await Elder.findById(alert.elder);
    if (!isUserLinkedToElder(req.user, elder)) {
      return res.status(403).json({
        success: false,
        message: 'You are not allowed to update this alert',
        data: null,
      });
    }

    alert.status = 'acknowledged';
    alert.acknowledgedBy = req.user._id;
    alert.acknowledgedAt = new Date();
    await alert.save();

    emitToElder(alert.elder, 'alert:updated', alert);

    return res.status(200).json({
      success: true,
      message: 'Alert acknowledged',
      data: { alert },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Resolve an alert
// @route   PUT /api/alerts/:alertId/resolve
const resolveAlert = async (req, res, next) => {
  try {
    const { alertId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(alertId)) {
      return res.status(404).json({
        success: false,
        message: 'Alert not found',
        data: null,
      });
    }

    const alert = await Alert.findById(alertId);
    if (!alert) {
      return res.status(404).json({
        success: false,
        message: 'Alert not found',
        data: null,
      });
    }

    const elder = await Elder.findById(alert.elder);
    if (!isUserLinkedToElder(req.user, elder)) {
      return res.status(403).json({
        success: false,
        message: 'You are not allowed to update this alert',
        data: null,
      });
    }

    alert.status = 'resolved';
    alert.resolvedBy = req.user._id;
    alert.resolvedAt = new Date();
    await alert.save();

    emitToElder(alert.elder, 'alert:updated', alert);

    return res.status(200).json({
      success: true,
      message: 'Alert resolved',
      data: { alert },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  triggerSos,
  getAlerts,
  acknowledgeAlert,
  resolveAlert,
};
