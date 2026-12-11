const request = require('supertest');
const app = require('../app');

describe('Auth API', () => {
  it('registers a family user successfully without returning password', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Test Family',
      email: 'family@test.com',
      password: 'Password123',
      role: 'family',
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.email).toBe('family@test.com');
    expect(res.body.data.user.password).toBeUndefined();
  });

  it('rejects duplicate email registration', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'User One',
      email: 'dup@test.com',
      password: 'Password123',
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'User Two',
      email: 'dup@test.com',
      password: 'Password123',
    });

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('blocks admin role in public register', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Fake Admin',
      email: 'admin@test.com',
      password: 'Password123',
      role: 'admin',
    });

    expect(res.statusCode).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('logs in with valid credentials and fails with wrong password', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Login User',
      email: 'login@test.com',
      password: 'Password123',
    });

    const okRes = await request(app).post('/api/auth/login').send({
      email: 'login@test.com',
      password: 'Password123',
    });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.body.data.token).toBeDefined();

    const failRes = await request(app).post('/api/auth/login').send({
      email: 'login@test.com',
      password: 'WrongPassword',
    });
    expect(failRes.statusCode).toBe(401);
  });

  it('returns user on /api/auth/me with token and 401 without token', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Me User',
      email: 'me@test.com',
      password: 'Password123',
    });

    const noTokenRes = await request(app).get('/api/auth/me');
    expect(noTokenRes.statusCode).toBe(401);

    const withTokenRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.body.data.token}`);
    expect(withTokenRes.statusCode).toBe(200);
    expect(withTokenRes.body.data.user.email).toBe('me@test.com');
  });
});
