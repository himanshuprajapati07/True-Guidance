const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { app } = require('../server');
const User = require('../models/User');
const Feedback = require('../models/Feedback');
const Message = require('../models/Message');
const Notification = require('../models/Notification');
const { checkChatPermission, getConversationId } = require('../routes/chat');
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
  await Feedback.deleteMany({});
  await Message.deleteMany({});
  await Notification.deleteMany({});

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

describe('1. Reports Section — CSV Export API', () => {
  it('should export users report as CSV with correct headers and data', async () => {
    const res = await request(app)
      .get('/api/admin/reports/export?type=users&format=csv')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.text).toContain('ID,Name,Email,Role,Department,Status,Created At');
    expect(res.text).toContain('Alice Student');
    expect(res.text).toContain('alice@gls.edu.in');
    expect(res.text).toContain('Information Technology');
  });

  it('should export feedback report as CSV with properly escaped fields', async () => {
    await Feedback.create({
      user: studentUser._id,
      category: 'course',
      subject: 'Lab equipment "issue", urgently needed',
      rating: 4,
      message: 'Line 1\nLine 2 with, commas and "quotes"',
      status: 'submitted',
    });

    const res = await request(app)
      .get('/api/admin/reports/export?type=feedback&format=csv')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.text).toContain('ID,User Name,User Email,Category,Subject,Rating,Status,Message,Created At');
    expect(res.text).toContain('Alice Student');
    expect(res.text).toContain('course');
    // Quotes must be escaped with ""
    expect(res.text).toContain('""issue""');
  });

  it('should respect date range filtering on CSV export', async () => {
    const res = await request(app)
      .get('/api/admin/reports/export?type=summary&format=csv&startDate=2026-01-01&endDate=2026-12-31')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.text).toContain('Metric,Value');
    expect(res.text).toContain('"Total Registered Members"');
    expect(res.text).toContain('"Date Range Start","2026-01-01"');
  });

  it('should support token in query parameter for direct download', async () => {
    const res = await request(app)
      .get(`/api/admin/reports/export?type=users&format=csv&token=${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.text).toContain('ID,Name,Email,Role,Department,Status,Created At');
  });
});

describe('2. Feedback Section — Mark as Reviewed API', () => {
  it('should update feedback status to reviewed via PUT /api/feedback/admin/:id/status', async () => {
    const fb = await Feedback.create({
      user: studentUser._id,
      category: 'infrastructure',
      subject: 'Library WiFi',
      rating: 3,
      message: 'WiFi is dropping in third floor study hall.',
      status: 'submitted',
    });

    const res = await request(app)
      .put(`/api/feedback/admin/${fb._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'reviewed' });

    expect(res.status).toBe(200);
    expect(res.body.feedback.status).toBe('reviewed');

    // Verify DB persistence
    const updated = await Feedback.findById(fb._id);
    expect(updated.status).toBe('reviewed');

    // Verify notification was generated for the student
    const notif = await Notification.findOne({ user: studentUser._id, type: 'feedback_reviewed' });
    expect(notif).toBeTruthy();
    expect(notif.message).toContain('Library WiFi');
  });

  it('should support PATCH /api/feedback/admin/:id/status as well', async () => {
    const fb = await Feedback.create({
      user: studentUser._id,
      category: 'faculty',
      subject: 'Office hours',
      rating: 5,
      message: 'Great help during tutoring session.',
      status: 'submitted',
    });

    const res = await request(app)
      .patch(`/api/feedback/admin/${fb._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'in_progress' });

    expect(res.status).toBe(200);
    expect(res.body.feedback.status).toBe('in_progress');

    const updated = await Feedback.findById(fb._id);
    expect(updated.status).toBe('in_progress');
  });

  it('should handle status update safely even if feedback user no longer exists', async () => {
    const fakeUserId = new mongoose.Types.ObjectId();
    const fb = await Feedback.create({
      user: fakeUserId,
      category: 'other',
      subject: 'General query',
      rating: 4,
      message: 'Anonymous or deleted user feedback.',
      status: 'submitted',
    });

    const res = await request(app)
      .put(`/api/feedback/admin/${fb._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'reviewed' });

    expect(res.status).toBe(200);
    expect(res.body.feedback.status).toBe('reviewed');
  });
});

describe('3. Chat Functionality — Admin & User Messaging API', () => {
  it('should grant chat permission when either party is an admin', async () => {
    const adminToStudent = await checkChatPermission(adminUser._id, studentUser._id);
    const studentToAdmin = await checkChatPermission(studentUser._id, adminUser._id);

    expect(adminToStudent).toBe(true);
    expect(studentToAdmin).toBe(true);
  });

  it('should allow admin to send message to user and persist in database', async () => {
    const res = await request(app)
      .post(`/api/chat/messages/${studentUser._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ text: 'Hello Alice, please submit your semester registration form.' });

    expect(res.status).toBe(201);
    expect(res.body.message).toBeTruthy();
    expect(res.body.message.text).toBe('Hello Alice, please submit your semester registration form.');

    // Verify persistence in DB
    const convId = getConversationId(adminUser._id, studentUser._id);
    const persisted = await Message.findOne({ conversationId: convId });
    expect(persisted).toBeTruthy();
    expect(persisted.text).toBe('Hello Alice, please submit your semester registration form.');
  });

  it('should allow user to reply to admin and load message history', async () => {
    // Admin sends message
    await request(app)
      .post(`/api/chat/messages/${studentUser._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ text: 'Admin notice' });

    // Student replies
    const replyRes = await request(app)
      .post(`/api/chat/messages/${adminUser._id}`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ text: 'Thank you, I have received the notice.' });

    expect(replyRes.status).toBe(201);
    expect(replyRes.body.message.text).toBe('Thank you, I have received the notice.');

    // Fetch conversation thread as admin
    const threadRes = await request(app)
      .get(`/api/chat/messages/${studentUser._id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(threadRes.status).toBe(200);
    expect(threadRes.body.messages.length).toBe(2);
    expect(threadRes.body.messages[0].text).toBe('Admin notice');
    expect(threadRes.body.messages[1].text).toBe('Thank you, I have received the notice.');
  });

  it('should list user in admin conversations list', async () => {
    const res = await request(app)
      .get('/api/chat/conversations')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.conversations).toBeInstanceOf(Array);
    const foundAlice = res.body.conversations.find((c) => c.user._id.toString() === studentUser._id.toString());
    expect(foundAlice).toBeTruthy();
    expect(foundAlice.user.name).toBe('Alice Student');
  });
});
