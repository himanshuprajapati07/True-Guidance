const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { app } = require('../server');
const User = require('../models/User');
const Connection = require('../models/Connection');
const MentorshipRequest = require('../models/MentorshipRequest');
const Notification = require('../models/Notification');
const { runGraduationSweep } = require('../services/graduationService');
const { connectTestDb, disconnectTestDb } = require('./setupMongo');

const signToken = (user) =>
  jwt.sign(
    { userId: user._id, role: user.role },
    process.env.JWT_SECRET || 'true_guidance_super_secret_jwt_key_2026'
  );

beforeAll(async () => {
  await connectTestDb();
});

afterAll(async () => {
  await disconnectTestDb();
});

beforeEach(async () => {
  await User.deleteMany({});
  await Connection.deleteMany({});
  await MentorshipRequest.deleteMany({});
  await Notification.deleteMany({});
});

describe('Phase 1-4: Approved Status Visibility, Graduation Sweep, Registration Validation & Duplicates', () => {
  it('shows approved users in /api/users, /api/mentorship/mentors and /api/chat/conversations without leaking collegeIdCardUrl', async () => {
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash('secret123', salt);

    const student = await User.create({
      name: 'Student One',
      email: 's1@gls.edu.in',
      passwordHash,
      department: 'Computer Science',
      role: 'student',
      status: 'approved',
      collegeIdCardUrl: 'https://example.com/s1.jpg',
    });

    const faculty = await User.create({
      name: 'Faculty Mentor',
      email: 'f1@gls.edu.in',
      passwordHash,
      department: 'Computer Science',
      role: 'faculty',
      status: 'approved',
      collegeIdCardUrl: 'https://example.com/f1.jpg',
    });

    const alumni = await User.create({
      name: 'Alumni Mentor',
      email: 'a1@gls.edu.in',
      passwordHash,
      department: 'Information Technology',
      role: 'alumni',
      status: 'approved',
      collegeIdCardUrl: 'https://example.com/a1.jpg',
    });

    await Connection.create({
      requester: student._id,
      recipient: alumni._id,
      status: 'accepted',
    });

    const studentToken = signToken(student);

    const usersRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(usersRes.status).toBe(200);
    expect(usersRes.body.users.map((u) => u.email)).toEqual(
      expect.arrayContaining(['f1@gls.edu.in', 'a1@gls.edu.in'])
    );
    expect(JSON.stringify(usersRes.body)).not.toContain('collegeIdCardUrl');

    const mentorsRes = await request(app)
      .get('/api/mentorship/mentors')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(mentorsRes.status).toBe(200);
    expect(mentorsRes.body.mentors.map((m) => m.email)).toEqual(
      expect.arrayContaining(['f1@gls.edu.in', 'a1@gls.edu.in'])
    );
    expect(JSON.stringify(mentorsRes.body)).not.toContain('collegeIdCardUrl');

    const convRes = await request(app)
      .get('/api/chat/conversations')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(convRes.status).toBe(200);
    expect(convRes.body.conversations.map((c) => c.user.email)).toContain('a1@gls.edu.in');
  });

  it('enforces graduation sweep month boundaries, dryRun, idempotency, faculty/admin safety, roleHistory and notification', async () => {
    const refDate = new Date(2026, 5, 15); // June 2026 (month = 6)
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash('secret123', salt);

    const currentMonthStudent = await User.create({
      name: 'June Grad',
      email: 'june@gls.edu.in',
      passwordHash,
      department: 'Computer Science',
      role: 'student',
      status: 'approved',
      course: 'BCA',
      graduationYear: 2026,
      graduationMonth: 6,
    });

    const prevMonthStudent = await User.create({
      name: 'May Grad',
      email: 'may@gls.edu.in',
      passwordHash,
      department: 'Computer Science',
      role: 'student',
      status: 'approved',
      course: 'MCA',
      graduationYear: 2026,
      graduationMonth: 5,
    });

    const faculty = await User.create({
      name: 'Faculty Safe',
      email: 'faculty@gls.edu.in',
      passwordHash,
      department: 'Computer Science',
      role: 'faculty',
      status: 'approved',
      graduationYear: 2020,
      graduationMonth: 1,
    });

    const admin = await User.create({
      name: 'Admin Safe',
      email: 'admin@gls.edu.in',
      passwordHash,
      department: 'Administration',
      role: 'admin',
      status: 'approved',
      graduationYear: 2015,
      graduationMonth: 1,
    });

    // Dry-run changes nothing
    const dryRes = await runGraduationSweep({ dryRun: true, now: refDate });
    expect(dryRes.converted).toBe(1);
    expect(dryRes.ids).toEqual([prevMonthStudent._id.toString()]);
    expect((await User.findById(prevMonthStudent._id)).role).toBe('student');
    expect(await Notification.countDocuments({ type: 'role_change' })).toBe(0);

    // Real sweep converts May student only
    const sweep1 = await runGraduationSweep({ dryRun: false, now: refDate });
    expect(sweep1.converted).toBe(1);
    expect(sweep1.ids).toEqual([prevMonthStudent._id.toString()]);

    const convertedStudent = await User.findById(prevMonthStudent._id);
    expect(convertedStudent.role).toBe('alumni');
    expect(convertedStudent.alumniSince).toBeTruthy();
    expect(convertedStudent.roleHistory).toHaveLength(1);
    expect(convertedStudent.roleHistory[0].from).toBe('student');
    expect(convertedStudent.roleHistory[0].to).toBe('alumni');
    expect(convertedStudent.roleHistory[0].reason).toBe('auto_graduation');

    // Current month student, faculty, admin remain untouched
    expect((await User.findById(currentMonthStudent._id)).role).toBe('student');
    expect((await User.findById(faculty._id)).role).toBe('faculty');
    expect((await User.findById(admin._id)).role).toBe('admin');

    // Notification written
    const notifs = await Notification.find({ user: prevMonthStudent._id, type: 'role_change' });
    expect(notifs).toHaveLength(1);
    expect(notifs[0].message).toContain('Congratulations on graduating');

    // Second run converts 0
    const sweep2 = await runGraduationSweep({ dryRun: false, now: refDate });
    expect(sweep2.converted).toBe(0);
    expect(sweep2.ids).toEqual([]);

    // Admin endpoint test & revert role
    const adminToken = signToken(admin);
    const apiDry = await request(app)
      .post('/api/admin/graduation/run')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ dryRun: true });
    expect(apiDry.status).toBe(200);
    expect(apiDry.body.dryRun).toBe(true);

    const revertRes = await request(app)
      .put(`/api/admin/users/${prevMonthStudent._id}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'student' });
    expect(revertRes.status).toBe(200);
    const reverted = await User.findById(prevMonthStudent._id);
    expect(reverted.role).toBe('student');
    expect(reverted.roleHistory).toHaveLength(2);
    expect(reverted.roleHistory[1].reason).toBe('admin');
  });

  it('validates registration fields per role (student, alumni, faculty)', async () => {
    const buffer = Buffer.from('fake image content');
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const pastYear = currentYear - 1;

    // Student with past graduation date -> 400 exact message
    const pastStudent = await request(app)
      .post('/api/auth/register')
      .field('name', 'Past Student')
      .field('email', 'past@gls.edu.in')
      .field('password', 'password123')
      .field('department', 'Computer Science')
      .field('role', 'student')
      .field('course', 'BCA')
      .field('graduationMonth', String(currentMonth))
      .field('graduationYear', String(pastYear))
      .attach('collegeIdCard', buffer, 'id.jpg');
    expect(pastStudent.status).toBe(400);
    expect(pastStudent.body.message).toBe('If you have already graduated, register as Alumni');

    // Student > 6 years ahead -> 400
    const tooFarStudent = await request(app)
      .post('/api/auth/register')
      .field('name', 'Far Student')
      .field('email', 'far@gls.edu.in')
      .field('password', 'password123')
      .field('department', 'Computer Science')
      .field('role', 'student')
      .field('course', 'BCA')
      .field('graduationMonth', String(currentMonth))
      .field('graduationYear', String(currentYear + 7))
      .attach('collegeIdCard', buffer, 'id.jpg');
    expect(tooFarStudent.status).toBe(400);

    // Invalid department -> 400
    const badDept = await request(app)
      .post('/api/auth/register')
      .field('name', 'Bad Dept')
      .field('email', 'baddept@gls.edu.in')
      .field('password', 'password123')
      .field('department', 'Random Fake Dept')
      .field('role', 'faculty')
      .attach('collegeIdCard', buffer, 'id.jpg');
    expect(badDept.status).toBe(400);

    // Alumni without graduationYear -> 400
    const badAlumni = await request(app)
      .post('/api/auth/register')
      .field('name', 'Bad Alumni')
      .field('email', 'badalumni@gls.edu.in')
      .field('password', 'password123')
      .field('department', 'Information Technology')
      .field('role', 'alumni')
      .attach('collegeIdCard', buffer, 'id.jpg');
    expect(badAlumni.status).toBe(400);

    // Valid Alumni registration -> 201
    const okAlumni = await request(app)
      .post('/api/auth/register')
      .field('name', 'Good Alumni')
      .field('email', 'goodalumni@gls.edu.in')
      .field('password', 'password123')
      .field('department', 'Information Technology')
      .field('role', 'alumni')
      .field('graduationYear', String(currentYear - 2))
      .field('designation', 'Engineer')
      .field('company', 'Infosys')
      .attach('collegeIdCard', buffer, 'id.jpg');
    expect(okAlumni.status).toBe(201);

    // Valid Faculty registration -> 201
    const okFaculty = await request(app)
      .post('/api/auth/register')
      .field('name', 'Good Faculty')
      .field('email', 'goodfaculty@gls.edu.in')
      .field('password', 'password123')
      .field('department', 'Computer Science')
      .field('role', 'faculty')
      .field('designation', 'Professor')
      .attach('collegeIdCard', buffer, 'id.jpg');
    expect(okFaculty.status).toBe(201);
  });

  it('blocks duplicate connections (including reverse pair) and duplicate mentorship requests', async () => {
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash('secret123', salt);

    const userA = await User.create({
      name: 'User A',
      email: 'a@gls.edu.in',
      passwordHash,
      department: 'Computer Science',
      role: 'student',
      status: 'approved',
    });

    const userB = await User.create({
      name: 'User B',
      email: 'b@gls.edu.in',
      passwordHash,
      department: 'Computer Science',
      role: 'alumni',
      status: 'approved',
    });

    const tokenA = signToken(userA);
    const tokenB = signToken(userB);

    // Connection A -> B succeeds
    const c1 = await request(app)
      .post(`/api/connections/request/${userB._id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(c1.status).toBe(201);

    // Duplicate A -> B blocked
    const c2 = await request(app)
      .post(`/api/connections/request/${userB._id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(c2.status).toBe(400);

    // Reverse B -> A blocked
    const c3 = await request(app)
      .post(`/api/connections/request/${userA._id}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(c3.status).toBe(400);

    // Mentorship A -> B succeeds
    const m1 = await request(app)
      .post(`/api/mentorship/request/${userB._id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ message: 'Please mentor me' });
    expect(m1.status).toBe(201);

    // Duplicate Mentorship A -> B blocked
    const m2 = await request(app)
      .post(`/api/mentorship/request/${userB._id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ message: 'Again' });
    expect(m2.status).toBe(400);
  });
});
