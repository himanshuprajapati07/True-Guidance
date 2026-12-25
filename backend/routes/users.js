const express = require('express');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');
const { APPROVED_STATUSES } = require('../utils/userStatus');
const { escapeRegex } = require('../utils/regex');
const { validateProfileUpdate } = require('../utils/academicValidation');

const router = express.Router();

// GET /api/users - List active users with optional query and role filter
router.get('/', requireAuth, async (req, res) => {
  try {
    const { role, search, department } = req.query;
    const filter = {
      _id: { $ne: req.user._id },
      status: { $in: APPROVED_STATUSES },
      role: { $ne: 'admin' },
    };

    if (role && role !== 'all') {
      filter.role = role;
    }

    if (department && department !== 'all') {
      filter.department = new RegExp(escapeRegex(department), 'i');
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { name: rx },
        { email: rx },
        { department: rx },
        { bio: rx },
        { expertise: { $in: [rx] } },
      ];
    }

    const selectFields = req.user.role === 'admin' ? '-passwordHash' : '-passwordHash -collegeIdCardUrl';
    const users = await User.find(filter).select(selectFields).sort({ name: 1 });
    return res.json({ users });
  } catch (err) {
    console.error('List users error:', err);
    return res.status(500).json({ message: 'Failed to fetch users', error: err.message });
  }
});

// GET /api/users/:id - Single user details
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const isAdminOrSelf = req.user.role === 'admin' || req.user._id.toString() === req.params.id;
    const selectFields = isAdminOrSelf ? '-passwordHash' : '-passwordHash -collegeIdCardUrl';

    const user = await User.findById(req.params.id).select(selectFields);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    return res.json({ user });
  } catch (err) {
    return res.status(500).json({ message: 'Error retrieving user', error: err.message });
  }
});

// PUT /api/users/profile - Update current user profile
router.put('/profile', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const validation = validateProfileUpdate(req.body, user);
    if (validation.error) {
      return res.status(400).json({ message: validation.error });
    }

    const data = validation.data;

    if (data.name !== undefined) user.name = data.name;
    if (data.department !== undefined) user.department = data.department;
    if (data.avatarUrl !== undefined) user.avatarUrl = data.avatarUrl;
    if (data.bio !== undefined) user.bio = data.bio;
    if (data.expertise !== undefined) user.expertise = data.expertise;
    if (data.yearsOfExperience !== undefined) user.yearsOfExperience = data.yearsOfExperience;
    if (data.location !== undefined) user.location = data.location;
    if (data.availability !== undefined) user.availability = data.availability;

    if (user.role === 'student') {
      if (data.course !== undefined && data.course !== '') user.course = data.course;
      if (data.graduationYear !== undefined) user.graduationYear = data.graduationYear;
      if (data.graduationMonth !== undefined) user.graduationMonth = data.graduationMonth;
    } else if (user.role === 'alumni') {
      if (data.designation !== undefined) user.designation = data.designation;
      if (data.company !== undefined) user.company = data.company;
      if (data.linkedinUrl !== undefined) user.linkedinUrl = data.linkedinUrl;
      if (data.graduationYear !== undefined) user.graduationYear = data.graduationYear;
    } else if (user.role === 'faculty') {
      if (data.designation !== undefined) user.designation = data.designation;
      if (data.company !== undefined) user.company = data.company;
      if (data.linkedinUrl !== undefined) user.linkedinUrl = data.linkedinUrl;
    }

    await user.save();
    return res.json({ message: 'Profile updated successfully', user });
  } catch (err) {
    console.error('Profile update error:', err);
    return res.status(500).json({ message: 'Failed to update profile', error: err.message });
  }
});

module.exports = router;
