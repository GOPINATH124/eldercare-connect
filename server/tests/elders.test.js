const request = require('supertest');
const app = require('../app');

describe('Elders API', () => {
  it('allows family to read their own elder and blocks another family (403)', async () => {
    const fam1 = await request(app).post('/api/auth/register').send({
      name: 'Family One',
      email: 'fam1@test.com',
      password: 'Password123',
      role: 'family',
    });

    const fam2 = await request(app).post('/api/auth/register').send({
      name: 'Family Two',
      email: 'fam2@test.com',
      password: 'Password123',
      role: 'family',
    });

    const elderRes = await request(app)
      .post('/api/elders')
      .set('Authorization', `Bearer ${fam1.body.data.token}`)
      .send({ name: 'Elder One', age: 75 });

    expect(elderRes.statusCode).toBe(201);
    const elderId = elderRes.body.data.elder._id;

    // Family 1 can read their own elder (caregivers/doctor expose id & name only)
    const ownRead = await request(app)
      .get(`/api/elders/${elderId}`)
      .set('Authorization', `Bearer ${fam1.body.data.token}`);
    expect(ownRead.statusCode).toBe(200);
    expect(ownRead.body.data.elder.name).toBe('Elder One');

    // Family 2 gets 403
    const otherRead = await request(app)
      .get(`/api/elders/${elderId}`)
      .set('Authorization', `Bearer ${fam2.body.data.token}`);
    expect(otherRead.statusCode).toBe(403);
  });
});
