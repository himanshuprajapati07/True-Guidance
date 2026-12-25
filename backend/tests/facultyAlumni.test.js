const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { app } = require('../server');
const User = require('../models/User');
const AlumniEditLog = require('../models/AlumniEditLog');
const Notification = require('../models/Notification');
const { connectTestDb, disconnectTestDb } = require('./setupMongo');

let studentToken;
let facultyToken;
let alumniToken;
let adminToken;
let facultyUser;
let approvedAlumni;
let activeAlumni;
let pendingAlumni;
let rejectedAlumni;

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
  await AlumniEditLog.deleteMany({});
  await Notification.deleteMany({});

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash('secret123', salt);

  const studentUser = await User.create({
    name: 'Sam Student',
    email: 'sam@gls.edu.in',
    passwordHash,
    department: 'Computer Science',
    role: 'student',
    status: 'approved',
    collegeIdCardUrl: 'https://example.com/student-id.jpg',
  });

  facultyUser = await User.create({
    name: 'Dr. Mehta',
    email: 'mehta@gls.edu.in',
    passwordHash,
    department: 'Computer Science',
    role: 'faculty',
    status: 'approved',
    collegeIdCardUrl: 'https://example.com/faculty-id.jpg',
  });

  const adminUser = await User.create({
    name: 'Super Admin',
    email: 'admin@gls.edu.in',
    passwordHash,
    department: 'Administration',
    role: 'admin',
    status: 'approved',
  });

  approvedAlumni = await User.create({
    name: 'Aarav Patel',
    email: 'aarav@alumni.gls.edu.in',
    passwordHash,
    department: 'Computer Science',
    role: 'alumni',
    status: 'approved',
    designation: 'Software Engineer',
    company: 'Google',
    graduationYear: 2021,
    yearsOfExperience: 4,
    location: 'Bengaluru',
    availability: 'Available',
    expertise: ['React', 'Node.js'],
    collegeIdCardUrl: 'https://example.com/aarav-id.jpg',
  });

  activeAlumni = await User.create({
    name: 'Diya Shah',
    email: 'diya@alumni.gls.edu.in',
    passwordHash,
    department: 'Information Technology',
    role: 'alumni',
    status: 'approved',
    designation: 'Data Analyst',
    company: 'TCS',
    graduationYear: 2019,
    yearsOfExperience: 6,
    location: 'Ahmedabad',
    availability: 'Busy',
    expertise: ['Python', 'SQL'],
    collegeIdCardUrl: 'https://example.com/diya-id.jpg',
  });

  pendingAlumni = await User.create({
    name: 'Pending Alumni',
    email: 'pending@alumni.gls.edu.in',
    passwordHash,
    department: 'Computer Science',
    role: 'alumni',
    status: 'pending',
    collegeIdCardUrl: 'https://example.com/pending-id.jpg',
  });

  rejectedAlumni = await User.create({
    name: 'Rejected Alumni',
    email: 'rejected@alumni.gls.edu.in',
    passwordHash,
    department: 'Computer Science',
    role: 'alumni',
    status: 'rejected',
    collegeIdCardUrl: 'https://example.com/rejected-id.jpg',
  });

  studentToken = signToken(studentUser);
  facultyToken = signToken(facultyUser);
  alumniToken = signToken(approvedAlumni);
  adminToken = signToken(adminUser);
});

describe('Faculty Alumni Directory API (/api/faculty/alumni)', () => {
  it('blocks student and alumni with 403 and allows faculty with 200', async () => {
    const studentRes = await request(app)
      .get('/api/faculty/alumni')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentRes.status).toBe(403);

    const alumniRes = await request(app)
      .get('/api/faculty/alumni')
      .set('Authorization', `Bearer ${alumniToken}`);
    expect(alumniRes.status).toBe(403);

    const facultyRes = await request(app)
      .get('/api/faculty/alumni')
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(facultyRes.status).toBe(200);
    expect(facultyRes.body.alumni).toHaveLength(2);
  });

  it('excludes pending and rejected alumni and never exposes passwordHash or collegeIdCardUrl', async () => {
    const listRes = await request(app)
      .get('/api/faculty/alumni')
      .set('Authorization', `Bearer ${facultyToken}`);

    expect(listRes.status).toBe(200);
    const ids = listRes.body.alumni.map((a) => a._id.toString());
    expect(ids).toContain(approvedAlumni._id.toString());
    expect(ids).toContain(activeAlumni._id.toString());
    expect(ids).not.toContain(pendingAlumni._id.toString());
    expect(ids).not.toContain(rejectedAlumni._id.toString());

    const rawList = JSON.stringify(listRes.body);
    expect(rawList).not.toContain('passwordHash');
    expect(rawList).not.toContain('collegeIdCardUrl');

    const pendingDetail = await request(app)
      .get(`/api/faculty/alumni/${pendingAlumni._id}`)
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(pendingDetail.status).toBe(404);

    const detailRes = await request(app)
      .get(`/api/faculty/alumni/${approvedAlumni._id}`)
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(detailRes.status).toBe(200);
    expect(JSON.stringify(detailRes.body)).not.toContain('passwordHash');
    expect(JSON.stringify(detailRes.body)).not.toContain('collegeIdCardUrl');

    // Existing /api/users routes omit collegeIdCardUrl for non-admin/non-self, keep for admin/self
    const usersListRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(usersListRes.status).toBe(200);
    expect(JSON.stringify(usersListRes.body)).not.toContain('collegeIdCardUrl');

    const otherUserRes = await request(app)
      .get(`/api/users/${approvedAlumni._id}`)
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(otherUserRes.status).toBe(200);
    expect(otherUserRes.body.user.collegeIdCardUrl).toBeUndefined();

    const selfUserRes = await request(app)
      .get(`/api/users/${approvedAlumni._id}`)
      .set('Authorization', `Bearer ${alumniToken}`);
    expect(selfUserRes.status).toBe(200);
    expect(selfUserRes.body.user.collegeIdCardUrl).toBe('https://example.com/aarav-id.jpg');

    const adminUserRes = await request(app)
      .get(`/api/users/${approvedAlumni._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminUserRes.status).toBe(200);
    expect(adminUserRes.body.user.collegeIdCardUrl).toBe('https://example.com/aarav-id.jpg');
  });

  it('supports filters (search, department, company, designation, graduationYear, expertise, availability) and /filters', async () => {
    const filtersRes = await request(app)
      .get('/api/faculty/alumni/filters')
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(filtersRes.status).toBe(200);
    expect(filtersRes.body.departments).toEqual(['Computer Science', 'Information Technology']);
    expect(filtersRes.body.companies).toEqual(['Google', 'TCS']);
    expect(filtersRes.body.graduationYears).toEqual([2021, 2019]);

    const searchRes = await request(app)
      .get('/api/faculty/alumni?search=Google')
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(searchRes.body.alumni).toHaveLength(1);
    expect(searchRes.body.alumni[0].name).toBe('Aarav Patel');

    const deptRes = await request(app)
      .get('/api/faculty/alumni?department=Information%20Technology')
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(deptRes.body.alumni).toHaveLength(1);
    expect(deptRes.body.alumni[0].name).toBe('Diya Shah');

    const companyRes = await request(app)
      .get('/api/faculty/alumni?company=TCS')
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(companyRes.body.alumni).toHaveLength(1);
    expect(companyRes.body.alumni[0].name).toBe('Diya Shah');

    const desigRes = await request(app)
      .get('/api/faculty/alumni?designation=Software')
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(desigRes.body.alumni).toHaveLength(1);
    expect(desigRes.body.alumni[0].name).toBe('Aarav Patel');

    const yearRes = await request(app)
      .get('/api/faculty/alumni?graduationYear=2019')
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(yearRes.body.alumni).toHaveLength(1);
    expect(yearRes.body.alumni[0].name).toBe('Diya Shah');

    const expRes = await request(app)
      .get('/api/faculty/alumni?expertise=React')
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(expRes.body.alumni).toHaveLength(1);
    expect(expRes.body.alumni[0].name).toBe('Aarav Patel');

    const availRes = await request(app)
      .get('/api/faculty/alumni?availability=Busy')
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(availRes.body.alumni).toHaveLength(1);
    expect(availRes.body.alumni[0].name).toBe('Diya Shah');
  });

  it('ignores disallowed fields (email, role, status), rejects invalid graduationYear, and logs/notifies only on real changes', async () => {
    const invalidYearRes = await request(app)
      .put(`/api/faculty/alumni/${approvedAlumni._id}`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({ graduationYear: 1980 });
    expect(invalidYearRes.status).toBe(400);

    // No-op update: same values -> 200 without log or notification
    const noopRes = await request(app)
      .put(`/api/faculty/alumni/${approvedAlumni._id}`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        designation: 'Software Engineer',
        company: 'Google',
        graduationYear: 2021,
        yearsOfExperience: 4,
        location: 'Bengaluru',
      });
    expect(noopRes.status).toBe(200);
    expect(await AlumniEditLog.countDocuments({ alumni: approvedAlumni._id })).toBe(0);
    expect(await Notification.countDocuments({ user: approvedAlumni._id })).toBe(0);

    // Real update with extra disallowed keys (email, role, status)
    const updateRes = await request(app)
      .put(`/api/faculty/alumni/${approvedAlumni._id}`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        designation: 'Staff Engineer',
        company: 'Microsoft',
        email: 'hacked@evil.com',
        role: 'admin',
        status: 'rejected',
      });

    expect(updateRes.status).toBe(200);
    expect(JSON.stringify(updateRes.body)).not.toContain('passwordHash');
    expect(JSON.stringify(updateRes.body)).not.toContain('collegeIdCardUrl');

    const reloaded = await User.findById(approvedAlumni._id);
    expect(reloaded.designation).toBe('Staff Engineer');
    expect(reloaded.company).toBe('Microsoft');
    expect(reloaded.email).toBe('aarav@alumni.gls.edu.in');
    expect(reloaded.role).toBe('alumni');
    expect(reloaded.status).toBe('approved');

    const logs = await AlumniEditLog.find({ alumni: approvedAlumni._id }).lean();
    expect(logs).toHaveLength(1);
    expect(logs[0].editedBy.toString()).toBe(facultyUser._id.toString());
    expect(logs[0].changes).toEqual([
      { field: 'designation', from: 'Software Engineer', to: 'Staff Engineer' },
      { field: 'company', from: 'Google', to: 'Microsoft' },
    ]);

    const notifs = await Notification.find({ user: approvedAlumni._id });
    expect(notifs).toHaveLength(1);
    expect(notifs[0].message).toContain('Dr. Mehta updated your');
  });
});
