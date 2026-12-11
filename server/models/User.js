const mongoose = require('mongoose');

// User schema for Family Member, Caregiver, Doctor, and Admin
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    role: {
      type: String,
      enum: ['family', 'caregiver', 'doctor', 'admin'],
      default: 'family',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    // Automatically manage createdAt and updatedAt
    timestamps: true,
  }
);

module.exports = mongoose.model('User', userSchema);
