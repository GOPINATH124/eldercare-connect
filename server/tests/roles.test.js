const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const app = require('../app');
const User = require('../models/User');

describe('Role-Based Access Control', () => {
  it('returns 403 for family user on admin routes and 200 for admin', async () => {
    const familyReg = await request(app).post('/api/auth/register').send({
      name: 'Family User',
      email: 'fam@test.com',
      password: 'Password123',
      role: 'family',
    });

    const familyRes = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${familyReg.body.data.token}`);
    expect(familyRes.statusCode).toBe(403);

    // Create admin directly in test DB
    const hash = await bcrypt.hash('Password123', 10);
    const admin = await User.create({
      name: 'Admin',
      email: 'admin@test.com',
      password: hash,
      role: 'admin',
    });
    const adminToken = jwt.sign(
      { id: admin._id, role: admin.role },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    const adminRes = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.statusCode).toBe(200);
    expect(adminRes.body.success).toBe(true);
  });
});
