const mongoose = require('mongoose');

// Tracks each execution of the Care Agent for an elder
const agentRunSchema = new mongoose.Schema({
  elder: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Elder',
    required: true,
  },
  triggerAlert: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Alert',
    default: null,
  },
  triggerType: {
    type: String,
    enum: ['alert', 'manual'],
    required: true,
  },
  status: {
    type: String,
    enum: ['running', 'completed', 'awaiting_approval', 'failed', 'stopped'],
    default: 'running',
  },
  language: {
    type: String,
    enum: ['en', 'ta'],
    default: 'en',
  },
  report: {
    type: String,
    default: '',
  },
  stepCount: {
    type: Number,
    default: 0,
  },
  errorMessage: {
    type: String,
    default: '',
  },
  startedAt: {
    type: Date,
    default: Date.now,
  },
  finishedAt: {
    type: Date,
    default: null,
  },
});

agentRunSchema.index({ elder: 1, startedAt: -1 });

module.exports = mongoose.model('AgentRun', agentRunSchema);
