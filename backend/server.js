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

// Validate required secrets early (fails fast in production if JWT_SECRET is missing)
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
const allowedOrigins = [
  process.env.CLIENT_URL || 'http://localhost:5173',
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
];

// Security Headers via Helmet
app.use(
  helmet({
    contentSecurityPolicy: false, // Permissive for inline assets/Cloudinary media delivery
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Rate limiting for auth endpoints (prevent brute force)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per IP window
  message: { message: 'Too many login/registration attempts. Please try again after 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// Middleware
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const demo = require('./demo');
app.use(demo.demoContext);
app.use('/api/auth', demo.router);

// Serve static uploads if local
const uploadsDir = path.join(__dirname, 'uploads');
app.use('/uploads', express.static(uploadsDir));

// Socket.io Setup
const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

app.set('io', io);
setupChatSocket(io);

// API Route Mounts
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

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    platform: 'True Guidance (GLS University)',
    timestamp: new Date().toISOString(),
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(err.status || 500).json({
    message: err.message || 'An unexpected error occurred on the server.',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
});

// Start Server
const startServer = async () => {
  try {
    await connectDB();
    await seedInitialData();

    // Catch-up graduation sweep at startup + periodic 6-hour interval
    try {
      const sweepResult = await runGraduationSweep();
      if (sweepResult.converted > 0) {
        console.log(`Auto-graduation sweep converted ${sweepResult.converted} student(s) to alumni.`);
      }
    } catch (sweepErr) {
      console.error('Initial graduation sweep failed:', sweepErr);
    }

    const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
    const sweepTimer = setInterval(() => {
      runGraduationSweep().catch((err) => {
        console.error('Scheduled graduation sweep failed:', err);
      });
    }, SIX_HOURS_MS);
    sweepTimer.unref();

    if (process.env.DEMO_ENABLED === 'true') {
      setInterval(() => demo.sweep().catch(console.error), 5 * 60 * 1000).unref();
    }

    server.listen(PORT, () => {
      console.log(`=========================================`);
      console.log(` True Guidance Server running on port ${PORT}`);
      console.log(` Socket.io initialized & ready`);
      console.log(` Client URL: ${process.env.CLIENT_URL || 'http://localhost:5173'}`);
      console.log(`=========================================`);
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
