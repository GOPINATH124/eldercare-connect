const mongoose = require('mongoose');

// Metadata for an elder's uploaded medical document (file stored encrypted on disk)
const documentSchema = new mongoose.Schema(
  {
    elder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Elder',
      required: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: [
        'prescription',
        'lab_report',
        'discharge_summary',
        'guideline',
        'other',
      ],
      default: 'other',
    },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    storagePath: { type: String, default: '' },
    status: {
      type: String,
      enum: ['processing', 'ready', 'failed'],
      default: 'processing',
    },
    errorMessage: { type: String, default: '' },
    chunkCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

documentSchema.index({ elder: 1, createdAt: -1 });

module.exports = mongoose.model('Document', documentSchema);
