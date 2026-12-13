const mongoose = require('mongoose');

// Stores rule-based and SOS alerts (missed doses, inactivity, sos, vitals)
const alertSchema = new mongoose.Schema(
  {
    elder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Elder',
      required: true,
    },
    type: {
      type: String,
      enum: ['missed_dose', 'inactivity', 'sos', 'vitals', 'voice_unconfirmed', 'agent_notice'],
      required: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
    status: {
      type: String,
      enum: ['open', 'acknowledged', 'resolved'],
      default: 'open',
    },
    relatedLog: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MedicineLog',
      default: null,
    },
    acknowledgedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    acknowledgedAt: {
      type: Date,
      default: null,
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for alert timeline and elder-scoped alert queries
alertSchema.index({ createdAt: -1 });
alertSchema.index({ elder: 1, createdAt: -1 });

module.exports = mongoose.model('Alert', alertSchema);
