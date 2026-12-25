const request = require('supertest');
const mongoose = require('mongoose');
const { app } = require('../server');
const User = require('../models/User');
const { connectTestDb, disconnectTestDb } = require('./setupMongo');

beforeAll(async () => {
  await connectTestDb();
});

afterAll(async () => {
  await disconnectTestDb();
});

beforeEach(async () => {
  await User.deleteMany({});
});

describe('Authentication & ID Card Gating API', () => {
  it('should reject registration if ID card file is missing for Student', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .field('name', 'Test Student')
      .field('email', 'student@gls.edu.in')
      .field('password', 'password123')
      .field('department', 'Computer Science')
      .field('role', 'student');

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/College ID Card/i);
  });

  it('should allow Student registration with ID card and set status to pending', async () => {
    const buffer = Buffer.from('fake image content');
    const nextYear = new Date().getFullYear() + 1;
    const res = await request(app)
      .post('/api/auth/register')
      .field('name', 'Test Student')
      .field('email', 'student@gls.edu.in')
      .field('password', 'password123')
      .field('department', 'Computer Science')
      .field('role', 'student')
      .field('course', 'BCA')
      .field('graduationMonth', '5')
      .field('graduationYear', String(nextYear))
      .attach('collegeIdCard', buffer, 'id_card.jpg');

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');
    expect(res.body.user.collegeIdCardUrl).toBeDefined();

    const createdUser = await User.findOne({ email: 'student@gls.edu.in' });
    expect(createdUser).not.toBeNull();
    expect(createdUser.status).toBe('pending');
    expect(createdUser.course).toBe('BCA');
    expect(createdUser.graduationYear).toBe(nextYear);
  });

  it('should block login for pending and rejected users with 403', async () => {
    const salt = await require('bcryptjs').genSalt(10);
    const passwordHash = await require('bcryptjs').hash('password123', salt);

    await User.create({
      name: 'Pending User',
      email: 'pending@gls.edu.in',
      passwordHash,
      department: 'IT',
      role: 'student',
      status: 'pending',
    });

    const pendingRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'pending@gls.edu.in', password: 'password123' });

    expect(pendingRes.status).toBe(403);
    expect(pendingRes.body.errorCode).toBe('PENDING');

    await User.create({
      name: 'Rejected User',
      email: 'rejected@gls.edu.in',
      passwordHash,
      department: 'IT',
      role: 'student',
      status: 'rejected',
    });

    const rejectedRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'rejected@gls.edu.in', password: 'password123' });

    expect(rejectedRes.status).toBe(403);
    expect(rejectedRes.body.errorCode).toBe('REJECTED');
  });

  it('should allow login and return JWT for approved users', async () => {
    const salt = await require('bcryptjs').genSalt(10);
    const passwordHash = await require('bcryptjs').hash('password123', salt);

    await User.create({
      name: 'Approved User',
      email: 'approved@gls.edu.in',
      passwordHash,
      department: 'IT',
      role: 'student',
      status: 'approved',
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'approved@gls.edu.in', password: 'password123' });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe('approved@gls.edu.in');
  });

  it('should allow master admin to log in with admin2005@gmail.com / ADMIN2005', async () => {
    const { seedInitialData } = require('../seed/seedData');
    await seedInitialData();

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin2005@gmail.com', password: 'ADMIN2005' });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe('admin2005@gmail.com');
    expect(res.body.user.role).toBe('admin');
  });
});
