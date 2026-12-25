const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { requireAuth } = require('../middleware/auth');
const { adminOnly } = require('../middleware/roleCheck');
const { idCardUpload } = require('../middleware/upload');
const { uploadBufferToCloudinary } = require('../utils/cloudinaryUpload');
const { getJwtSecret } = require('../config/jwt');
const { validateRegisterPayload } = require('../utils/academicValidation');

const router = express.Router();

// POST /api/auth/register
router.post('/register', (req, res, next) => {
  idCardUpload.single('collegeIdCard')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || 'File upload error during registration.' });
    }
    next();
  });
}, async (req, res) => {
  try {
    if (req.body.role === 'admin') {
      return res.status(400).json({ message: 'Admin registration is not allowed. Please contact an existing administrator.' });
    }

    // College ID Card photo is mandatory for student, faculty, and alumni
    if (!req.file) {
      return res.status(400).json({ message: 'College ID Card image is required for registration.' });
    }

    const validation = validateRegisterPayload(req.body);
    if (validation.error) {
      return res.status(400).json({ message: validation.error });
    }

    const {
      name,
      email,
      password,
      department,
      role,
      course,
      graduationYear,
      graduationMonth,
      designation,
      company,
    } = validation.data;

    // Check existing email
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(409).json({ message: 'Email already registered', errorCode: 'EMAIL_IN_USE' });
    }

    // Upload ID Card to Cloudinary or local fallback
    let collegeIdCardUrl = '';
    try {
      const ext = path.extname(req.file.originalname) || '.jpg';
      const safeName = name.replace(/[^a-zA-Z0-9]/g, '_');
      const filename = `${Date.now()}-${safeName}_idcard${ext}`;

      const cloudResult = await uploadBufferToCloudinary(req.file.buffer, {
        folder: 'id-cards',
        public_id: filename.replace(ext, ''),
        resource_type: 'image',
        filename,
      });
      collegeIdCardUrl = cloudResult.secure_url;
    } catch (cloudErr) {
      console.error('ID Card upload error:', cloudErr);
      return res.status(502).json({ message: 'Failed to upload College ID Card image.', error: cloudErr.message });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Initial status for student, faculty, and alumni is ALWAYS 'pending'
    const status = 'pending';

    const userPayload = {
      name,
      email: email.toLowerCase(),
      passwordHash,
      department,
      role,
      status,
      collegeIdCardUrl,
    };

    if (role === 'student') {
      userPayload.course = course;
      userPayload.graduationYear = graduationYear;
      userPayload.graduationMonth = graduationMonth;
    } else if (role === 'alumni') {
      userPayload.graduationYear = graduationYear;
      if (designation !== undefined) userPayload.designation = designation;
      if (company !== undefined) userPayload.company = company;
      userPayload.alumniSince = new Date();
    } else if (role === 'faculty') {
      if (designation !== undefined) userPayload.designation = designation;
    }

    const user = await User.create(userPayload);

    // Notify all admin users
    const admins = await User.find({ role: 'admin' });
    for (const admin of admins) {
      await Notification.create({
        user: admin._id,
        type: 'admin_alert',
        message: `New registration request: ${user.name} (${user.role.toUpperCase()}) is pending approval.`,
        link: '/admin',
      });
    }

    return res.status(201).json({
      message: 'Registration submitted. Your account is pending admin approval.',
      status: 'pending',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        status: user.status,
        collegeIdCardUrl: user.collegeIdCardUrl,
      },
    });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ message: 'Internal server error during registration', error: err.message });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({
        message: 'No account found. Please register first.',
        errorCode: 'NOT_FOUND',
      });
    }

    if (user.status === 'pending') {
      return res.status(403).json({
        message: 'Your account is pending admin approval.',
        errorCode: 'PENDING',
      });
    }

    if (user.status === 'rejected') {
      return res.status(403).json({
        message: 'Your account application was rejected. Contact the admin office for details.',
        errorCode: 'REJECTED',
      });
    }

    if (!user.passwordHash) {
      console.error(`User ${user.email} does not have a passwordHash.`);
      return res.status(500).json({
        message: 'Account password is not configured. Please contact administrator.',
        errorCode: 'PASSWORD_NOT_CONFIGURED',
      });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({
        message: 'Incorrect email or password.',
        errorCode: 'INVALID_CREDENTIALS',
      });
    }

    const token = jwt.sign(
      { userId: user._id, role: user.role },
      getJwtSecret(),
      { expiresIn: '7d' }
    );

    return res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        department: user.department,
        role: user.role,
        status: user.status,
        avatarUrl: user.avatarUrl,
        collegeIdCardUrl: user.collegeIdCardUrl,
        bio: user.bio,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ message: 'Internal server error during login', error: err.message });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  return res.json({ user: req.user });
});

// PUT /api/auth/admin/settings (Admin can change their login email & password)
router.put('/admin/settings', requireAuth, adminOnly, async (req, res) => {
  try {
    const { email, password } = req.body;
    const adminUser = await User.findById(req.user._id);

    if (email && email.toLowerCase() !== adminUser.email) {
      const emailCheck = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      if (!emailCheck) {
        return res.status(400).json({ message: 'Invalid email format' });
      }
      const existing = await User.findOne({ email: email.toLowerCase() });
      if (existing) {
        return res.status(409).json({ message: 'Email is already in use by another account' });
      }
      adminUser.email = email.toLowerCase();
    }

    if (password) {
      if (password.length < 6) {
        return res.status(400).json({ message: 'Password must be at least 6 characters long' });
      }
      const salt = await bcrypt.genSalt(10);
      adminUser.passwordHash = await bcrypt.hash(password, salt);
    }

    await adminUser.save();

    return res.json({
      message: 'Admin credentials updated successfully.',
      user: adminUser,
    });
  } catch (err) {
    console.error('Admin settings update error:', err);
    return res.status(500).json({ message: 'Failed to update admin settings', error: err.message });
  }
});

module.exports = router;
