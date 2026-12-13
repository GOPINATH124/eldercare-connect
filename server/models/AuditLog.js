const mongoose = require('mongoose');

// Audit trail for document uploads, downloads, deletions, and record questions
const auditLogSchema = new mongoose.Schema({
  action: {
    type: String,
    enum: [
      'document_upload',
      'document_download',
      'document_delete',
      'record_question',
      'report_download',
    ],
    required: true,
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  elder: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Elder',
    required: true,
  },
  document: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Document',
    default: null,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

auditLogSchema.index({ elder: 1, createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
