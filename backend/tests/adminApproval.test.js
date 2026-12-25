const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { app } = require('../server');
const User = require('../models/User');
const { connectTestDb, disconnectTestDb } = require('./setupMongo');

let adminToken;
let adminUser;

beforeAll(async () => {
  await connectTestDb();
});

afterAll(async () => {
  await disconnectTestDb();
});

beforeEach(async () => {
  await User.deleteMany({});
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash('admin123', salt);
  adminUser = await User.create({
    name: 'Platform Admin',
    email: 'admin@gls.edu.in',
    passwordHash,
    department: 'Administration',
    role: 'admin',
    status: 'approved',
  });
  adminToken = jwt.sign(
    { userId: adminUser._id, role: 'admin' },
    process.env.JWT_SECRET || 'true_guidance_super_secret_jwt_key_2026'
  );
});

describe('Admin User Approval Workflow API', () => {
  it('should allow admin to view pending user registrations', async () => {
    await User.create({
      name: 'Applicant One',
      email: 'app1@gls.edu.in',
      passwordHash: 'hash',
      department: 'CSE',
      role: 'student',
      status: 'pending',
    });

    const res = await request(app)
      .get('/api/admin/users/pending')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.pendingUsers).toHaveLength(1);
    expect(res.body.pendingUsers[0].name).toBe('Applicant One');
  });

  it('should transition user status from pending to approved upon admin approval', async () => {
    const applicant = await User.create({
      name: 'Applicant Two',
      email: 'app2@gls.edu.in',
      passwordHash: 'hash',
      department: 'IT',
      role: 'faculty',
      status: 'pending',
    });

    const res = await request(app)
      .patch(`/api/admin/users/${applicant._id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.user.status).toBe('approved');

    const updated = await User.findById(applicant._id);
    expect(updated.status).toBe('approved');
  });

  it('should transition user status from pending to rejected upon admin rejection', async () => {
    const applicant = await User.create({
      name: 'Applicant Three',
      email: 'app3@gls.edu.in',
      passwordHash: 'hash',
      department: 'ECE',
      role: 'alumni',
      status: 'pending',
    });

    const res = await request(app)
      .patch(`/api/admin/users/${applicant._id}/reject`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.user.status).toBe('rejected');

    const updated = await User.findById(applicant._id);
    expect(updated.status).toBe('rejected');
  });
});
