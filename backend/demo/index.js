const crypto = require('crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { als, dbFor, demoConn } = require('./context');
const { seed } = require('./fixtures');
const { getJwtSecret } = require('../config/jwt');

const ROLES = ['student', 'faculty', 'alumni', 'admin'];
const enabled = () => process.env.DEMO_ENABLED === 'true';
const ttl = () => (Number(process.env.DEMO_SESSION_TTL_MINUTES) || 60) * 60000;
const sessions = async () => (await demoConn().asPromise()).getClient().db('tgd_registry').collection('sessions');

async function sweep() {
  for (const s of await (await sessions()).find({ expiresAt: { $lt: new Date() } }).toArray()) {
    await dbFor(s._id).dropDatabase();
    await (await sessions()).deleteOne({ _id: s._id });
  }
}
const readToken = (token) => {
  try { const d = jwt.verify(token, getJwtSecret()); return d.demo ? d : null; } catch { return null; }
};
const live = async (d) => enabled() && !!d && !!(await (await sessions()).findOne({ _id: d.sid, expiresAt: { $gt: new Date() } }));
const bearer = (req) => req.headers.authorization?.split(' ')[1] || req.query.token;

// Must run after the body parsers and before the API routes.
async function demoContext(req, res, next) {
  const d = readToken(bearer(req));
  if (!d || /^\/api\/auth\/(login|register|demo)/.test(req.path)) return next();
  try {
    if (!(await live(d))) return res.status(401).json({ message: 'Your demo session has expired. Start a new one.' });
  } catch { return res.status(503).json({ message: 'Demo is temporarily unavailable.' }); }
  if (req.is('multipart/*')) return res.status(403).json({ message: 'File uploads are disabled in Demo Mode.' });
  als.run(d.sid, next);
}

async function start(sid, role) {
  const user = await dbFor(sid).models.User.findOne({ email: `${role}0@demo.invalid` });
  const s = await (await sessions()).findOne({ _id: sid });
  const seconds = Math.max(1, Math.floor((s.expiresAt - Date.now()) / 1000));
  const token = jwt.sign({ userId: user._id, demo: true, sid }, getJwtSecret(), { expiresIn: seconds });
  return { token, user: { ...user.toJSON(), isDemo: true } };
}

const router = express.Router();
const guard = [
  rateLimit({ windowMs: 15 * 60000, max: Number(process.env.DEMO_RATE_LIMIT) || 30, message: { message: 'Too many demo requests. Try again later.' } }),
  (req, res, next) => (enabled() ? next() : res.status(404).json({ message: 'Demo is not available.' })),
];
const safe = (fn) => (req, res) => fn(req, res).catch((e) => { console.error('Demo error:', e); res.status(500).json({ message: 'Could not prepare the demo. Please try again.' }); });

router.post('/demo-login', guard, safe(async (req, res) => {
  const { role } = req.body || {};
  if (!ROLES.includes(role)) return res.status(400).json({ message: 'Invalid demo role.' });
  const d = readToken(bearer(req));
  let sid = (await live(d)) ? d.sid : null; // switching role keeps the same data
  if (!sid) {
    await sweep();
    if ((await (await sessions()).countDocuments()) >= (Number(process.env.DEMO_MAX_SESSIONS) || 20))
      return res.status(503).json({ message: 'All demo slots are busy. Please try again shortly.' });
    sid = crypto.randomBytes(12).toString('hex');
    await (await sessions()).insertOne({ _id: sid, expiresAt: new Date(Date.now() + ttl()) });
    await seed(dbFor(sid));
  }
  res.json(await start(sid, role));
}));

router.post('/demo-reset', guard, safe(async (req, res) => {
  const d = readToken(bearer(req));
  if (!(await live(d))) return res.status(401).json({ message: 'Demo session expired.' });
  const { role } = req.body || {};
  if (!ROLES.includes(role)) return res.status(400).json({ message: 'Invalid demo role.' });
  await dbFor(d.sid).dropDatabase();
  await Promise.all(Object.values(dbFor(d.sid).models).map((m) => m.syncIndexes()));
  await seed(dbFor(d.sid));
  res.json(await start(d.sid, role));
}));

router.post('/demo-exit', guard, safe(async (req, res) => {
  const d = readToken(bearer(req));
  if (d) { await dbFor(d.sid).dropDatabase(); await (await sessions()).deleteOne({ _id: d.sid }); }
  res.json({ ok: true });
}));

module.exports = { router, demoContext, readToken, live, sweep, als };
