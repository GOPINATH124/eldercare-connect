const mongoose = require('mongoose');

// Human-in-the-loop approval request proposed by the Care Agent
const approvalRequestSchema = new mongoose.Schema(
  {
    run: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AgentRun',
      required: true,
    },
    elder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Elder',
      required: true,
    },
    type: {
      type: String,
      enum: ['appointment'],
      default: 'appointment',
    },
    payload: {
      doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      dateTime: { type: Date, required: true },
      reason: { type: String, required: true, trim: true },
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'expired'],
      default: 'pending',
    },
    decidedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    decidedAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

approvalRequestSchema.index({ elder: 1, status: 1 });

module.exports = mongoose.model('ApprovalRequest', approvalRequestSchema);
