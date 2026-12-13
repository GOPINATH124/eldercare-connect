const mongoose = require('mongoose');
const DocumentChunk = require('../models/DocumentChunk');
const { embedTexts } = require('./documentService');
const { decryptText } = require('../utils/crypto');

function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

// Retrieve top k decrypted passages for this elder only
async function retrieve(elderId, question, k) {
  const topK = k || Number(process.env.RAG_TOP_K) || 5;
  const minSim = Number(process.env.RAG_MIN_SIMILARITY) || 0.55;
  const mode = process.env.RAG_SEARCH_MODE || 'local';

  const [queryVector] = await embedTexts([question], 'RETRIEVAL_QUERY');

  if (mode === 'atlas') {
    const elderObjId = new mongoose.Types.ObjectId(elderId);
    const results = await DocumentChunk.aggregate([
      {
        $vectorSearch: {
          index: 'vector_index',
          path: 'embedding',
          queryVector,
          numCandidates: topK * 10,
          limit: topK,
          filter: { elder: elderObjId },
        },
      },
      {
        $addFields: {
          similarity: { $meta: 'vectorSearchScore' },
        },
      },
      { $match: { similarity: { $gte: minSim } } },
      {
        $lookup: {
          from: 'documents',
          localField: 'document',
          foreignField: '_id',
          as: 'docInfo',
        },
      },
      { $unwind: { path: '$docInfo', preserveNullAndEmptyArrays: true } },
    ]);

    return results.map((r) => ({
      documentId: r.document,
      documentTitle: r.docInfo?.title || 'Document',
      chunkIndex: r.chunkIndex,
      text: decryptText(r.text),
      similarity: r.similarity,
    }));
  }

  // Local mode: load ONLY chunks belonging to this elder
  const chunks = await DocumentChunk.find({ elder: elderId }).populate(
    'document',
    'title'
  );

  const scored = chunks
    .map((chunk) => ({
      documentId: chunk.document?._id || chunk.document,
      documentTitle: chunk.document?.title || 'Document',
      chunkIndex: chunk.chunkIndex,
      text: decryptText(chunk.text),
      similarity: cosineSimilarity(queryVector, chunk.embedding),
    }))
    .filter((item) => item.similarity >= minSim)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, topK);

  return scored;
}

module.exports = { cosineSimilarity, retrieve };
