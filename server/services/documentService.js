const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const pdfParse = require('pdf-parse');
const { GoogleGenAI } = require('@google/genai');
const Document = require('../models/Document');
const DocumentChunk = require('../models/DocumentChunk');
const AuditLog = require('../models/AuditLog');
const { encryptBuffer, encryptText, isEncryptionConfigured } = require('../utils/crypto');

const SCANNED_PDF_MSG =
  'No readable text found. Scanned images are not supported yet. Upload a text PDF or a .txt file.';

// Split text into ~800-char chunks with ~100-char overlap on paragraph/sentence boundaries
function chunkText(rawText, chunkSize = 800, overlap = 100, maxChunks = 200) {
  const clean = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!clean) return [];

  const chunks = [];
  let start = 0;

  while (start < clean.length && chunks.length < maxChunks) {
    let end = Math.min(start + chunkSize, clean.length);

    if (end < clean.length) {
      const slice = clean.slice(start, end);
      const paraIdx = slice.lastIndexOf('\n\n');
      const sentIdx = Math.max(
        slice.lastIndexOf('. '),
        slice.lastIndexOf('.\n')
      );

      if (paraIdx > chunkSize * 0.5) {
        end = start + paraIdx + 2;
      } else if (sentIdx > chunkSize * 0.5) {
        end = start + sentIdx + 1;
      }
    }

    const piece = clean.slice(start, end).trim();
    if (piece) chunks.push(piece);

    if (end >= clean.length) break;
    start = Math.max(end - overlap, start + 1);
  }

  return chunks;
}

// Generate embeddings in batches using GEMINI_EMBEDDING_MODEL from .env
async function embedTexts(texts, taskType = 'RETRIEVAL_DOCUMENT') {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_EMBEDDING_MODEL;
  const dimensions = Number(process.env.EMBEDDING_DIMENSIONS) || 768;

  if (!apiKey || !model) {
    throw new Error('GEMINI_API_KEY and GEMINI_EMBEDDING_MODEL must be set in .env');
  }

  const ai = new GoogleGenAI({ apiKey });
  const vectors = [];

  // Process in small batches of 20
  for (let i = 0; i < texts.length; i += 20) {
    const batch = texts.slice(i, i + 20);
    for (const content of batch) {
      const res = await ai.models.embedContent({
        model,
        contents: content,
        config: {
          taskType,
          outputDimensionality: dimensions,
        },
      });
      const values = res?.embeddings?.[0]?.values || res?.embedding?.values;
      if (!Array.isArray(values)) {
        throw new Error('Embedding API returned invalid vector');
      }
      vectors.push(values);
    }
  }

  return vectors;
}

// Extract text, encrypt file + chunks, embed, and save Document
async function processDocumentUpload({ elderId, userId, title, type, file }) {
  if (!isEncryptionConfigured()) {
    throw new Error('Documents feature is disabled: DATA_ENCRYPTION_KEY is missing');
  }

  const doc = await Document.create({
    elder: elderId,
    uploadedBy: userId,
    title: title.trim(),
    type: type || 'other',
    originalName: file.originalname,
    mimeType: file.mimetype,
    sizeBytes: file.size,
    status: 'processing',
  });

  try {
    let extractedText = '';
    if (file.mimetype === 'application/pdf') {
      const parsed = await pdfParse(file.buffer);
      extractedText = parsed.text || '';
    } else {
      extractedText = file.buffer.toString('utf8');
    }

    if (!extractedText.trim()) {
      doc.status = 'failed';
      doc.errorMessage = SCANNED_PDF_MSG;
      await doc.save();
      return doc;
    }

    // Save encrypted file under /server/uploads/<elderId>/<random>
    const uploadDir = path.join(__dirname, '..', 'uploads', String(elderId));
    fs.mkdirSync(uploadDir, { recursive: true });
    const fileName = crypto.randomBytes(16).toString('hex');
    const storagePath = path.join(uploadDir, fileName);
    fs.writeFileSync(storagePath, encryptBuffer(file.buffer));
    doc.storagePath = storagePath;

    const chunks = chunkText(extractedText);
    const embeddings = await embedTexts(chunks, 'RETRIEVAL_DOCUMENT');

    const chunkDocs = chunks.map((text, idx) => ({
      document: doc._id,
      elder: elderId,
      chunkIndex: idx,
      text: encryptText(text),
      embedding: embeddings[idx],
    }));

    await DocumentChunk.insertMany(chunkDocs);

    doc.status = 'ready';
    doc.chunkCount = chunkDocs.length;
    await doc.save();

    await AuditLog.create({
      action: 'document_upload',
      user: userId,
      elder: elderId,
      document: doc._id,
    });

    return doc;
  } catch (error) {
    doc.status = 'failed';
    doc.errorMessage = error.message || 'Document processing failed';
    await doc.save();
    return doc;
  }
}

module.exports = {
  SCANNED_PDF_MSG,
  chunkText,
  embedTexts,
  processDocumentUpload,
};
