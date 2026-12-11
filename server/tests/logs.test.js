const request = require('supertest');
const app = require('../app');
const Medicine = require('../models/Medicine');
const MedicineLog = require('../models/MedicineLog');

describe('Medicine Logs API', () => {
  it('marks a log taken once and fails the second time', async () => {
    const fam = await request(app).post('/api/auth/register').send({
      name: 'Log Family',
      email: 'logfam@test.com',
      password: 'Password123',
      role: 'family',
    });
    const token = fam.body.data.token;
    const userId = fam.body.data.user.id;

    const elderRes = await request(app)
      .post('/api/elders')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Elder Log', age: 76 });
    const elderId = elderRes.body.data.elder._id;

    const med = await Medicine.create({
      elder: elderId,
      name: 'Amlodipine',
      dosage: '1 tablet',
      times: ['09:00'],
      startDate: new Date(),
      createdBy: userId,
    });

    const log = await MedicineLog.create({
      medicine: med._id,
      elder: elderId,
      scheduledTime: new Date(),
      status: 'pending',
    });

    // First mark taken -> 200
    const first = await request(app)
      .put(`/api/logs/${log._id}/taken`)
      .set('Authorization', `Bearer ${token}`);
    expect(first.statusCode).toBe(200);
    expect(first.body.data.log.status).toBe('taken');

    // Second mark taken -> 400
    const second = await request(app)
      .put(`/api/logs/${log._id}/taken`)
      .set('Authorization', `Bearer ${token}`);
    expect(second.statusCode).toBe(400);

    // Range filter ?from=&to= returns populated medicine name and dosage
    const todayStr = new Date().toLocaleDateString('en-CA', {
      timeZone: 'Asia/Kolkata',
    });
    const rangeRes = await request(app)
      .get(`/api/elders/${elderId}/logs?from=${todayStr}&to=${todayStr}`)
      .set('Authorization', `Bearer ${token}`);
    expect(rangeRes.statusCode).toBe(200);
    expect(rangeRes.body.data.logs.length).toBe(1);
    expect(rangeRes.body.data.logs[0].medicine.name).toBe('Amlodipine');
    expect(rangeRes.body.data.logs[0].medicine.dosage).toBe('1 tablet');
  });
});
