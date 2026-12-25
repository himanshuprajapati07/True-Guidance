
const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');
const dotenv = require('dotenv');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { Server } = require('socket.io');

dotenv.config();

const { connectDB } = require('./config/db');
const { getJwtSecret } = require('./config/jwt');
const { seedInitialData } = require('./seed/seedData');
const { setupChatSocket } = require('./sockets/chatSocket');
const { runGraduationSweep } = require('./services/graduationService');

// Validate required secrets
getJwtSecret();

// Route imports
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const connectionRoutes = require('./routes/connections');
const mentorshipRoutes = require('./routes/mentorship');
const { router: chatRoutes } = require('./routes/chat');
const resourceRoutes = require('./routes/resources');
const projectRoutes = require('./routes/projects');
const feedbackRoutes = require('./routes/feedback');
const notificationRoutes = require('./routes/notifications');
const adminRoutes = require('./routes/admin');
const facultyAlumniRoutes = require('./routes/facultyAlumni');
const metaRoutes = require('./routes/meta');

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === 'production';

// ==========================================
// CORS CONFIGURATION
// ==========================================

// Read configured frontend URLs from environment
const configuredOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((url) => url.trim().replace(/\/+$/, ''))
  .filter(Boolean);

// Allow production website and local development
const allowedOrigins = [
  ...new Set([
    'https://trueguidance-connect.vercel.app',

    ...configuredOrigins,

    ...(!isProduction
      ? [
          'http://localhost:5173',
          'http://localhost:3000',
          'http://127.0.0.1:5173',
        ]
      : []),
  ]),
];

// Shared origin validation for Express and Socket.IO
const checkOrigin = (origin, callback) => {
  // Allow requests without an Origin header,
  // such as server-to-server requests and API tools
  if (!origin) {
    return callback(null, true);
  }

  const normalizedOrigin = origin.trim().replace(/\/+$/, '');

  if (allowedOrigins.includes(normalizedOrigin)) {
    return callback(null, true);
  }

  console.warn(`CORS origin rejected: ${normalizedOrigin}`);

  return callback(null, false);
};

const corsOptions = {
  origin: checkOrigin,
  credentials: true,
  methods: [
    'GET',
    'POST',
    'PUT',
    'PATCH',
    'DELETE',
    'OPTIONS',
  ],
  optionsSuccessStatus: 204,
};

// ==========================================
// SECURITY HEADERS
// ==========================================

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: {
      policy: 'cross-origin',
    },
  })
);

// Apply CORS before rate limiting and routes
app.use(cors(corsOptions));

// ==========================================
// RATE LIMITING
// ==========================================

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,

  message: {
    message:
      'Too many login/registration attempts. Please try again after 15 minutes.',
  },

  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// ==========================================
// REQUEST MIDDLEWARE
// ==========================================

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ==========================================
// DEMO MODE
// ==========================================

const demo = require('./demo');

app.use(demo.demoContext);
app.use('/api/auth', demo.router);

// ==========================================
// STATIC FILES
// ==========================================

const uploadsDir = path.join(__dirname, 'uploads');

app.use('/uploads', express.static(uploadsDir));

// ==========================================
// SOCKET.IO - REAL-TIME CHAT
// ==========================================

const io = new Server(server, {
  cors: {
    origin: checkOrigin,

    methods: ['GET', 'POST'],

    credentials: true,
  },
});

app.set('io', io);

setupChatSocket(io);

// ==========================================
// API ROUTES
// ==========================================

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/connections', connectionRoutes);
app.use('/api/mentorship', mentorshipRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/resources', resourceRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/faculty/alumni', facultyAlumniRoutes);
app.use('/api/meta', metaRoutes);

// ==========================================
// ROOT ENDPOINT
// ==========================================

app.get('/', (req, res) => {
  res.json({
    status: 'online',
    message: 'True Guidance Backend is running',
    platform: 'True Guidance - GLS University',
  });
});

// ==========================================
// HEALTH CHECK
// ==========================================

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    platform: 'True Guidance (GLS University)',
    timestamp: new Date().toISOString(),
  });
});

// ==========================================
// GLOBAL ERROR HANDLER
// ==========================================

app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);

  const status = err.status || 500;

  return res.status(status).json({
    message:
      isProduction && status >= 500
        ? 'An unexpected error occurred on the server.'
        : err.message || 'An unexpected error occurred on the server.',

    error: !isProduction
      ? err.message
      : undefined,
  });
});

// ==========================================
// START SERVER
// ==========================================

const startServer = async () => {
  try {
    // Connect database
    await connectDB();

    // Seed administrator and initial data
    await seedInitialData();

    // Initial graduation sweep
    try {
      const sweepResult = await runGraduationSweep();

      if (sweepResult.converted > 0) {
        console.log(
          `Auto-graduation sweep converted ${sweepResult.converted} student(s) to alumni.`
        );
      }
    } catch (sweepErr) {
      console.error(
        'Initial graduation sweep failed:',
        sweepErr
      );
    }

    // Graduation sweep every six hours
    const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

    const sweepTimer = setInterval(() => {
      runGraduationSweep().catch((err) => {
        console.error(
          'Scheduled graduation sweep failed:',
          err
        );
      });
    }, SIX_HOURS_MS);

    sweepTimer.unref();

    // Demo cleanup every five minutes
    if (process.env.DEMO_ENABLED === 'true') {
      const demoTimer = setInterval(() => {
        demo.sweep().catch((err) => {
          console.error('Demo cleanup failed:', err);
        });
      }, 5 * 60 * 1000);

      demoTimer.unref();
    }

    // Start HTTP server
    server.listen(PORT, '0.0.0.0', () => {
      console.log('=========================================');
      console.log(`True Guidance Server running on port ${PORT}`);
      console.log('Socket.IO initialized & ready');
      console.log(`Environment: ${process.env.NODE_ENV}`);
      console.log(
        `Demo Mode: ${
          process.env.DEMO_ENABLED === 'true'
            ? 'Enabled'
            : 'Disabled'
        }`
      );
      console.log('Allowed frontend origins:');

      allowedOrigins.forEach((origin) => {
        console.log(` - ${origin}`);
      });

      console.log('=========================================');
    });

  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

if (require.main === module) {
  startServer();
}

module.exports = { app, server };
