const twilio = require('twilio');
const Elder = require('../models/Elder');
const Medicine = require('../models/Medicine');
const VoiceCall = require('../models/VoiceCall');

// Check if voice calls feature is enabled and all required Twilio vars exist
function isVoiceConfigured() {
  return (
    process.env.VOICE_CALLS_ENABLED === 'true' &&
    Boolean(process.env.TWILIO_ACCOUNT_SID) &&
    Boolean(process.env.TWILIO_AUTH_TOKEN) &&
    Boolean(process.env.TWILIO_PHONE_NUMBER) &&
    Boolean(process.env.PUBLIC_BASE_URL)
  );
}

// Mask phone number in logs and API responses (e.g. +91XXXXXX3210)
function maskPhone(phone) {
  if (!phone || typeof phone !== 'string') return '';
  if (phone.length <= 6) return '******';
  const start = phone.slice(0, 3);
  const end = phone.slice(-4);
  return `${start}${'X'.repeat(phone.length - 7)}${end}`;
}

function getTwilioClient() {
  return twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
}

// Append <Say> or <Play> (for ta-IN when TWILIO_TTS_VOICE is empty) to a TwiML node
function addSpeechOrAudio(node, text, language, audioFileName) {
  const ttsVoice = (process.env.TWILIO_TTS_VOICE || '').trim();

  if (language === 'ta-IN' && !ttsVoice) {
    const baseUrl = (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, '');
    node.play(`${baseUrl}/voice/${audioFileName}`);
    return;
  }

  if (ttsVoice) {
    node.say({ voice: ttsVoice, language }, text);
  } else {
    node.say({ language }, text);
  }
}

// Place an outbound reminder call for a pending MedicineLog
async function placeReminderCall(log, attempt = 1) {
  if (!isVoiceConfigured()) {
    return null;
  }

  try {
    if (!log || log.status !== 'pending') {
      return null;
    }

    const elder = await Elder.findById(log.elder);
    if (
      !elder ||
      !elder.voiceReminders?.enabled ||
      !elder.voiceReminders?.consentGiven ||
      !elder.phone
    ) {
      console.log(`Voice call skipped for elder ${log.elder}: disabled, no consent, or no phone`);
      return null;
    }

    await Medicine.findById(log.medicine).select('name');

    const baseUrl = process.env.PUBLIC_BASE_URL.replace(/\/$/, '');
    const client = getTwilioClient();

    const call = await client.calls.create({
      to: elder.phone,
      from: process.env.TWILIO_PHONE_NUMBER,
      url: `${baseUrl}/api/voice/twiml/${log._id}?attempt=${attempt}`,
      statusCallback: `${baseUrl}/api/voice/status`,
      statusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed'],
    });

    const voiceCall = await VoiceCall.create({
      log: log._id,
      elder: elder._id,
      attempt,
      callSid: call.sid || '',
      status: 'queued',
      result: 'pending',
    });

    console.log(
      `Voice call queued (attempt ${attempt}) to ${maskPhone(elder.phone)}`
    );
    return voiceCall;
  } catch (error) {
    console.error('Voice call error:', error.message);
    return null;
  }
}

// Place a one-off test call for an elder
async function placeTestCall(elder) {
  if (!isVoiceConfigured()) {
    throw new Error('Voice calls are not enabled or Twilio is not configured');
  }
  if (!elder.phone) {
    throw new Error('Elder phone number is required');
  }

  const baseUrl = process.env.PUBLIC_BASE_URL.replace(/\/$/, '');
  const client = getTwilioClient();
  const lang = elder.voiceReminders?.language || 'ta-IN';

  const call = await client.calls.create({
    to: elder.phone,
    from: process.env.TWILIO_PHONE_NUMBER,
    url: `${baseUrl}/api/voice/twiml/test?elderId=${elder._id}&lang=${lang}`,
    statusCallback: `${baseUrl}/api/voice/status`,
  });

  const voiceCall = await VoiceCall.create({
    log: null,
    elder: elder._id,
    attempt: 1,
    callSid: call.sid || '',
    status: 'queued',
    result: 'pending',
  });

  return voiceCall;
}

module.exports = {
  isVoiceConfigured,
  maskPhone,
  getTwilioClient,
  addSpeechOrAudio,
  placeReminderCall,
  placeTestCall,
};
