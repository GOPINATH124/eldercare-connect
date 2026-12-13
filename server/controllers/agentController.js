const mongoose = require('mongoose');
const AgentRun = require('../models/AgentRun');
const AgentStep = require('../models/AgentStep');
const ApprovalRequest = require('../models/ApprovalRequest');
const Appointment = require('../models/Appointment');
const Elder = require('../models/Elder');
const { runCareAgent, isAgentEnabled } = require('../services/agentService');
const { emitToElder } = require('../config/socket');

// Helper to verify user is linked to an elder (or admin)
async function hasElderAccess(user, elderId) {
  if (user.role === 'admin') return true;
  const elder = await Elder.findById(elderId);
  if (!elder) return false;
  const uid = user._id.toString();
  return (
    elder.familyMembers.some((id) => id.toString() === uid) ||
    elder.caregivers.some((id) => id.toString() === uid) ||
    (elder.doctor && elder.doctor.toString() === uid)
  );
}

// @desc    Manually trigger a Care Agent run (family or admin)
// @route   POST /api/elders/:id/agent/run
const triggerAgentRun = async (req, res, next) => {
  try {
    if (!isAgentEnabled()) {
      return res.status(400).json({
        success: false,
        message: 'Care Agent is disabled or Gemini is not configured',
        data: null,
      });
    }

    const language = req.body?.language === 'ta' ? 'ta' : 'en';
    const runPromise = runCareAgent(req.elder._id, {
      triggerType: 'manual',
      language,
    });

    // Wait briefly or return immediately once created; if skipped due to cooldown, report clearly
    const run = await runPromise;
    if (!run) {
      return res.status(429).json({
        success: false,
        message: 'Agent is already running or in cooldown for this elder',
        data: null,
      });
    }

    return res.status(202).json({
      success: true,
      message: 'Care Agent run completed',
      data: { runId: run._id, status: run.status },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get latest 20 agent runs for an elder
// @route   GET /api/elders/:id/agent/runs
const getElderAgentRuns = async (req, res, next) => {
  try {
    const runs = await AgentRun.find({ elder: req.elder._id })
      .sort({ startedAt: -1 })
      .limit(20);

    return res.status(200).json({
      success: true,
      message: 'Agent runs fetched successfully',
      data: { runs },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get a single agent run with its ordered steps
// @route   GET /api/agent/runs/:id
const getAgentRunById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        message: 'Agent run not found',
        data: null,
      });
    }

    const run = await AgentRun.findById(id);
    if (!run) {
      return res.status(404).json({
        success: false,
        message: 'Agent run not found',
        data: null,
      });
    }

    const allowed = await hasElderAccess(req.user, run.elder);
    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: 'You are not allowed to access this agent run',
        data: null,
      });
    }

    const steps = await AgentStep.find({ run: run._id }).sort({ index: 1 });

    return res.status(200).json({
      success: true,
      message: 'Agent run fetched successfully',
      data: { run, steps },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get approval requests for an elder (?status=pending)
// @route   GET /api/elders/:id/approvals
const getElderApprovals = async (req, res, next) => {
  try {
    const filter = { elder: req.elder._id };
    if (req.query.status) {
      filter.status = req.query.status;
    }

    const approvals = await ApprovalRequest.find(filter)
      .populate('payload.doctor', 'name')
      .populate('decidedBy', 'name role')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: 'Approvals fetched successfully',
      data: { approvals },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Approve a pending appointment proposal (family or admin)
// @route   PUT /api/approvals/:id/approve
const approveRequest = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        message: 'Approval request not found',
        data: null,
      });
    }

    const approval = await ApprovalRequest.findById(id);
    if (!approval) {
      return res.status(404).json({
        success: false,
        message: 'Approval request not found',
        data: null,
      });
    }

    const allowed = await hasElderAccess(req.user, approval.elder);
    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: 'You are not allowed to decide this approval',
        data: null,
      });
    }

    if (approval.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `Approval is already "${approval.status}"`,
        data: null,
      });
    }

    if (approval.expiresAt < new Date()) {
      approval.status = 'expired';
      await approval.save();
      return res.status(400).json({
        success: false,
        message: 'Approval request has expired',
        data: null,
      });
    }

    // Apply existing appointment double-booking and future-date checks
    const { doctor, dateTime, reason } = approval.payload;
    if (new Date(dateTime) <= new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Proposed appointment dateTime is no longer in the future',
        data: null,
      });
    }

    const conflict = await Appointment.findOne({
      doctor,
      dateTime: new Date(dateTime),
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
      elder: approval.elder,
      doctor,
      requestedBy: req.user._id,
      dateTime: new Date(dateTime),
      reason,
      status: 'requested',
    });

    approval.status = 'approved';
    approval.decidedBy = req.user._id;
    approval.decidedAt = new Date();
    await approval.save();

    await AgentRun.findByIdAndUpdate(approval.run, { status: 'completed' });

    emitToElder(approval.elder, 'appointment:updated', appointment);
    emitToElder(approval.elder, 'approval:updated', approval);

    return res.status(200).json({
      success: true,
      message: 'Approval accepted and appointment requested',
      data: { approval, appointment },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reject a pending approval request (family or admin)
// @route   PUT /api/approvals/:id/reject
const rejectRequest = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        message: 'Approval request not found',
        data: null,
      });
    }

    const approval = await ApprovalRequest.findById(id);
    if (!approval) {
      return res.status(404).json({
        success: false,
        message: 'Approval request not found',
        data: null,
      });
    }

    const allowed = await hasElderAccess(req.user, approval.elder);
    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: 'You are not allowed to decide this approval',
        data: null,
      });
    }

    if (approval.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `Approval is already "${approval.status}"`,
        data: null,
      });
    }

    approval.status = 'rejected';
    approval.decidedBy = req.user._id;
    approval.decidedAt = new Date();
    await approval.save();

    await AgentRun.findByIdAndUpdate(approval.run, { status: 'completed' });
    emitToElder(approval.elder, 'approval:updated', approval);

    return res.status(200).json({
      success: true,
      message: 'Approval rejected',
      data: { approval },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  triggerAgentRun,
  getElderAgentRuns,
  getAgentRunById,
  getElderApprovals,
  approveRequest,
  rejectRequest,
};
