const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');
const Elder = require('../models/Elder');
const Medicine = require('../models/Medicine');
const MedicineLog = require('../models/MedicineLog');
const AuditLog = require('../models/AuditLog');
const { getPartOfDay, buildAdherenceReport } = require('../services/reportDataService');
const { resetReportRateLimit } = require('../controllers/reportController');

describe('Adherence Report API & PDF', () => {
  beforeEach(() => {
    resetReportRateLimit();
  });

  it('ignores pending doses, handles 0 doses, and keeps deterministic reportId', async () => {
    const uid = new mongoose.Types.ObjectId();
    const elder = await Elder.create({
      name: 'Report Elder',
      age: 75,
      phone: '+919876543210',
      address: 'Private Street 12',
      createdBy: uid,
    });

    const emptyReport = await buildAdherenceReport(elder._id, 30, { name: 'U', role: 'family' });
    expect(emptyReport.overall.percentage).toBeNull();
    expect(emptyReport.elder.phone).toBeUndefined();
    expect(emptyReport.elder.address).toBeUndefined();

    const med = await Medicine.create({
      elder: elder._id,
      name: 'Metformin',
      dosage: '1 tab',
      times: ['08:00', '13:00', '21:00'],
      startDate: new Date(Date.now() - 5 * 86400000),
      createdBy: uid,
    });

    // 2 taken, 1 missed, 2 pending -> percentage = 2 / 3 = 67%
    const base = new Date();
    base.setHours(8, 0, 0, 0);
    await MedicineLog.insertMany([
      { medicine: med._id, elder: elder._id, scheduledTime: new Date(base.getTime() - 86400000), status: 'taken' },
      { medicine: med._id, elder: elder._id, scheduledTime: new Date(base.getTime() - 2 * 86400000), status: 'taken' },
      { medicine: med._id, elder: elder._id, scheduledTime: new Date(base.getTime() - 3 * 86400000), status: 'missed' },
      { medicine: med._id, elder: elder._id, scheduledTime: new Date(base.getTime()), status: 'pending' },
      { medicine: med._id, elder: elder._id, scheduledTime: new Date(base.getTime() - 4 * 86400000), status: 'pending' },
    ]);

    const r1 = await buildAdherenceReport(elder._id, 30, { name: 'A', role: 'family' });
    const r2 = await buildAdherenceReport(elder._id, 30, { name: 'B', role: 'doctor' });

    expect(r1.overall.taken).toBe(2);
    expect(r1.overall.missed).toBe(1);
    expect(r1.overall.pending).toBe(2);
    expect(r1.overall.percentage).toBe(67);
    expect(r1.perMedicine[0].percentage).toBe(67);
    expect(r1.reportId).toBe(r2.reportId);
  });

  it('checks byPartOfDay boundaries (11:59 morning, 12:00 afternoon, 04:59 night)', () => {
    expect(getPartOfDay(new Date('2026-12-12T11:59:00+05:30'))).toBe('morning');
    expect(getPartOfDay(new Date('2026-12-12T12:00:00+05:30'))).toBe('afternoon');
    expect(getPartOfDay(new Date('2026-12-12T04:59:00+05:30'))).toBe('night');
  });

  it('streams PDF starting with %PDF, sets headers, logs AuditLog, and handles Tamil & 90 days', async () => {
    const fam = await request(app).post('/api/auth/register').send({
      name: 'Rep Fam',
      email: 'repfam@test.com',
      password: 'Password123',
      role: 'family',
    });
    const token = fam.body.data.token;
    const famId = fam.body.data.user.id;

    const elder = await Elder.create({
      name: 'Meenakshi',
      age: 74,
      familyMembers: [famId],
      createdBy: famId,
    });

    const med = await Medicine.create({
      elder: elder._id,
      name: 'Amlodipine',
      dosage: '1 tab',
      times: ['08:00'],
      startDate: new Date(Date.now() - 80 * 86400000),
      createdBy: famId,
    });

    // Insert 60 missed logs (more than 50 cap)
    const missedDocs = [];
    for (let i = 1; i <= 60; i++) {
      missedDocs.push({
        medicine: med._id,
        elder: elder._id,
        scheduledTime: new Date(Date.now() - i * 86400000),
        status: 'missed',
      });
    }
    await MedicineLog.insertMany(missedDocs);

    const pdfRes = await request(app)
      .get(`/api/elders/${elder._id}/reports/adherence.pdf?days=90&language=ta`)
      .set('Authorization', `Bearer ${token}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });

    expect(pdfRes.statusCode).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(pdfRes.headers['content-disposition']).toContain('eldercare-meenakshi-adherence-');
    expect(pdfRes.body.slice(0, 4).toString()).toBe('%PDF');

    const audit = await AuditLog.findOne({ elder: elder._id, action: 'report_download' });
    expect(audit).not.toBeNull();
  });

  it('blocks caregiver and other family with 403', async () => {
    const fam1 = await request(app).post('/api/auth/register').send({
      name: 'F1',
      email: 'rf1@test.com',
      password: 'Password123',
      role: 'family',
    });
    const fam2 = await request(app).post('/api/auth/register').send({
      name: 'F2',
      email: 'rf2@test.com',
      password: 'Password123',
      role: 'family',
    });
    const cg = await request(app).post('/api/auth/register').send({
      name: 'CG',
      email: 'rcg@test.com',
      password: 'Password123',
      role: 'caregiver',
    });

    const elder = await Elder.create({
      name: 'Private',
      age: 75,
      familyMembers: [fam1.body.data.user.id],
      caregivers: [cg.body.data.user.id],
      createdBy: fam1.body.data.user.id,
    });

    const cgRes = await request(app)
      .get(`/api/elders/${elder._id}/reports/adherence`)
      .set('Authorization', `Bearer ${cg.body.data.token}`);
    expect(cgRes.statusCode).toBe(403);

    const otherRes = await request(app)
      .get(`/api/elders/${elder._id}/reports/adherence`)
      .set('Authorization', `Bearer ${fam2.body.data.token}`);
    expect(otherRes.statusCode).toBe(403);
  });
});
