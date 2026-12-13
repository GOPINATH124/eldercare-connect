const express = require('express');
const multer = require('multer');
const { body } = require('express-validator');
const {
  uploadDocument,
  getElderDocuments,
  downloadDocumentFile,
  deleteDocument,
  askRecords,
  getMyQuestions,
  submitQuestionFeedback,
} = require('../controllers/documentController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { checkElderAccess } = require('../middleware/elderAccess');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB max
  fileFilter: (req, file, cb) => {
    const allowed = ['application/pdf', 'text/plain'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and plain text (.txt) files are allowed'));
    }
  },
});

const askValidation = [
  body('question')
    .trim()
    .isLength({ min: 3, max: 500 })
    .withMessage('Question must be between 3 and 500 characters'),
];

router.use(protect);

// Document management routes
router.post(
  '/elders/:elderId/documents',
  checkElderAccess,
  authorizeRoles('family', 'doctor', 'admin'),
  upload.single('file'),
  uploadDocument
);
router.get('/elders/:elderId/documents', checkElderAccess, getElderDocuments);
router.get('/documents/:id/file', downloadDocumentFile);
router.delete('/documents/:id', deleteDocument);

// RAG question-answering routes
router.post(
  '/elders/:elderId/ask',
  checkElderAccess,
  askValidation,
  askRecords
);
router.get('/elders/:elderId/questions', checkElderAccess, getMyQuestions);
router.put('/questions/:id/feedback', submitQuestionFeedback);

module.exports = router;
