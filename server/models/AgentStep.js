const mongoose = require('mongoose');

// Audit log entry for every step inside an AgentRun
const agentStepSchema = new mongoose.Schema({
  run: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AgentRun',
    required: true,
  },
  index: {
    type: Number,
    required: true,
  },
  kind: {
    type: String,
    enum: ['model_message', 'tool_call', 'tool_result', 'blocked'],
    required: true,
  },
  toolName: {
    type: String,
    default: '',
  },
  args: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
  },
  result: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
  },
  ok: {
    type: Boolean,
    default: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

agentStepSchema.index({ run: 1, index: 1 });

module.exports = mongoose.model('AgentStep', agentStepSchema);
