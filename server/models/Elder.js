const mongoose = require('mongoose');

// Emergency contact sub-schema
const emergencyContactSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    relation: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

// Elder profile schema
const elderSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Elder name is required'],
      trim: true,
    },
    age: {
      type: Number,
      required: [true, 'Elder age is required'],
      min: [0, 'Age must be a positive number'],
    },
    gender: {
      type: String,
      enum: ['male', 'female', 'other'],
      default: 'other',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    voiceReminders: {
      enabled: { type: Boolean, default: false },
      language: { type: String, enum: ['ta-IN', 'en-IN'], default: 'ta-IN' },
      consentGiven: { type: Boolean, default: false },
      consentAt: { type: Date, default: null },
      consentBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      sayMedicineNames: { type: Boolean, default: false },
    },
    conditions: {
      type: [String],
      default: [],
    },
    allergies: {
      type: [String],
      default: [],
    },
    emergencyContacts: {
      type: [emergencyContactSchema],
      default: [],
    },
    familyMembers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    caregivers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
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

module.exports = mongoose.model('Elder', elderSchema);
