const twilio = require('twilio');
const { validationResult } = require('express-validator');
const Elder = require('../models/Elder');
const MedicineLog = require('../models/MedicineLog');
const VoiceCall = require('../models/VoiceCall');
const { emitToElder } = require('../config/socket');
const { VOICE_WORDS } = require('../config/voiceWords');
const { interpretSpeech } = require('../services/speechIntent');
const { getVoiceMessages } = require('../services/voiceMessages');
const {
  addSpeechOrAudio,
  isVoiceConfigured,
  maskPhone,
  placeTestCall,
} = require('../services/voiceService');

// In-memory rate limiter for voice-test: elderId -> [timestamps]
const testCallHistory = new Map();
const MAX_TEST_CALLS_PER_HOUR = 3;

// Verify Twilio webhook signature using TWILIO_AUTH_TOKEN and PUBLIC_BASE_URL
const verifyTwilioSignature = (req, res, next) => {
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const baseUrl = (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, '');
  const signature = req.headers['x-twilio-signature'];

  if (!authToken || !baseUrl || !signature) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: invalid Twilio signature',
      data: null,
    });
  }

  const fullUrl = `${baseUrl}${req.originalUrl}`;
  const isValid = twilio.validateRequest(
    authToken,
    signature,
    fullUrl,
    req.body || {}
  );

  if (!isValid) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: invalid Twilio signature',
      data: null,
    });
  }

  next();
};

// @desc    Return TwiML for outbound reminder or test call
// @route   POST /api/voice/twiml/:logId
const twimlHandler = async (req, res) => {
  const VoiceResponse = twilio.twiml.VoiceResponse;
  const twiml = new VoiceResponse();
  const baseUrl = (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, '');
  const { logId } = req.params;

  // Handle test call TwiML
  if (logId === 'test') {
    const lang = req.query.lang === 'en-IN' ? 'en-IN' : 'ta-IN';
    let elderName = 'Elder';
    if (req.query.elderId) {
      const elder = await Elder.findById(req.query.elderId).select('name');
      if (elder) elderName = elder.name;
    }
    const msgs = getVoiceMessages({ elderName, language: lang });
    addSpeechOrAudio(twiml, msgs.test, lang, 'test.mp3');
    return res.type('text/xml').send(twiml.toString());
  }

  const log = await MedicineLog.findById(logId)
    .populate('elder', 'name voiceReminders')
    .populate('medicine', 'name');

  if (!log || !log.elder) {
    twiml.say('Goodbye.');
    return res.type('text/xml').send(twiml.toString());
  }

  const lang = log.elder.voiceReminders?.language || 'ta-IN';
  const speechEnabled = process.env.VOICE_SPEECH_ENABLED === 'true';
  const msgs = getVoiceMessages({
    elderName: log.elder.name,
    medicineName: log.medicine?.name,
    sayMedicineNames: Boolean(log.elder.voiceReminders?.sayMedicineNames),
    language: lang,
    speechEnabled,
  });

  const gatherOpts = {
    input: speechEnabled ? 'dtmf speech' : 'dtmf',
    numDigits: 1,
    timeout: 8,
    action: `${baseUrl}/api/voice/gather/${logId}?attempt=${req.query.attempt || 1}`,
    method: 'POST',
  };

  if (speechEnabled) {
    const dict = VOICE_WORDS[lang] || VOICE_WORDS['en-IN'];
    gatherOpts.speechTimeout = 'auto';
    gatherOpts.language = lang;
    gatherOpts.hints = [...dict.yesWords, ...dict.noWords].join(', ');
    if (process.env.VOICE_SPEECH_MODEL) {
      gatherOpts.speechModel = process.env.VOICE_SPEECH_MODEL;
    }
  }

  const gather = twiml.gather(gatherOpts);
  addSpeechOrAudio(gather, msgs.reminder, lang, 'reminder.mp3');

  // If no input on first prompt, repeat once then say goodbye
  const gatherRetry = twiml.gather({
    input: 'dtmf',
    numDigits: 1,
    timeout: 8,
    action: `${baseUrl}/api/voice/gather/${logId}?attempt=${req.query.attempt || 1}&retried=1`,
    method: 'POST',
  });
  addSpeechOrAudio(gatherRetry, msgs.repeat, lang, 'repeat.mp3');

  addSpeechOrAudio(twiml, msgs.goodbye, lang, 'goodbye.mp3');
  return res.type('text/xml').send(twiml.toString());
};

// @desc    Handle DTMF keypad or speech input
// @route   POST /api/voice/gather/:logId
const gatherHandler = async (req, res) => {
  const VoiceResponse = twilio.twiml.VoiceResponse;
  const twiml = new VoiceResponse();
  const baseUrl = (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, '');
  const { logId } = req.params;
  const digit = req.body?.Digits;
  const speechResult = req.body?.SpeechResult;
  const rawConfidence = req.body?.Confidence;
  const callSid = req.body?.CallSid;

  const log = await MedicineLog.findById(logId)
    .populate('elder', 'name voiceReminders')
    .populate('medicine', 'name');

  if (!log || !log.elder) {
    twiml.say('Goodbye.');
    return res.type('text/xml').send(twiml.toString());
  }

  const lang = log.elder.voiceReminders?.language || 'ta-IN';
  const speechEnabled = process.env.VOICE_SPEECH_ENABLED === 'true';
  const msgs = getVoiceMessages({
    elderName: log.elder.name,
    medicineName: log.medicine?.name,
    sayMedicineNames: Boolean(log.elder.voiceReminders?.sayMedicineNames),
    language: lang,
    speechEnabled,
  });

  // Determine intent from keypad or speech (never store audio or full transcript)
  let intent = 'unclear';
  let method = null;
  let confidence = null;

  if (digit === '1') {
    intent = 'yes';
    method = 'keypad';
  } else if (digit === '2') {
    intent = 'no';
    method = 'keypad';
  } else if (speechEnabled && speechResult) {
    method = 'speech';
    confidence = rawConfidence !== undefined ? Number(rawConfidence) : 0;
    intent = interpretSpeech(speechResult, lang, confidence);
  }

  if (intent === 'yes') {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const canConfirm =
      log.status === 'pending' ||
      (log.status === 'missed' && log.scheduledTime >= twoHoursAgo);

    if (canConfirm) {
      log.status = 'taken';
      log.takenAt = new Date();
      log.takenVia = 'voice';
      log.markedBy = null;
      await log.save();

      emitToElder(log.elder._id, 'dose:updated', {
        logId: log._id,
        status: 'taken',
        takenVia: 'voice',
      });
    }

    await VoiceCall.findOneAndUpdate(
      callSid ? { callSid } : { log: log._id },
      { result: 'confirmed', method, confidence },
      { sort: { createdAt: -1 } }
    );

    addSpeechOrAudio(twiml, msgs.thankyou, lang, 'thankyou.mp3');
    return res.type('text/xml').send(twiml.toString());
  }

  if (intent === 'no') {
    await VoiceCall.findOneAndUpdate(
      callSid ? { callSid } : { log: log._id },
      { result: 'not_yet', method, confidence },
      { sort: { createdAt: -1 } }
    );

    addSpeechOrAudio(twiml, msgs.notyet, lang, 'notyet.mp3');
    return res.type('text/xml').send(twiml.toString());
  }

  // Unclear input: repeat once asking to press 1; after repeat, record no_input
  if (!req.query.retried) {
    const gatherRetry = twiml.gather({
      input: 'dtmf',
      numDigits: 1,
      timeout: 8,
      action: `${baseUrl}/api/voice/gather/${logId}?retried=1`,
      method: 'POST',
    });
    addSpeechOrAudio(gatherRetry, msgs.repeat, lang, 'repeat.mp3');
  } else {
    await VoiceCall.findOneAndUpdate(
      callSid ? { callSid } : { log: log._id },
      { result: 'no_input', method, confidence },
      { sort: { createdAt: -1 } }
    );
  }

  addSpeechOrAudio(twiml, msgs.goodbye, lang, 'goodbye.mp3');
  return res.type('text/xml').send(twiml.toString());
};

// @desc    Update VoiceCall status from Twilio statusCallback
// @route   POST /api/voice/status
const statusHandler = async (req, res) => {
  const { CallSid, CallStatus } = req.body || {};
  const statusMap = {
    queued: 'queued',
    ringing: 'ringing',
    'in-progress': 'answered',
    completed: 'completed',
    'no-answer': 'no_answer',
    busy: 'busy',
    failed: 'failed',
    canceled: 'failed',
  };

  if (CallSid && statusMap[CallStatus]) {
    await VoiceCall.findOneAndUpdate(
      { callSid: CallSid },
      { status: statusMap[CallStatus] }
    );
  }

  return res.status(200).send('OK');
};

// @desc    Update elder voice reminder settings (family or admin)
// @route   PUT /api/elders/:id/voice-settings
const updateVoiceSettings = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0].msg,
        data: errors.array(),
      });
    }

    const { phone, enabled, language, sayMedicineNames, consentGiven } =
      req.body;

    if (enabled === true && !consentGiven && !req.elder.voiceReminders?.consentGiven) {
      return res.status(400).json({
        success: false,
        message: 'Consent is required before enabling voice reminders',
        data: null,
      });
    }

    if (phone !== undefined) req.elder.phone = phone.trim();
    if (!req.elder.voiceReminders) req.elder.voiceReminders = {};

    if (enabled !== undefined) req.elder.voiceReminders.enabled = Boolean(enabled);
    if (language !== undefined) req.elder.voiceReminders.language = language;
    if (sayMedicineNames !== undefined) {
      req.elder.voiceReminders.sayMedicineNames = Boolean(sayMedicineNames);
    }
    if (consentGiven === true) {
      req.elder.voiceReminders.consentGiven = true;
      req.elder.voiceReminders.consentAt = new Date();
      req.elder.voiceReminders.consentBy = req.user._id;
    }

    await req.elder.save();

    return res.status(200).json({
      success: true,
      message: 'Voice settings updated',
      data: {
        phone: maskPhone(req.elder.phone),
        voiceReminders: req.elder.voiceReminders,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Place one test voice call (max 3 per elder per hour)
// @route   POST /api/elders/:id/voice-test
const sendTestCall = async (req, res, next) => {
  try {
    const elderKey = req.elder._id.toString();
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    const recent = (testCallHistory.get(elderKey) || []).filter(
      (ts) => ts > oneHourAgo
    );

    if (recent.length >= MAX_TEST_CALLS_PER_HOUR) {
      return res.status(429).json({
        success: false,
        message: 'Limit reached: maximum 3 test calls per elder per hour',
        data: null,
      });
    }

    const call = await placeTestCall(req.elder);
    recent.push(Date.now());
    testCallHistory.set(elderKey, recent);

    return res.status(200).json({
      success: true,
      message: 'Test call queued',
      data: {
        phone: maskPhone(req.elder.phone),
        callSid: call.callSid,
      },
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message || 'Could not place test call',
      data: null,
    });
  }
};

// @desc    Get latest 50 voice calls for an elder
// @route   GET /api/elders/:id/voice-calls
const getVoiceCalls = async (req, res, next) => {
  try {
    const calls = await VoiceCall.find({ elder: req.elder._id })
      .sort({ createdAt: -1 })
      .limit(50);

    return res.status(200).json({
      success: true,
      message: 'Voice calls fetched successfully',
      data: {
        voiceEnabled: isVoiceConfigured(),
        phone: maskPhone(req.elder.phone),
        calls,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  verifyTwilioSignature,
  twimlHandler,
  gatherHandler,
  statusHandler,
  updateVoiceSettings,
  sendTestCall,
  getVoiceCalls,
};
