const express = require('express');
const { body } = require('express-validator');
const {
  verifyTwilioSignature,
  twimlHandler,
  gatherHandler,
  statusHandler,
  updateVoiceSettings,
  sendTestCall,
  getVoiceCalls,
} = require('../controllers/voiceController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { checkElderAccess } = require('../middleware/elderAccess');

const router = express.Router();

// Twilio webhook routes (no JWT, verified by Twilio request signature)
router.post('/voice/twiml/:logId', verifyTwilioSignature, twimlHandler);
router.post('/voice/gather/:logId', verifyTwilioSignature, gatherHandler);
router.post('/voice/status', verifyTwilioSignature, statusHandler);

// Management routes (JWT protected, family or admin linked to elder)
const settingsValidation = [
  body('phone')
    .optional()
    .matches(/^\+[1-9]\d{7,14}$/)
    .withMessage('Phone must be in E.164 format (e.g. +919876543210)'),
  body('language')
    .optional()
    .isIn(['ta-IN', 'en-IN'])
    .withMessage('Language must be ta-IN or en-IN'),
];

router.put(
  '/elders/:id/voice-settings',
  protect,
  authorizeRoles('family', 'admin'),
  checkElderAccess,
  settingsValidation,
  updateVoiceSettings
);

router.post(
  '/elders/:id/voice-test',
  protect,
  authorizeRoles('family', 'admin'),
  checkElderAccess,
  sendTestCall
);

router.get(
  '/elders/:id/voice-calls',
  protect,
  authorizeRoles('family', 'admin'),
  checkElderAccess,
  getVoiceCalls
);

module.exports = router;
