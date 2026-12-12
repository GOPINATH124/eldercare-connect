const request = require('supertest');
const mongoose = require('mongoose');

// Mock twilio before requiring app/services
const mockCallsCreate = jest.fn().mockResolvedValue({ sid: 'CA_MOCK_123' });
const mockValidateRequest = jest.fn(() => true);

jest.mock('twilio', () => {
  const actualTwilio = jest.requireActual('twilio');
  const mockFn = jest.fn(() => ({
    calls: { create: mockCallsCreate },
  }));
  mockFn.validateRequest = mockValidateRequest;
  mockFn.twiml = actualTwilio.twiml;
  return mockFn;
});

const app = require('../app');
const Elder = require('../models/Elder');
const Medicine = require('../models/Medicine');
const MedicineLog = require('../models/MedicineLog');
const VoiceCall = require('../models/VoiceCall');
const Alert = require('../models/Alert');
const { placeReminderCall, isVoiceConfigured } = require('../services/voiceService');
const { interpretSpeech } = require('../services/speechIntent');
const { runReminderCheck } = require('../jobs/reminderJob');

describe('Voice-Call Medicine Reminders', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.VOICE_CALLS_ENABLED = 'true';
    process.env.TWILIO_ACCOUNT_SID = 'AC_TEST';
    process.env.TWILIO_AUTH_TOKEN = 'AUTH_TEST';
    process.env.TWILIO_PHONE_NUMBER = '+15550001111';
    process.env.PUBLIC_BASE_URL = 'https://example.ngrok.io';
    process.env.VOICE_MAX_ATTEMPTS = '2';
    process.env.VOICE_RETRY_MINUTES = '10';
    mockValidateRequest.mockReturnValue(true);
  });

  afterEach(() => {
    delete process.env.VOICE_CALLS_ENABLED;
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_PHONE_NUMBER;
    delete process.env.PUBLIC_BASE_URL;
  });

  it('is off when env values are missing', () => {
    process.env.VOICE_CALLS_ENABLED = 'false';
    expect(isVoiceConfigured()).toBe(false);

    process.env.VOICE_CALLS_ENABLED = 'true';
    delete process.env.TWILIO_AUTH_TOKEN;
    expect(isVoiceConfigured()).toBe(false);
  });

  it('does not place a call without elder consent', async () => {
    const uid = new mongoose.Types.ObjectId();
    const elder = await Elder.create({
      name: 'No Consent Elder',
      age: 75,
      phone: '+919876543210',
      voiceReminders: { enabled: true, consentGiven: false },
      createdBy: uid,
    });
    const med = await Medicine.create({
      elder: elder._id,
      name: 'Med A',
      dosage: '1 tab',
      times: ['08:00'],
      startDate: new Date(),
      createdBy: uid,
    });
    const log = await MedicineLog.create({
      medicine: med._id,
      elder: elder._id,
      scheduledTime: new Date(),
      status: 'pending',
    });

    const res = await placeReminderCall(log, 1);
    expect(res).toBeNull();
    expect(mockCallsCreate).not.toHaveBeenCalled();
  });

  it('rejects webhook requests with invalid Twilio signature (403)', async () => {
    mockValidateRequest.mockReturnValue(false);
    const fakeId = new mongoose.Types.ObjectId();

    const res = await request(app)
      .post(`/api/voice/gather/${fakeId}`)
      .set('x-twilio-signature', 'bad_sig')
      .type('form')
      .send({ Digits: '1' });

    expect(res.statusCode).toBe(403);
  });

  it('marks pending log taken on digit 1 and records confirmed', async () => {
    const uid = new mongoose.Types.ObjectId();
    const elder = await Elder.create({
      name: 'Voice Elder',
      age: 74,
      phone: '+919876543210',
      voiceReminders: { enabled: true, consentGiven: true, language: 'en-IN' },
      createdBy: uid,
    });
    const med = await Medicine.create({
      elder: elder._id,
      name: 'Metformin',
      dosage: '1 tab',
      times: ['08:00'],
      startDate: new Date(),
      createdBy: uid,
    });
    const log = await MedicineLog.create({
      medicine: med._id,
      elder: elder._id,
      scheduledTime: new Date(),
      status: 'pending',
    });
    await VoiceCall.create({
      log: log._id,
      elder: elder._id,
      attempt: 1,
      callSid: 'CA_1',
    });

    const res = await request(app)
      .post(`/api/voice/gather/${log._id}`)
      .set('x-twilio-signature', 'valid_sig')
      .type('form')
      .send({ Digits: '1', CallSid: 'CA_1' });

    expect(res.statusCode).toBe(200);
    const updatedLog = await MedicineLog.findById(log._id);
    expect(updatedLog.status).toBe('taken');
    expect(updatedLog.takenVia).toBe('voice');

    const vc = await VoiceCall.findOne({ callSid: 'CA_1' });
    expect(vc.result).toBe('confirmed');
  });

  it('places a second attempt after retry time and creates voice_unconfirmed alert after last attempt', async () => {
    const uid = new mongoose.Types.ObjectId();
    const elder = await Elder.create({
      name: 'Retry Elder',
      age: 78,
      phone: '+919876543210',
      voiceReminders: { enabled: true, consentGiven: true },
      createdBy: uid,
    });
    const med = await Medicine.create({
      elder: elder._id,
      name: 'Amlodipine',
      dosage: '1 tab',
      times: ['08:00'],
      startDate: new Date(Date.now() - 86400000),
      createdBy: uid,
    });
    const log = await MedicineLog.create({
      medicine: med._id,
      elder: elder._id,
      scheduledTime: new Date(Date.now() - 15 * 60 * 1000),
      status: 'pending',
    });

    // Attempt 1 created 12 mins ago (> VOICE_RETRY_MINUTES=10)
    const twelveMinsAgo = new Date(Date.now() - 12 * 60 * 1000);
    await VoiceCall.create({
      log: log._id,
      elder: elder._id,
      attempt: 1,
      callSid: 'CA_ATTEMPT_1',
      createdAt: twelveMinsAgo,
      updatedAt: twelveMinsAgo,
    });

    // Run job -> should place attempt 2
    await runReminderCheck();
    expect(mockCallsCreate).toHaveBeenCalledTimes(1);
    const attempt2 = await VoiceCall.findOne({ log: log._id, attempt: 2 });
    expect(attempt2).not.toBeNull();

    // Age attempt 2 past retry time and run job again -> should create voice_unconfirmed Alert
    await VoiceCall.updateOne(
      { _id: attempt2._id },
      { $set: { createdAt: twelveMinsAgo } }
    );
    await runReminderCheck();

    const alert = await Alert.findOne({
      elder: elder._id,
      type: 'voice_unconfirmed',
      relatedLog: log._id,
    });
    expect(alert).not.toBeNull();
    expect(alert.severity).toBe('medium');
  });

  it('interprets Tamil and English speech accurately with confidence threshold', () => {
    process.env.VOICE_SPEECH_MIN_CONFIDENCE = '0.6';
    expect(interpretSpeech('இன்னும் இல்லை', 'ta-IN', 0.9)).toBe('no');
    expect(interpretSpeech('yes', 'en-IN', 0.85)).toBe('yes');
    expect(interpretSpeech('yes', 'en-IN', 0.4)).toBe('unclear');
  });

  it('keeps keypad-only TwiML when speech is disabled and enables speech when turned on', async () => {
    const uid = new mongoose.Types.ObjectId();
    const elder = await Elder.create({
      name: 'Speech Elder',
      age: 74,
      phone: '+919876543210',
      voiceReminders: { enabled: true, consentGiven: true, language: 'en-IN' },
      createdBy: uid,
    });
    const med = await Medicine.create({
      elder: elder._id,
      name: 'Med',
      dosage: '1 tab',
      times: ['08:00'],
      startDate: new Date(),
      createdBy: uid,
    });
    const log = await MedicineLog.create({
      medicine: med._id,
      elder: elder._id,
      scheduledTime: new Date(),
      status: 'pending',
    });

    process.env.VOICE_SPEECH_ENABLED = 'false';
    const keypadRes = await request(app)
      .post(`/api/voice/twiml/${log._id}`)
      .set('x-twilio-signature', 'valid')
      .type('form')
      .send({});
    expect(keypadRes.text).toContain('input="dtmf"');
    expect(keypadRes.text).not.toContain('dtmf speech');

    process.env.VOICE_SPEECH_ENABLED = 'true';
    const speechRes = await request(app)
      .post(`/api/voice/twiml/${log._id}`)
      .set('x-twilio-signature', 'valid')
      .type('form')
      .send({});
    expect(speechRes.text).toContain('input="dtmf speech"');

    // Unclear twice never marks taken
    await request(app)
      .post(`/api/voice/gather/${log._id}`)
      .set('x-twilio-signature', 'valid')
      .type('form')
      .send({ SpeechResult: 'hmm', Confidence: '0.2' });

    await request(app)
      .post(`/api/voice/gather/${log._id}?retried=1`)
      .set('x-twilio-signature', 'valid')
      .type('form')
      .send({ SpeechResult: 'hmm', Confidence: '0.2' });

    const unchanged = await MedicineLog.findById(log._id);
    expect(unchanged.status).toBe('pending');
  });
});
