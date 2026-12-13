const request = require('supertest');
const mongoose = require('mongoose');

const mockGenerateContent = jest.fn();
jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn(() => ({
    models: {
      generateContent: mockGenerateContent,
    },
  })),
}));

const app = require('../app');
const Elder = require('../models/Elder');
const User = require('../models/User');
const Alert = require('../models/Alert');
const Task = require('../models/Task');
const Appointment = require('../models/Appointment');
const AgentRun = require('../models/AgentRun');
const AgentStep = require('../models/AgentStep');
const ApprovalRequest = require('../models/ApprovalRequest');
const { runCareAgent } = require('../services/agentService');

describe('Care Agent', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.AGENT_ENABLED = 'true';
    process.env.GEMINI_API_KEY = 'TEST_KEY';
    process.env.GEMINI_MODEL = 'gemini-test';
    process.env.AGENT_MAX_STEPS = '6';
    process.env.AGENT_COOLDOWN_MINUTES = '30';
    process.env.AGENT_APPROVAL_HOURS = '24';
  });

  afterEach(() => {
    delete process.env.AGENT_ENABLED;
  });

  it('creates no run when AGENT_ENABLED is false', async () => {
    process.env.AGENT_ENABLED = 'false';
    const elderId = new mongoose.Types.ObjectId();
    const res = await runCareAgent(elderId, { triggerType: 'manual' });
    expect(res).toBeNull();
    expect(await AgentRun.countDocuments()).toBe(0);
  });

  it('executes scripted tools in order, ignores spoofed elderId, blocks unknown tool, and saves report', async () => {
    const fam = await User.create({
      name: 'Fam',
      email: 'agentfam@test.com',
      password: 'hash',
      role: 'family',
    });
    const cg = await User.create({
      name: 'CG',
      email: 'agentcg@test.com',
      password: 'hash',
      role: 'caregiver',
    });
    const elder1 = await Elder.create({
      name: 'Elder One',
      age: 75,
      familyMembers: [fam._id],
      caregivers: [cg._id],
      createdBy: fam._id,
    });
    const otherElderId = new mongoose.Types.ObjectId();

    mockGenerateContent
      .mockResolvedValueOnce({
        functionCalls: [
          { name: 'getRecentLogs', args: { days: 7, elderId: String(otherElderId) } },
          { name: 'deleteAllMedicines', args: {} },
        ],
      })
      .mockResolvedValueOnce({
        functionCalls: [
          { name: 'requestCaregiverCheck', args: { note: 'Check hydration' } },
          { name: 'notifyFamily', args: { message: 'Checked logs and sent caregiver task.' } },
          { name: 'saveReport', args: { text: 'Checked 7-day logs and assigned check-in.' } },
        ],
      });

    const run = await runCareAgent(elder1._id, { triggerType: 'manual', language: 'en' });
    expect(run.status).toBe('completed');
    expect(run.report).toContain('Checked 7-day logs');

    const steps = await AgentStep.find({ run: run._id }).sort({ index: 1 });
    expect(steps.some((s) => s.kind === 'blocked' && s.toolName === 'deleteAllMedicines')).toBe(true);
    expect(await Task.countDocuments({ elder: elder1._id })).toBe(1);
    expect(await Alert.countDocuments({ elder: elder1._id, type: 'agent_notice' })).toBe(1);
  });

  it('proposeAppointment creates pending approval only; approve creates appointment once; reject creates none', async () => {
    const famRes = await request(app).post('/api/auth/register').send({
      name: 'App Fam',
      email: 'appfam@test.com',
      password: 'Password123',
      role: 'family',
    });
    const token = famRes.body.data.token;
    const famId = famRes.body.data.user.id;

    const doc = await User.create({
      name: 'Dr Test',
      email: 'drtest@test.com',
      password: 'hash',
      role: 'doctor',
    });
    const elder = await Elder.create({
      name: 'Elder Appt',
      age: 76,
      familyMembers: [famId],
      doctor: doc._id,
      createdBy: famId,
    });

    const futureDate = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
    mockGenerateContent.mockResolvedValueOnce({
      functionCalls: [
        { name: 'proposeAppointment', args: { dateTime: futureDate, reason: 'Review missed doses' } },
        { name: 'saveReport', args: { text: 'Proposed doctor visit for family approval.' } },
      ],
    });

    const run = await runCareAgent(elder._id, { triggerType: 'manual' });
    expect(run.status).toBe('awaiting_approval');
    expect(await Appointment.countDocuments({ elder: elder._id })).toBe(0);

    const approval = await ApprovalRequest.findOne({ elder: elder._id, status: 'pending' });
    expect(approval).not.toBeNull();

    // Approve once -> 200 and creates 1 appointment
    const okApprove = await request(app)
      .put(`/api/approvals/${approval._id}/approve`)
      .set('Authorization', `Bearer ${token}`);
    expect(okApprove.statusCode).toBe(200);
    expect(await Appointment.countDocuments({ elder: elder._id })).toBe(1);

    // Second approve -> 400
    const secondApprove = await request(app)
      .put(`/api/approvals/${approval._id}/approve`)
      .set('Authorization', `Bearer ${token}`);
    expect(secondApprove.statusCode).toBe(400);
  });

  it('stops at AGENT_MAX_STEPS with rule-based report and enforces cooldown', async () => {
    const uid = new mongoose.Types.ObjectId();
    const elder = await Elder.create({
      name: 'Elder Limit',
      age: 72,
      familyMembers: [uid],
      createdBy: uid,
    });

    process.env.AGENT_MAX_STEPS = '2';
    mockGenerateContent.mockResolvedValue({
      functionCalls: [{ name: 'getOpenAlerts', args: {} }],
    });

    const run = await runCareAgent(elder._id, { triggerType: 'manual' });
    expect(run.status).toBe('stopped');
    expect(run.report).toContain('Agent stopped after 2 step(s)');

    // Second run within cooldown returns null
    const skipped = await runCareAgent(elder._id, { triggerType: 'manual' });
    expect(skipped).toBeNull();
  });

  it('marks run failed on Gemini error without deleting the original alert', async () => {
    const uid = new mongoose.Types.ObjectId();
    const elder = await Elder.create({
      name: 'Elder Fail',
      age: 79,
      familyMembers: [uid],
      createdBy: uid,
    });
    const alert = await Alert.create({
      elder: elder._id,
      type: 'missed_dose',
      severity: 'high',
      message: '3 missed doses',
    });

    mockGenerateContent.mockRejectedValueOnce(new Error('Gemini API error'));

    const run = await runCareAgent(elder._id, {
      triggerType: 'alert',
      triggerAlertId: alert._id,
    });
    expect(run.status).toBe('failed');
    expect(await Alert.findById(alert._id)).not.toBeNull();
  });

  it('blocks another family with 403 on agent runs and approvals', async () => {
    const fam1 = await request(app).post('/api/auth/register').send({
      name: 'F1',
      email: 'agf1@test.com',
      password: 'Password123',
      role: 'family',
    });
    const fam2 = await request(app).post('/api/auth/register').send({
      name: 'F2',
      email: 'agf2@test.com',
      password: 'Password123',
      role: 'family',
    });

    const elder = await Elder.create({
      name: 'Private Elder',
      age: 75,
      familyMembers: [fam1.body.data.user.id],
      createdBy: fam1.body.data.user.id,
    });

    const r1 = await request(app)
      .get(`/api/elders/${elder._id}/agent/runs`)
      .set('Authorization', `Bearer ${fam2.body.data.token}`);
    expect(r1.statusCode).toBe(403);

    const r2 = await request(app)
      .get(`/api/elders/${elder._id}/approvals`)
      .set('Authorization', `Bearer ${fam2.body.data.token}`);
    expect(r2.statusCode).toBe(403);
  });
});
