const mongoose = require('mongoose');

// Encrypted text chunk + vector embedding for RAG retrieval
const documentChunkSchema = new mongoose.Schema(
  {
    document: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
    },
    elder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Elder',
      required: true,
    },
    chunkIndex: {
      type: Number,
      required: true,
    },
    // Stored AES-256-GCM encrypted
    text: {
      type: String,
      required: true,
    },
    embedding: {
      type: [Number],
      required: true,
    },
  },
  { timestamps: true }
);

documentChunkSchema.index({ elder: 1 });
documentChunkSchema.index({ document: 1 });

module.exports = mongoose.model('DocumentChunk', documentChunkSchema);
