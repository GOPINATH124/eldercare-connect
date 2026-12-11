const request = require('supertest');
const app = require('../app');

describe('Users Lookup API', () => {
  it('returns id, name, role for exact match and 404 when not found', async () => {
    const fam = await request(app).post('/api/auth/register').send({
      name: 'Family Lookup',
      email: 'fam.lookup@test.com',
      password: 'Password123',
      role: 'family',
    });

    await request(app).post('/api/auth/register').send({
      name: 'Caregiver Match',
      email: 'cg.match@test.com',
      password: 'Password123',
      phone: '9876543210',
      role: 'caregiver',
    });

    const okRes = await request(app)
      .get('/api/users/lookup?email=cg.match@test.com&role=caregiver')
      .set('Authorization', `Bearer ${fam.body.data.token}`);

    expect(okRes.statusCode).toBe(200);
    expect(okRes.body.data.user.name).toBe('Caregiver Match');
    expect(okRes.body.data.user.role).toBe('caregiver');
    expect(okRes.body.data.user.email).toBeUndefined();
    expect(okRes.body.data.user.phone).toBeUndefined();

    const missRes = await request(app)
      .get('/api/users/lookup?email=missing@test.com&role=caregiver')
      .set('Authorization', `Bearer ${fam.body.data.token}`);
    expect(missRes.statusCode).toBe(404);
  });
});
