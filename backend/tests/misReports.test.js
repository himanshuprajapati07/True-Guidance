const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { app } = require('../server');
const User = require('../models/User');
const Resource = require('../models/Resource');
const Project = require('../models/Project');
const MentorshipRequest = require('../models/MentorshipRequest');
const Connection = require('../models/Connection');
const Feedback = require('../models/Feedback');
const { connectTestDb, disconnectTestDb } = require('./setupMongo');

let adminToken;
let adminUser;
let studentToken;
let studentUser;

beforeAll(async () => {
  await connectTestDb();
});

afterAll(async () => {
  await disconnectTestDb();
});

beforeEach(async () => {
  await User.deleteMany({});
  await Resource.deleteMany({});
  await Project.deleteMany({});
  await MentorshipRequest.deleteMany({});
  await Connection.deleteMany({});
  await Feedback.deleteMany({});

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash('secret123', salt);

  adminUser = await User.create({
    name: 'Master Admin',
    email: 'admin@gls.edu.in',
    passwordHash,
    department: 'Administration',
    role: 'admin',
    status: 'approved',
  });

  studentUser = await User.create({
    name: 'Alice Student',
    email: 'alice@gls.edu.in',
    passwordHash,
    department: 'Information Technology',
    role: 'student',
    status: 'approved',
    collegeIdCardUrl: 'https://example.com/id.jpg',
  });

  adminToken = jwt.sign(
    { userId: adminUser._id, role: 'admin' },
    process.env.JWT_SECRET || 'true_guidance_super_secret_jwt_key_2026'
  );

  studentToken = jwt.sign(
    { userId: studentUser._id, role: 'student' },
    process.env.JWT_SECRET || 'true_guidance_super_secret_jwt_key_2026'
  );
});

describe('MIS Reports API (/api/admin/reports/:type)', () => {
  it('should block non-admin users with 403 Forbidden', async () => {
    const res = await request(app)
      .get('/api/admin/reports/summary')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/admin access required|access denied/i);
  });

  const reportTypes = ['summary', 'users', 'resources', 'projects', 'mentorship', 'connections', 'feedback'];

  for (const type of reportTypes) {
    it(`should return valid MIS JSON shape for type "${type}" when requested by admin`, async () => {
      const res = await request(app)
        .get(`/api/admin/reports/${type}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(typeof res.body.title).toBe('string');
      expect(typeof res.body.generatedAt).toBe('string');
      expect(res.body.range).toBeDefined();
      expect(Array.isArray(res.body.kpis)).toBe(true);
      expect(res.body.kpis.length).toBeGreaterThan(0);

      // Verify KPI structure
      res.body.kpis.forEach((kpi) => {
        expect(typeof kpi.label).toBe('string');
        expect(kpi.value).toBeDefined();
      });

      // Verify Charts structure
      expect(Array.isArray(res.body.charts)).toBe(true);
      res.body.charts.forEach((chart) => {
        expect(typeof chart.id).toBe('string');
        expect(typeof chart.title).toBe('string');
        expect(['pie', 'bar', 'line']).toContain(chart.type);
        expect(Array.isArray(chart.labels)).toBe(true);
        expect(Array.isArray(chart.datasets)).toBe(true);
        expect(chart.datasets.length).toBeGreaterThan(0);
      });

      // Verify Table Columns and Rows
      expect(Array.isArray(res.body.columns)).toBe(true);
      expect(res.body.columns.length).toBeGreaterThan(0);
      expect(Array.isArray(res.body.rows)).toBe(true);

      // Verify privacy: never return passwordHash or id-card URLs
      const jsonString = JSON.stringify(res.body);
      expect(jsonString).not.toContain('passwordHash');
      expect(jsonString).not.toContain('collegeIdCardUrl');
      expect(jsonString).not.toContain('https://example.com/id.jpg');
    });
  }

  it('should return real activityTrend in /overview', async () => {
    const res = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.activityTrend)).toBe(true);
    expect(res.body.activityTrend.length).toBe(6);
    res.body.activityTrend.forEach((m) => {
      expect(typeof m.month).toBe('string');
      expect(typeof m.users).toBe('number');
      expect(typeof m.projects).toBe('number');
      expect(typeof m.resources).toBe('number');
    });
  });
});
