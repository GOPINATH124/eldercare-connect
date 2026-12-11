const mongoose = require('mongoose');

// Caregiver task schema linked to an elder
const taskSchema = new mongoose.Schema(
  {
    elder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Elder',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    dueTime: {
      type: Date,
      required: [true, 'Due time is required'],
    },
    status: {
      type: String,
      enum: ['pending', 'done'],
      default: 'pending',
    },
    completedAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Index for 30-day task completion analytics
taskSchema.index({ dueTime: -1 });

module.exports = mongoose.model('Task', taskSchema);
