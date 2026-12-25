const request = require('supertest');
const { connectTestDb, disconnectTestDb } = require('./setupMongo');

describe('demo isolation', () => {
  let app, User;
  const login = (role, token) => request(app).post('/api/auth/demo-login').set('Authorization', token ? `Bearer ${token}` : '').send({ role });
  const get = (url, t) => request(app).get(url).set('Authorization', `Bearer ${t}`);
  beforeAll(async () => {
    await connectTestDb();
    const uri = require('mongoose').connection;
    process.env.DEMO_MONGODB_URI = `mongodb://${uri.host}:${uri.port}/demo`;
    process.env.DEMO_ENABLED = 'true';
    ({ app } = require('../server'));
    User = require('../models/User');
  }, 60000);
  afterAll(async () => { await require('../demo/context').demoConn().close(); await disconnectTestDb(); });

  it('logs in every role, isolates sessions, and resets', async () => {
    let admin;
    for (const role of ['student', 'faculty', 'alumni', 'admin']) {
      const res = await login(role, admin);
      expect(res.status).toBe(200);
      expect(res.body.user.role).toBe(role);
      admin = res.body.token;
    }
    const other = (await login('admin')).body.token;
    expect((await get('/api/admin/users', admin)).status).toBe(200);
    expect(await User.countDocuments({ email: /@demo\.invalid$/ })).toBe(0); // real database untouched
    const sid = (t) => JSON.parse(Buffer.from(t.split('.')[1], 'base64')).sid;
    expect(sid(other)).not.toBe(sid(admin));
    const { dbFor } = require('../demo/context');
    await dbFor(sid(admin)).models.User.deleteMany({ role: 'student' });
    expect(await dbFor(sid(other)).models.User.countDocuments({ role: 'student' })).toBeGreaterThan(100);
    const reset = await request(app).post('/api/auth/demo-reset').set('Authorization', `Bearer ${admin}`).send({ role: 'admin' });
    expect(reset.status).toBe(200);
    expect((await get('/api/auth/me', reset.body.token)).status).toBe(200);
  }, 90000);
  it('rejects unknown roles', async () => { expect((await login('superadmin')).status).toBe(400); });
});
