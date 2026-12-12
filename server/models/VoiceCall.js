const mongoose = require('mongoose');

// Tracks outbound Twilio voice reminder calls for a medicine log
const voiceCallSchema = new mongoose.Schema(
  {
    log: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MedicineLog',
      default: null,
    },
    elder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Elder',
      required: true,
    },
    attempt: {
      type: Number,
      default: 1,
    },
    callSid: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: [
        'queued',
        'ringing',
        'answered',
        'completed',
        'no_answer',
        'busy',
        'failed',
      ],
      default: 'queued',
    },
    result: {
      type: String,
      enum: ['confirmed', 'not_yet', 'no_input', 'failed', 'pending'],
      default: 'pending',
    },
    method: {
      type: String,
      enum: ['keypad', 'speech', null],
      default: null,
    },
    confidence: {
      type: Number,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

voiceCallSchema.index({ log: 1, createdAt: -1 });

module.exports = mongoose.model('VoiceCall', voiceCallSchema);
