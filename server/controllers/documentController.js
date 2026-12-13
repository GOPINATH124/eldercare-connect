const fs = require('fs');
const mongoose = require('mongoose');
const { validationResult } = require('express-validator');
const Document = require('../models/Document');
const DocumentChunk = require('../models/DocumentChunk');
const RecordQuestion = require('../models/RecordQuestion');
const AuditLog = require('../models/AuditLog');
const Elder = require('../models/Elder');
const { processDocumentUpload } = require('../services/documentService');
const { answerQuestion } = require('../services/ragService');
const { decryptBuffer, isEncryptionConfigured } = require('../utils/crypto');

// In-memory rate limit for /ask: userId -> [timestamps] (max 20/hour)
const askHistory = new Map();
const MAX_QUESTIONS_PER_HOUR = 20;

// Helper to verify user is linked to an elder (or is admin)
async function hasElderAccess(user, elderId) {
  if (user.role === 'admin') return true;
  const elder = await Elder.findById(elderId);
  if (!elder) return false;
  const uid = user._id.toString();
  return (
    elder.familyMembers.some((id) => id.toString() === uid) ||
    elder.caregivers.some((id) => id.toString() === uid) ||
    (elder.doctor && elder.doctor.toString() === uid)
  );
}

// @desc    Upload a PDF or text document for an elder
// @route   POST /api/elders/:elderId/documents
const uploadDocument = async (req, res, next) => {
  try {
    if (!isEncryptionConfigured()) {
      return res.status(503).json({
        success: false,
        message: 'Documents feature is not configured (DATA_ENCRYPTION_KEY missing)',
        data: null,
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please attach a PDF or .txt file (max 10 MB)',
        data: null,
      });
    }

    const title = (req.body.title || req.file.originalname || 'Document').trim();
    const type = req.body.type || 'other';

    const doc = await processDocumentUpload({
      elderId: req.elder._id,
      userId: req.user._id,
      title,
      type,
      file: req.file,
    });

    const statusCode = doc.status === 'ready' ? 201 : 400;
    return res.status(statusCode).json({
      success: doc.status === 'ready',
      message:
        doc.status === 'ready'
          ? 'Document uploaded and indexed successfully'
          : doc.errorMessage || 'Document processing failed',
      data: { document: doc },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    List documents for an elder
// @route   GET /api/elders/:elderId/documents
const getElderDocuments = async (req, res, next) => {
  try {
    const documents = await Document.find({ elder: req.elder._id })
      .populate('uploadedBy', 'name role')
      .select('-storagePath')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: 'Documents fetched successfully',
      data: { documents },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Decrypt and download a document file
// @route   GET /api/documents/:id/file
const downloadDocumentFile = async (req, res, next) => {
  try {
    if (!isEncryptionConfigured()) {
      return res.status(503).json({
        success: false,
        message: 'Documents feature is not configured',
        data: null,
      });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        message: 'Document not found',
        data: null,
      });
    }

    const doc = await Document.findById(id);
    if (!doc) {
      return res.status(404).json({
        success: false,
        message: 'Document not found',
        data: null,
      });
    }

    const allowed = await hasElderAccess(req.user, doc.elder);
    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: 'You are not allowed to access this document',
        data: null,
      });
    }

    if (!doc.storagePath || !fs.existsSync(doc.storagePath)) {
      return res.status(404).json({
        success: false,
        message: 'Stored file not found',
        data: null,
      });
    }

    const encryptedBuf = fs.readFileSync(doc.storagePath);
    const plainBuf = decryptBuffer(encryptedBuf);

    await AuditLog.create({
      action: 'document_download',
      user: req.user._id,
      elder: doc.elder,
      document: doc._id,
    });

    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${doc.originalName}"`
    );
    return res.send(plainBuf);
  } catch (error) {
    next(error);
  }
};

// @desc    Delete document, its chunks, and encrypted file
// @route   DELETE /api/documents/:id
const deleteDocument = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        message: 'Document not found',
        data: null,
      });
    }

    const doc = await Document.findById(id);
    if (!doc) {
      return res.status(404).json({
        success: false,
        message: 'Document not found',
        data: null,
      });
    }

    const elder = await Elder.findById(doc.elder);
    const uid = req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    const isUploader = doc.uploadedBy.toString() === uid;
    const isElderFamily =
      req.user.role === 'family' &&
      elder &&
      elder.familyMembers.some((fid) => fid.toString() === uid);

    if (!isAdmin && !isUploader && !isElderFamily) {
      return res.status(403).json({
        success: false,
        message: 'You are not allowed to delete this document',
        data: null,
      });
    }

    await DocumentChunk.deleteMany({ document: doc._id });
    if (doc.storagePath && fs.existsSync(doc.storagePath)) {
      fs.unlinkSync(doc.storagePath);
    }

    await AuditLog.create({
      action: 'document_delete',
      user: req.user._id,
      elder: doc.elder,
      document: doc._id,
    });

    await doc.deleteOne();

    return res.status(200).json({
      success: true,
      message: 'Document deleted successfully',
      data: null,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Ask a question grounded in the elder's uploaded records
// @route   POST /api/elders/:elderId/ask
const askRecords = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg,
        data: errors.array(),
      });
    }

    const userKey = req.user._id.toString();
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    const recent = (askHistory.get(userKey) || []).filter(
      (ts) => ts > oneHourAgo
    );

    if (recent.length >= MAX_QUESTIONS_PER_HOUR) {
      return res.status(429).json({
        success: false,
        message: 'Rate limit reached: maximum 20 questions per hour',
        data: null,
      });
    }

    recent.push(Date.now());
    askHistory.set(userKey, recent);

    const question = req.body.question.trim();
    const language = req.body.language === 'ta' ? 'ta' : 'en';

    const result = await answerQuestion(req.elder._id, question, language);

    const record = await RecordQuestion.create({
      elder: req.elder._id,
      user: req.user._id,
      question,
      answer: result.answer,
      sources: result.dbSources || [],
      found: result.found,
      source: result.source,
    });

    await AuditLog.create({
      action: 'record_question',
      user: req.user._id,
      elder: req.elder._id,
    });

    return res.status(200).json({
      success: true,
      message: 'Answer generated from uploaded records',
      data: {
        questionId: record._id,
        question: record.question,
        answer: result.answer,
        sources: result.sources,
        found: result.found,
        source: result.source,
        disclaimer: result.disclaimer,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get asking user's own question history for this elder
// @route   GET /api/elders/:elderId/questions
const getMyQuestions = async (req, res, next) => {
  try {
    const questions = await RecordQuestion.find({
      elder: req.elder._id,
      user: req.user._id,
    })
      .populate('sources.document', 'title type')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: 'Question history fetched successfully',
      data: { questions },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Submit helpful feedback for a question
// @route   PUT /api/questions/:id/feedback
const submitQuestionFeedback = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        message: 'Question not found',
        data: null,
      });
    }

    const q = await RecordQuestion.findById(id);
    if (!q || q.user.toString() !== req.user._id.toString()) {
      return res.status(404).json({
        success: false,
        message: 'Question not found',
        data: null,
      });
    }

    q.helpful = Boolean(req.body.helpful);
    await q.save();

    return res.status(200).json({
      success: true,
      message: 'Feedback saved',
      data: { question: q },
    });
  } catch (error) {
    next(error);
  }
};

// Helper for tests to reset in-memory rate limit
function resetAskRateLimit() {
  askHistory.clear();
}

module.exports = {
  uploadDocument,
  getElderDocuments,
  downloadDocumentFile,
  deleteDocument,
  askRecords,
  getMyQuestions,
  submitQuestionFeedback,
  resetAskRateLimit,
};
