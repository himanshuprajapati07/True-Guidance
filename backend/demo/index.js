const crypto = require('crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');

const { als, dbFor, demoConn } = require('./context');
const { seed } = require('./fixtures');
const { getJwtSecret } = require('../config/jwt');

const ROLES = ['student', 'faculty', 'alumni', 'admin'];

const enabled = () => process.env.DEMO_ENABLED === 'true';

const ttl = () =>
  (Number(process.env.DEMO_SESSION_TTL_MINUTES) || 60) * 60000;

const sessions = async () =>
  (await demoConn().asPromise())
    .getClient()
    .db('tgd_registry')
    .collection('sessions');

// Safe demo database cleanup
async function clearDemoDatabase(sid) {
  if (typeof sid !== 'string' || !/^[a-f0-9]{24}$/.test(sid)) {
    throw new Error('Invalid demo session ID');
  }

  const conn = await demoConn().asPromise();
  const db = conn.getClient().db(`tgd_${sid}`);

  const collections = await db
    .listCollections({}, { nameOnly: true })
    .toArray();

  for (const collection of collections) {
    if (!collection.name.startsWith('system.')) {
      try {
        await db.collection(collection.name).drop();
      } catch (err) {
        // Ignore collections that have already been removed
        if (err.code !== 26) {
          throw err;
        }
      }
    }
  }
}

// Automatically clean expired demo sessions
async function sweep() {
  const registry = await sessions();

  const expiredSessions = await registry.find({
    expiresAt: { $lt: new Date() },
  }).toArray();

  for (const s of expiredSessions) {
    await clearDemoDatabase(s._id);
    await registry.deleteOne({ _id: s._id });
  }
}

// Validate demo token
const readToken = (token) => {
  try {
    const d = jwt.verify(token, getJwtSecret());

    return d.demo &&
      typeof d.sid === 'string' &&
      /^[a-f0-9]{24}$/.test(d.sid)
      ? d
      : null;
  } catch {
    return null;
  }
};

// Check whether demo session is active
const live = async (d) =>
  enabled() &&
  !!d &&
  !!(await (await sessions()).findOne({
    _id: d.sid,
    expiresAt: { $gt: new Date() },
  }));

const bearer = (req) =>
  req.headers.authorization?.split(' ')[1] ||
  req.query.token;

// Demo context middleware
async function demoContext(req, res, next) {
  const d = readToken(bearer(req));

  if (
    !d ||
    /^\/api\/auth\/(login|register|demo)/.test(req.path)
  ) {
    return next();
  }

  try {
    if (!(await live(d))) {
      return res.status(401).json({
        message: 'Your demo session has expired. Start a new one.',
      });
    }
  } catch {
    return res.status(503).json({
      message: 'Demo is temporarily unavailable.',
    });
  }

  if (req.is('multipart/*')) {
    return res.status(403).json({
      message: 'File uploads are disabled in Demo Mode.',
    });
  }

  als.run(d.sid, next);
}

// Generate demo user session
async function start(sid, role) {
  const user = await dbFor(sid).models.User.findOne({
    email: `${role}0@demo.invalid`,
  });

  const s = await (await sessions()).findOne({
    _id: sid,
  });

  if (!user || !s || s.expiresAt <= new Date()) {
    throw new Error('Demo user or session not found or expired');
  }

  const seconds = Math.max(
    1,
    Math.floor((s.expiresAt - Date.now()) / 1000)
  );

  const token = jwt.sign(
    {
      userId: user._id,
      demo: true,
      sid,
    },
    getJwtSecret(),
    {
      expiresIn: seconds,
    }
  );

  return {
    token,
    user: {
      ...user.toJSON(),
      isDemo: true,
    },
  };
}

const router = express.Router();

// Rate limiting and demo availability
const guard = [
  rateLimit({
    windowMs: 15 * 60000,
    max: Number(process.env.DEMO_RATE_LIMIT) || 30,
    message: {
      message: 'Too many demo requests. Try again later.',
    },
  }),

  (req, res, next) =>
    enabled()
      ? next()
      : res.status(404).json({
          message: 'Demo is not available.',
        }),
];

// Error handler
const safe = (fn) => (req, res) =>
  fn(req, res).catch((e) => {
    console.error('Demo error:', e);

    res.status(500).json({
      message: 'Could not complete the demo request. Please try again.',
    });
  });

// ==========================================
// DEMO LOGIN
// ==========================================

router.post(
  '/demo-login',
  guard,
  safe(async (req, res) => {
    const { role } = req.body || {};

    if (!ROLES.includes(role)) {
      return res.status(400).json({
        message: 'Invalid demo role.',
      });
    }

    const d = readToken(bearer(req));

    let sid = (await live(d)) ? d.sid : null;

    // Create new isolated demo session
    if (!sid) {
      await sweep();

      const registry = await sessions();
      const activeSessions = await registry.countDocuments();

      if (
        activeSessions >=
        (Number(process.env.DEMO_MAX_SESSIONS) || 20)
      ) {
        return res.status(503).json({
          message: 'All demo slots are busy. Please try again shortly.',
        });
      }

      sid = crypto.randomBytes(12).toString('hex');

      await registry.insertOne({
        _id: sid,
        expiresAt: new Date(Date.now() + ttl()),
      });

      await seed(dbFor(sid));
    }

    res.json(await start(sid, role));
  })
);

// ==========================================
// RESET DEMO
// ==========================================

router.post(
  '/demo-reset',
  guard,
  safe(async (req, res) => {
    const d = readToken(bearer(req));

    if (!(await live(d))) {
      return res.status(401).json({
        message: 'Demo session expired.',
      });
    }

    const { role } = req.body || {};

    if (!ROLES.includes(role)) {
      return res.status(400).json({
        message: 'Invalid demo role.',
      });
    }

    // Clear existing demo collections
    await clearDemoDatabase(d.sid);

    // Recreate model indexes
    await Promise.all(
      Object.values(dbFor(d.sid).models).map((m) =>
        m.syncIndexes()
      )
    );

    // Restore original demo data
    await seed(dbFor(d.sid));

    res.json(await start(d.sid, role));
  })
);

// ==========================================
// EXIT DEMO
// ==========================================

router.post(
  '/demo-exit',
  guard,
  safe(async (req, res) => {
    const d = readToken(bearer(req));

    if (d) {
      // Safely delete temporary demo collections
      await clearDemoDatabase(d.sid);

      // Remove session from registry
      await (await sessions()).deleteOne({
        _id: d.sid,
      });

      console.log('Demo session successfully closed.');
    }

    return res.status(200).json({
      ok: true,
      message: 'Demo exited successfully.',
    });
  })
);

module.exports = {
  router,
  demoContext,
  readToken,
  live,
  sweep,
  als,
};