const mongoose = require('mongoose');

// Stores a user's RAG question, grounded answer, and cited document chunks
const recordQuestionSchema = new mongoose.Schema(
  {
    elder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Elder',
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    question: { type: String, required: true },
    answer: { type: String, required: true },
    sources: [
      {
        document: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
        chunkIndex: { type: Number },
        _id: false,
      },
    ],
    found: { type: Boolean, default: false },
    source: {
      type: String,
      enum: ['ai', 'passages'],
      default: 'ai',
    },
    helpful: { type: Boolean, default: null },
  },
  { timestamps: true }
);

recordQuestionSchema.index({ elder: 1, user: 1, createdAt: -1 });

module.exports = mongoose.model('RecordQuestion', recordQuestionSchema);
