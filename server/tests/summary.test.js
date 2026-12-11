const request = require('supertest');
const app = require('../app');

describe('Daily Summary API', () => {
  it('returns source "rules" when GEMINI_API_KEY is not set', async () => {
    delete process.env.GEMINI_API_KEY;

    const fam = await request(app).post('/api/auth/register').send({
      name: 'Summary Family',
      email: 'sumfam@test.com',
      password: 'Password123',
      role: 'family',
    });
    const token = fam.body.data.token;

    const elderRes = await request(app)
      .post('/api/elders')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Elder Summary', age: 70 });
    const elderId = elderRes.body.data.elder._id;

    const res = await request(app)
      .get(`/api/elders/${elderId}/summary?days=1&language=en`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.source).toBe('rules');
    expect(res.body.data.disclaimer).toBeDefined();
    expect(res.body.data.stats).toBeDefined();
  });
});
