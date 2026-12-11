const mongoose = require('mongoose');

// Health vitals schema for charts and monitoring
const vitalSchema = new mongoose.Schema(
  {
    elder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Elder',
      required: true,
    },
    type: {
      type: String,
      enum: ['bp', 'sugar', 'pulse', 'weight', 'temperature'],
      required: true,
    },
    value: {
      type: Number,
      required: true,
    },
    // Used only for bp (diastolic value)
    value2: {
      type: Number,
      default: null,
    },
    unit: {
      type: String,
      required: true,
      trim: true,
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    recordedAt: {
      type: Date,
      default: Date.now,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Vital', vitalSchema);
