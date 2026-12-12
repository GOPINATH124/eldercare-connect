const mongoose = require('mongoose');

// Tracks each scheduled medicine dose for an elder
const medicineLogSchema = new mongoose.Schema(
  {
    medicine: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medicine',
      required: true,
    },
    elder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Elder',
      required: true,
    },
    scheduledTime: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'taken', 'missed'],
      default: 'pending',
    },
    takenAt: {
      type: Date,
      default: null,
    },
    takenVia: {
      type: String,
      enum: ['app', 'voice'],
      default: 'app',
    },
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate logs for the same medicine at the same scheduledTime
medicineLogSchema.index({ medicine: 1, scheduledTime: 1 }, { unique: true });

// Indexes for 30-day adherence and elder log queries
medicineLogSchema.index({ scheduledTime: -1 });
medicineLogSchema.index({ elder: 1, scheduledTime: -1 });

module.exports = mongoose.model('MedicineLog', medicineLogSchema);
