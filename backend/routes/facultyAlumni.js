const express = require('express');
const mongoose = require('mongoose');
const { z } = require('zod');
const User = require('../models/User');
const AlumniEditLog = require('../models/AlumniEditLog');
const Notification = require('../models/Notification');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/roleCheck');
const { APPROVED_STATUSES } = require('../utils/userStatus');
const { escapeRegex } = require('../utils/regex');

const router = express.Router();

const ELIGIBLE_ALUMNI_MATCH = {
  role: 'alumni',
  status: { $in: APPROVED_STATUSES },
};

const SAFE_USER_SELECT = '-passwordHash -collegeIdCardUrl';

const getAlumniUpdateSchema = () => {
  const maxGradYear = new Date().getFullYear() + 1;
  return z.object({
    designation: z
      .string({ message: 'Designation must be a string' })
      .trim()
      .max(100, 'Designation must be at most 100 characters')
      .optional(),
    company: z
      .string({ message: 'Company must be a string' })
      .trim()
      .max(100, 'Company must be at most 100 characters')
      .optional(),
    graduationYear: z.preprocess(
      (val) => {
        if (val === '' || val === null) return null;
        if (typeof val === 'string' && val.trim() !== '') return Number(val);
        return val;
      },
      z
        .number({ message: 'Graduation year must be a valid year' })
        .int('Graduation year must be a whole number')
        .min(1990, 'Graduation year must be 1990 or later')
        .max(maxGradYear, `Graduation year cannot exceed ${maxGradYear}`)
        .nullable()
        .optional()
    ),
    yearsOfExperience: z.preprocess(
      (val) => {
        if (val === '' || val === null || val === undefined) return undefined;
        if (typeof val === 'string') return Number(val);
        return val;
      },
      z
        .number({ message: 'Years of experience must be a valid number' })
        .min(0, 'Years of experience cannot be negative')
        .max(70, 'Years of experience cannot exceed 70')
        .optional()
    ),
    location: z
      .string({ message: 'Location must be a string' })
      .trim()
      .max(150, 'Location must be at most 150 characters')
      .optional(),
  });
};

// All routes restricted to faculty and admin
router.use(requireAuth, requireRole('faculty', 'admin'));

// GET /api/faculty/alumni/filters - Distinct filter options from eligible alumni
router.get('/filters', async (req, res) => {
  try {
    const [departmentsRaw, companiesRaw, yearsRaw] = await Promise.all([
      User.distinct('department', ELIGIBLE_ALUMNI_MATCH),
      User.distinct('company', ELIGIBLE_ALUMNI_MATCH),
      User.distinct('graduationYear', ELIGIBLE_ALUMNI_MATCH),
    ]);

    const departments = departmentsRaw
      .filter((d) => typeof d === 'string' && d.trim() !== '')
      .sort((a, b) => a.localeCompare(b));

    const companies = companiesRaw
      .filter((c) => typeof c === 'string' && c.trim() !== '')
      .sort((a, b) => a.localeCompare(b));

    const graduationYears = yearsRaw
      .filter((y) => typeof y === 'number' && !Number.isNaN(y))
      .sort((a, b) => b - a);

    return res.json({ departments, companies, graduationYears });
  } catch (err) {
    console.error('Alumni filters error:', err);
    return res.status(500).json({ message: 'Failed to load alumni filters', error: err.message });
  }
});

// GET /api/faculty/alumni - Search, filter, sort, and paginate eligible alumni
router.get('/', async (req, res) => {
  try {
    const {
      search,
      department,
      company,
      designation,
      graduationYear,
      expertise,
      availability,
      sort = 'name',
    } = req.query;

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 12));

    const filter = { ...ELIGIBLE_ALUMNI_MATCH };

    if (department && department !== 'all' && department.trim()) {
      filter.department = new RegExp(`^${escapeRegex(department.trim())}$`, 'i');
    }

    if (company && company !== 'all' && company.trim()) {
      filter.company = new RegExp(escapeRegex(company.trim()), 'i');
    }

    if (designation && designation.trim()) {
      filter.designation = new RegExp(escapeRegex(designation.trim()), 'i');
    }

    if (graduationYear && graduationYear !== 'all') {
      const parsedYear = parseInt(graduationYear, 10);
      if (!Number.isNaN(parsedYear)) {
        filter.graduationYear = parsedYear;
      }
    }

    if (expertise && expertise.trim()) {
      filter.expertise = { $in: [new RegExp(escapeRegex(expertise.trim()), 'i')] };
    }

    if (availability && ['Available', 'Busy'].includes(availability)) {
      filter.availability = availability;
    }

    if (search && search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { name: rx },
        { email: rx },
        { company: rx },
        { designation: rx },
        { expertise: { $in: [rx] } },
      ];
    }

    let sortObj = { name: 1 };
    if (sort === 'graduationYear') {
      sortObj = { graduationYear: -1, name: 1 };
    } else if (sort === 'recent') {
      sortObj = { createdAt: -1 };
    }

    const total = await User.countDocuments(filter);
    const pages = Math.ceil(total / limit) || 1;
    const alumni = await User.find(filter)
      .select(SAFE_USER_SELECT)
      .sort(sortObj)
      .skip((page - 1) * limit)
      .limit(limit);

    return res.json({
      alumni,
      pagination: { page, limit, total, pages },
    });
  } catch (err) {
    console.error('List alumni error:', err);
    return res.status(500).json({ message: 'Failed to fetch alumni directory', error: err.message });
  }
});

// GET /api/faculty/alumni/:id - Single eligible alumni + last 10 edit logs
router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Alumni not found' });
    }

    const alumni = await User.findOne({
      _id: req.params.id,
      ...ELIGIBLE_ALUMNI_MATCH,
    }).select(SAFE_USER_SELECT);

    if (!alumni) {
      return res.status(404).json({ message: 'Alumni not found' });
    }

    const editLogs = await AlumniEditLog.find({ alumni: alumni._id })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('editedBy', 'name role department');

    return res.json({ alumni, editLogs });
  } catch (err) {
    console.error('Get alumni detail error:', err);
    return res.status(500).json({ message: 'Failed to fetch alumni details', error: err.message });
  }
});

// PUT /api/faculty/alumni/:id - Edit limited professional details + log + notify
router.put('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Alumni not found' });
    }

    const parsed = getAlumniUpdateSchema().safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues?.[0];
      return res.status(400).json({
        message: firstIssue?.message || 'Validation failed',
        errors: parsed.error.issues,
      });
    }

    const alumni = await User.findOne({
      _id: req.params.id,
      ...ELIGIBLE_ALUMNI_MATCH,
    });

    if (!alumni) {
      return res.status(404).json({ message: 'Alumni not found' });
    }

    const allowedFields = ['designation', 'company', 'graduationYear', 'yearsOfExperience', 'location'];
    const input = parsed.data;
    const changes = [];

    for (const field of allowedFields) {
      if (input[field] === undefined) continue;

      const currentVal = alumni[field];
      const nextVal = input[field] === null ? undefined : input[field];

      const normalizedCurrent = currentVal === undefined || currentVal === null ? '' : currentVal;
      const normalizedNext = nextVal === undefined || nextVal === null ? '' : nextVal;

      if (normalizedCurrent !== normalizedNext) {
        changes.push({
          field,
          from: normalizedCurrent,
          to: normalizedNext,
        });
        alumni[field] = nextVal;
      }
    }

    if (changes.length === 0) {
      const safeAlumni = await User.findById(alumni._id).select(SAFE_USER_SELECT);
      return res.json({ message: 'No changes detected', alumni: safeAlumni });
    }

    await alumni.save();

    await AlumniEditLog.create({
      alumni: alumni._id,
      editedBy: req.user._id,
      changes,
    });

    const fieldLabelMap = {
      designation: 'Designation',
      company: 'Company',
      graduationYear: 'Graduation Year',
      yearsOfExperience: 'Years of Experience',
      location: 'Location',
    };
    const changedLabels = changes.map((c) => fieldLabelMap[c.field] || c.field).join(', ');

    try {
      await Notification.create({
        user: alumni._id,
        type: 'admin_alert',
        message: `${req.user.name} updated your ${changedLabels}`,
        link: '/profile',
      });
    } catch (notifErr) {
      console.warn('Failed to send alumni update notification:', notifErr.message);
    }

    const [safeAlumni, editLogs] = await Promise.all([
      User.findById(alumni._id).select(SAFE_USER_SELECT),
      AlumniEditLog.find({ alumni: alumni._id })
        .sort({ createdAt: -1 })
        .limit(10)
        .populate('editedBy', 'name role department'),
    ]);

    return res.json({
      message: 'Alumni details updated successfully',
      alumni: safeAlumni,
      editLogs,
    });
  } catch (err) {
    console.error('Update alumni error:', err);
    return res.status(500).json({ message: 'Failed to update alumni details', error: err.message });
  }
});

module.exports = router;
