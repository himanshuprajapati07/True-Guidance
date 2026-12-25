const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { app } = require('../server');
const User = require('../models/User');
const Resource = require('../models/Resource');
const { connectTestDb, disconnectTestDb } = require('./setupMongo');

let studentToken;
let facultyToken;
let studentUser;
let facultyUser;

beforeAll(async () => {
  await connectTestDb();
});

afterAll(async () => {
  await disconnectTestDb();
});

beforeEach(async () => {
  await User.deleteMany({});
  await Resource.deleteMany({});

  studentUser = await User.create({
    name: 'Student User',
    email: 'student@gls.edu.in',
    passwordHash: 'hash',
    department: 'CSE',
    role: 'student',
    status: 'approved',
  });

  facultyUser = await User.create({
    name: 'Faculty User',
    email: 'faculty@gls.edu.in',
    passwordHash: 'hash',
    department: 'CSE',
    role: 'faculty',
    status: 'approved',
  });

  const secret = process.env.JWT_SECRET || 'true_guidance_super_secret_jwt_key_2026';
  studentToken = jwt.sign({ userId: studentUser._id, role: 'student' }, secret);
  facultyToken = jwt.sign({ userId: facultyUser._id, role: 'faculty' }, secret);
});

describe('Resource Upload & Access Control API', () => {
  it('should block Student from uploading resources with 403', async () => {
    const buffer = Buffer.from('%PDF-1.4 dummy pdf content');
    const res = await request(app)
      .post('/api/resources/upload')
      .set('Authorization', `Bearer ${studentToken}`)
      .field('title', 'Student Notes')
      .field('category', 'Computer Science')
      .attach('file', buffer, 'notes.pdf');

    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/access denied|permission denied|students/i);
  });

  it('should reject non-allowed file types (e.g. .docx or .exe) even with spoofed content type', async () => {
    const buffer = Buffer.from('executable binary code');
    const res = await request(app)
      .post('/api/resources/upload')
      .set('Authorization', `Bearer ${facultyToken}`)
      .field('title', 'Dangerous File')
      .field('category', 'Computer Science')
      .attach('file', buffer, 'setup.exe');

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/invalid resource file type|invalid file/i);
  });

  it('should allow Faculty to upload valid PDF resource', async () => {
    const buffer = Buffer.from('%PDF-1.4 valid pdf document content');
    const res = await request(app)
      .post('/api/resources/upload')
      .set('Authorization', `Bearer ${facultyToken}`)
      .field('title', 'Distributed Systems Notes')
      .field('category', 'Computer Science')
      .field('type', 'document')
      .attach('file', buffer, 'lecture1.pdf');

    expect(res.status).toBe(201);
    expect(res.body.resource).toBeDefined();
    expect(res.body.resource.title).toBe('Distributed Systems Notes');
    expect(res.body.resource.fileType).toBe('pdf');
  });

  it('should return valid download URL without breaking /raw/upload/ Cloudinary URLs', async () => {
    const resource = await Resource.create({
      title: 'Sample PDF',
      category: 'Computer Science',
      type: 'document',
      fileType: 'pdf',
      fileUrl: 'https://res.cloudinary.com/txcdgpxj/raw/upload/v1789474644/true_guidance/resources/1789474643060-Resume.pdf',
      cloudinaryPublicId: 'true_guidance/resources/1789474643060-Resume.pdf',
      cloudinaryResourceType: 'raw',
      fileName: 'Resume.pdf',
      uploadedBy: facultyUser._id,
    });

    const res = await request(app)
      .post(`/api/resources/${resource._id}/download`)
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    expect(res.body.downloadUrl).toContain(`/api/resources/${resource._id}/download-file`);
  });
});
