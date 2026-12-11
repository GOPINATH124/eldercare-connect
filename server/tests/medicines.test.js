const request = require('supertest');
const app = require('../app');

describe('Medicines API', () => {
  it('rejects invalid time format and creates a valid medicine', async () => {
    const fam = await request(app).post('/api/auth/register').send({
      name: 'Family User',
      email: 'medfam@test.com',
      password: 'Password123',
      role: 'family',
    });
    const token = fam.body.data.token;

    const elderRes = await request(app)
      .post('/api/elders')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Elder Med', age: 72 });
    const elderId = elderRes.body.data.elder._id;

    // Invalid time format ("25:99")
    const badRes = await request(app)
      .post(`/api/elders/${elderId}/medicines`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Metformin',
        dosage: '1 tablet',
        times: ['25:99'],
        startDate: '2026-01-01',
      });
    expect(badRes.statusCode).toBe(400);

    // Valid medicine
    const goodRes = await request(app)
      .post(`/api/elders/${elderId}/medicines`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Metformin',
        dosage: '1 tablet',
        times: ['08:00', '20:00'],
        startDate: '2026-01-01',
      });
    expect(goodRes.statusCode).toBe(201);
    expect(goodRes.body.data.medicine.name).toBe('Metformin');
  });
});
