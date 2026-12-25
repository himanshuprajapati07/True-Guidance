const express = require('express');
const User = require('../models/User');
const Project = require('../models/Project');
const Resource = require('../models/Resource');
const MentorshipRequest = require('../models/MentorshipRequest');
const Connection = require('../models/Connection');
const Feedback = require('../models/Feedback');
const Notification = require('../models/Notification');
const { requireAuth } = require('../middleware/auth');
const { adminOnly } = require('../middleware/roleCheck');
const { APPROVED_STATUSES, isApprovedStatus } = require('../utils/userStatus');
const { escapeRegex } = require('../utils/regex');
const { runGraduationSweep } = require('../services/graduationService');

const router = express.Router();

// GET /api/admin/overview - Full metrics, charts data, and pending preview
router.get('/overview', requireAuth, adminOnly, async (req, res) => {
  try {
    const [
      totalUsers,
      studentsCount,
      facultyCount,
      alumniCount,
      pendingCount,
      rejectedCount,
      totalProjects,
      totalResources,
      totalMentorships,
      acceptedMentorships,
      pendingMentorships,
      totalConnections,
      missingGraduationCount,
      studentsMissingGraduation,
    ] = await Promise.all([
      User.countDocuments({ role: { $ne: 'admin' } }),
      User.countDocuments({ role: 'student', status: { $in: APPROVED_STATUSES } }),
      User.countDocuments({ role: 'faculty', status: { $in: APPROVED_STATUSES } }),
      User.countDocuments({ role: 'alumni', status: { $in: APPROVED_STATUSES } }),
      User.countDocuments({ status: 'pending', role: { $ne: 'admin' } }),
      User.countDocuments({ status: 'rejected', role: { $ne: 'admin' } }),
      Project.countDocuments(),
      Resource.countDocuments(),
      MentorshipRequest.countDocuments(),
      MentorshipRequest.countDocuments({ status: 'accepted' }),
      MentorshipRequest.countDocuments({ status: 'pending' }),
      Connection.countDocuments({ status: 'accepted' }),
      User.countDocuments({
        role: 'student',
        status: { $in: APPROVED_STATUSES },
        $or: [{ graduationYear: { $exists: false } }, { graduationYear: null }, { graduationMonth: { $exists: false } }, { graduationMonth: null }],
      }),
      User.find({
        role: 'student',
        status: { $in: APPROVED_STATUSES },
        $or: [{ graduationYear: { $exists: false } }, { graduationYear: null }, { graduationMonth: { $exists: false } }, { graduationMonth: null }],
      })
        .select('name email department course createdAt')
        .sort({ createdAt: -1 })
        .limit(20),
    ]);

    // Pending approvals preview (up to 5 most recent)
    const pendingPreview = await User.find({ status: 'pending', role: { $ne: 'admin' } })
      .select('name email role department createdAt collegeIdCardUrl bio expertise')
      .sort({ createdAt: -1 })
      .limit(5);

    // Role breakdown
    const roleBreakdown = [
      { name: 'Students', value: studentsCount, color: '#2563eb' },
      { name: 'Faculty', value: facultyCount, color: '#0d9488' },
      { name: 'Alumni', value: alumniCount, color: '#f59e0b' },
      { name: 'Pending', value: pendingCount, color: '#ef4444' },
    ];

    // Real activity trend: last 6 calendar months from MongoDB
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const monthsMap = {};
    const monthsKeys = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const monthName = d.toLocaleString('en-US', { month: 'short' });
      monthsMap[key] = { month: monthName, users: 0, projects: 0, resources: 0 };
      monthsKeys.push(key);
    }

    const [userMonthly, projectMonthly, resourceMonthly] = await Promise.all([
      User.aggregate([
        { $match: { createdAt: { $gte: sixMonthsAgo } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, count: { $sum: 1 } } },
      ]),
      Project.aggregate([
        { $match: { createdAt: { $gte: sixMonthsAgo } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, count: { $sum: 1 } } },
      ]),
      Resource.aggregate([
        { $match: { createdAt: { $gte: sixMonthsAgo } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, count: { $sum: 1 } } },
      ]),
    ]);

    userMonthly.forEach((u) => { if (monthsMap[u._id]) monthsMap[u._id].users = u.count; });
    projectMonthly.forEach((p) => { if (monthsMap[p._id]) monthsMap[p._id].projects = p.count; });
    resourceMonthly.forEach((r) => { if (monthsMap[r._id]) monthsMap[r._id].resources = r.count; });

    const activityTrend = monthsKeys.map((key) => monthsMap[key]);

    return res.json({
      stats: {
        totalUsers,
        studentsCount,
        facultyCount,
        alumniCount,
        pendingCount,
        rejectedCount,
        totalProjects,
        totalResources,
        totalMentorships,
        acceptedMentorships,
        pendingMentorships,
        totalConnections,
        missingGraduationCount,
      },
      roleBreakdown,
      activityTrend,
      pendingPreview,
      studentsMissingGraduation,
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    return res.status(500).json({ message: 'Failed to compile admin overview', error: err.message });
  }
});

// GET /api/admin/users/pending - List all pending user registrations (student, faculty, alumni)
router.get('/users/pending', requireAuth, adminOnly, async (req, res) => {
  try {
    const pendingUsers = await User.find({ status: 'pending', role: { $ne: 'admin' } })
      .select('-passwordHash')
      .sort({ createdAt: -1 });
    return res.json({ pendingUsers });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to fetch pending users', error: err.message });
  }
});

// GET /api/admin/users/rejected - List all rejected user registrations
router.get('/users/rejected', requireAuth, adminOnly, async (req, res) => {
  try {
    const rejectedUsers = await User.find({ status: 'rejected', role: { $ne: 'admin' } })
      .select('-passwordHash')
      .sort({ updatedAt: -1 });
    return res.json({ rejectedUsers });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to fetch rejected users', error: err.message });
  }
});

// GET /api/admin/approvals - Backward compatible endpoint for pending & decision list
router.get('/approvals', requireAuth, adminOnly, async (req, res) => {
  try {
    const pendingUsers = await User.find({ status: 'pending', role: { $ne: 'admin' } })
      .select('-passwordHash')
      .sort({ createdAt: -1 });

    const recentDecisions = await User.find({
      status: { $in: [...APPROVED_STATUSES, 'rejected'] },
      role: { $ne: 'admin' },
    })
      .select('-passwordHash')
      .sort({ updatedAt: -1 })
      .limit(10);

    return res.json({ pendingUsers, recentDecisions });
  } catch (err) {
    console.error('Admin approvals error:', err);
    return res.status(500).json({ message: 'Failed to fetch approvals queue', error: err.message });
  }
});

// Approve user endpoint (supports PATCH /users/:id/approve and PUT /approvals/:id/accept)
const approveUserHandler = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.status = 'approved';
    await user.save();

    await Notification.create({
      user: user._id,
      type: 'admin_alert',
      message: 'Your registration has been approved by the administrator! You now have full access to True Guidance.',
      link: '/dashboard',
    });

    return res.json({ message: `Successfully approved ${user.name} (${user.role.toUpperCase()}).`, user });
  } catch (err) {
    console.error('Approve error:', err);
    return res.status(500).json({ message: 'Failed to approve user', error: err.message });
  }
};

// Reject user endpoint (supports PATCH /users/:id/reject and PUT /approvals/:id/reject)
const rejectUserHandler = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.status = 'rejected';
    await user.save();

    return res.json({ message: `Registration for ${user.name} was rejected.`, user });
  } catch (err) {
    console.error('Reject error:', err);
    return res.status(500).json({ message: 'Failed to reject user', error: err.message });
  }
};

router.patch('/users/:id/approve', requireAuth, adminOnly, approveUserHandler);
router.put('/approvals/:id/accept', requireAuth, adminOnly, approveUserHandler);

router.patch('/users/:id/reject', requireAuth, adminOnly, rejectUserHandler);
router.put('/approvals/:id/reject', requireAuth, adminOnly, rejectUserHandler);

// GET /api/admin/users - Full user directory with filtering & search
router.get('/users', requireAuth, adminOnly, async (req, res) => {
  try {
    const { role, status, search, missingGraduation } = req.query;
    const filter = { role: { $ne: 'admin' } };

    if (role && role !== 'all') {
      filter.role = role;
    }

    if (status && status !== 'all') {
      filter.status = status === 'active' ? { $in: APPROVED_STATUSES } : status;
    }

    if (missingGraduation === 'true') {
      filter.role = 'student';
      filter.$and = [
        {
          $or: [
            { graduationYear: { $exists: false } },
            { graduationYear: null },
            { graduationMonth: { $exists: false } },
            { graduationMonth: null },
          ],
        },
      ];
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { name: rx },
        { email: rx },
        { department: rx },
      ];
    }

    const users = await User.find(filter).select('-passwordHash').sort({ createdAt: -1 });
    return res.json({ users });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to fetch user list', error: err.message });
  }
});

// PUT /api/admin/users/:id/status - Admin manual status change
router.put('/users/:id/status', requireAuth, adminOnly, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['approved', 'active', 'pending', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status value' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.role === 'admin') {
      return res.status(400).json({ message: 'Cannot modify admin account status.' });
    }

    user.status = status === 'active' ? 'approved' : status;
    await user.save();

    return res.json({ message: `User status changed to ${user.status}`, user });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to change user status', error: err.message });
  }
});

// PUT /api/admin/users/:id/role - Admin role switch (student <-> alumni only)
router.put('/users/:id/role', requireAuth, adminOnly, async (req, res) => {
  try {
    const { role } = req.body;
    if (!['student', 'alumni'].includes(role)) {
      return res.status(400).json({ message: 'Role can only be changed between student and alumni.' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (!['student', 'alumni'].includes(user.role)) {
      return res.status(400).json({ message: 'Cannot change role of faculty or admin accounts.' });
    }

    if (user.role === role) {
      return res.json({ message: `User is already ${role}.`, user });
    }

    const previousRole = user.role;
    const now = new Date();
    user.role = role;
    if (role === 'alumni' && !user.alumniSince) {
      user.alumniSince = now;
    }
    user.roleHistory.push({
      from: previousRole,
      to: role,
      at: now,
      reason: 'admin',
    });
    await user.save();

    try {
      await Notification.create({
        user: user._id,
        type: 'role_change',
        message: `An administrator updated your account role from ${previousRole} to ${role}.`,
        link: '/profile',
      });
    } catch (notifErr) {
      console.warn('Failed to send role change notification:', notifErr.message);
    }

    return res.json({ message: `User role updated to ${role}.`, user });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to change user role', error: err.message });
  }
});

// POST /api/admin/graduation/run - Trigger or preview automatic Student -> Alumni sweep
router.post('/graduation/run', requireAuth, adminOnly, async (req, res) => {
  try {
    const dryRun = Boolean(req.body?.dryRun);
    const result = await runGraduationSweep({ dryRun });
    return res.json(result);
  } catch (err) {
    console.error('Graduation sweep error:', err);
    return res.status(500).json({ message: 'Failed to run graduation sweep', error: err.message });
  }
});

// Helper to safely format values into CSV escaped cells (formula-injection safe)
const escapeCsv = (val) => {
  if (val === null || val === undefined) return '""';
  let str = String(val);
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
};

// Helper to construct date filtering range
const buildDateFilter = (start, end) => {
  const filter = {};
  if (start || end) {
    filter.createdAt = {};
    if (start) {
      const d = new Date(start);
      if (!isNaN(d.getTime())) {
        d.setHours(0, 0, 0, 0);
        filter.createdAt.$gte = d;
      }
    }
    if (end) {
      const d = new Date(end);
      if (!isNaN(d.getTime())) {
        d.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = d;
      }
    }
    if (Object.keys(filter.createdAt).length === 0) {
      delete filter.createdAt;
    }
  }
  return filter;
};

// GET /api/admin/reports/export - Export platform report in CSV or JSON
router.get('/reports/export', requireAuth, adminOnly, async (req, res) => {
  try {
    const { type = 'summary', format = 'csv', startDate, endDate, role, status, department, category } = req.query;
    const dateFilter = buildDateFilter(startDate, endDate);

    if (format === 'json') {
      const userQuery = { role: { $ne: 'admin' }, ...dateFilter };
      const [users, projects, resources, feedbacks] = await Promise.all([
        User.find(userQuery).select('name email role department status createdAt collegeIdCardUrl'),
        Project.find(dateFilter).populate('owner', 'name email'),
        Resource.find(dateFilter).populate('uploadedBy', 'name email'),
        Feedback.find(dateFilter).populate('user', 'name email'),
      ]);

      return res.json({
        reportDate: new Date().toISOString(),
        institution: 'GLS University - True Guidance',
        summary: {
          totalUsers: users.length,
          totalProjects: projects.length,
          totalResources: resources.length,
          totalFeedback: feedbacks.length,
        },
        users,
        projects,
        resources,
        feedbacks,
      });
    }

    let csvHeader = '';
    let csvRows = [];

    if (type === 'users') {
      csvHeader = 'ID,Name,Email,Role,Department,Status,Created At\n';
      const userFilter = { role: { $ne: 'admin' }, ...dateFilter };
      if (role && role !== 'all') userFilter.role = role;
      if (status && status !== 'all') userFilter.status = status;
      if (department && department !== 'all') userFilter.department = new RegExp(escapeRegex(department), 'i');

      const users = await User.find(userFilter).sort({ createdAt: -1 });
      csvRows = users.map((u) =>
        [
          escapeCsv(u._id),
          escapeCsv(u.name || ''),
          escapeCsv(u.email || ''),
          escapeCsv(u.role || ''),
          escapeCsv(u.department || ''),
          escapeCsv(u.status || ''),
          escapeCsv(u.createdAt ? u.createdAt.toISOString() : ''),
        ].join(',')
      );
    } else if (type === 'projects') {
      csvHeader = 'ID,Title,Status,Progress %,Owner,Max Members,Due Date,Created At\n';
      const projectFilter = { ...dateFilter };
      if (status && status !== 'all') projectFilter.status = status;

      const projects = await Project.find(projectFilter).populate('owner', 'name').sort({ createdAt: -1 });
      csvRows = projects.map((p) =>
        [
          escapeCsv(p._id),
          escapeCsv(p.title || ''),
          escapeCsv(p.status || ''),
          escapeCsv(p.progressPercent ?? 0),
          escapeCsv(p.owner?.name || 'Unassigned'),
          escapeCsv(p.maxMembers ?? 1),
          escapeCsv(p.dueDate ? p.dueDate.toISOString() : ''),
          escapeCsv(p.createdAt ? p.createdAt.toISOString() : ''),
        ].join(',')
      );
    } else if (type === 'resources') {
      csvHeader = 'ID,Title,Category,Type,Uploaded By,Downloads,Created At\n';
      const resourceFilter = { ...dateFilter };
      if (category && category !== 'all') resourceFilter.category = category;

      const resources = await Resource.find(resourceFilter).populate('uploadedBy', 'name').sort({ createdAt: -1 });
      csvRows = resources.map((r) =>
        [
          escapeCsv(r._id),
          escapeCsv(r.title || ''),
          escapeCsv(r.category || ''),
          escapeCsv(r.type || ''),
          escapeCsv(r.uploadedBy?.name || 'Unknown'),
          escapeCsv(r.downloadCount ?? 0),
          escapeCsv(r.createdAt ? r.createdAt.toISOString() : ''),
        ].join(',')
      );
    } else if (type === 'feedback') {
      csvHeader = 'ID,User Name,User Email,Category,Subject,Rating,Status,Message,Created At\n';
      const feedbackFilter = { ...dateFilter };
      if (status && status !== 'all') feedbackFilter.status = status;
      if (category && category !== 'all') feedbackFilter.category = category;

      const feedbacks = await Feedback.find(feedbackFilter).populate('user', 'name email').sort({ createdAt: -1 });
      csvRows = feedbacks.map((f) =>
        [
          escapeCsv(f._id),
          escapeCsv(f.user?.name || 'Anonymous'),
          escapeCsv(f.user?.email || ''),
          escapeCsv(f.category || ''),
          escapeCsv(f.subject || ''),
          escapeCsv(f.rating ?? ''),
          escapeCsv(f.status || ''),
          escapeCsv(f.message || ''),
          escapeCsv(f.createdAt ? f.createdAt.toISOString() : ''),
        ].join(',')
      );
    } else {
      // Platform Summary
      csvHeader = 'Metric,Value\n';
      const [uCount, pCount, rCount, fCount, mCount, cCount] = await Promise.all([
        User.countDocuments({ role: { $ne: 'admin' }, ...dateFilter }),
        Project.countDocuments(dateFilter),
        Resource.countDocuments(dateFilter),
        Feedback.countDocuments(dateFilter),
        MentorshipRequest.countDocuments({ status: 'accepted', ...dateFilter }),
        Connection.countDocuments({ status: 'accepted', ...dateFilter }),
      ]);
      csvRows = [
        `"Total Registered Members",${uCount}`,
        `"Active Projects",${pCount}`,
        `"Resources Shared",${rCount}`,
        `"Feedback Submissions",${fCount}`,
        `"Active Mentorships",${mCount}`,
        `"Active Connections",${cCount}`,
        `"Date Range Start",${escapeCsv(startDate || 'All Time')}`,
        `"Date Range End",${escapeCsv(endDate || 'Present')}`,
        `"Report Generated",${escapeCsv(new Date().toISOString())}`,
      ];
    }

    const csvContent = csvHeader + csvRows.join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="true-guidance-${type}-report.csv"`);
    return res.send(csvContent);
  } catch (err) {
    console.error('Report export error:', err);
    return res.status(500).json({ message: 'Failed to generate report export', error: err.message });
  }
});

// Helper for monthly aggregation counts
const aggregateMonthlyCounts = async (Model, matchQuery = {}) => {
  const result = await Model.aggregate([
    { $match: matchQuery },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);
  return {
    labels: result.map((r) => r._id),
    data: result.map((r) => r.count),
  };
};

// GET /api/admin/reports/:type - Comprehensive MIS Report endpoint
router.get('/reports/:type', requireAuth, adminOnly, async (req, res) => {
  try {
    const { type } = req.params;
    const { from, to } = req.query;

    const validTypes = ['summary', 'users', 'resources', 'projects', 'mentorship', 'connections', 'feedback'];
    if (!validTypes.includes(type)) {
      return res.status(400).json({ message: `Invalid report type. Allowed types: ${validTypes.join(', ')}` });
    }

    const dateFilter = {};
    if (from || to) {
      dateFilter.createdAt = {};
      if (from) {
        const dFrom = new Date(from);
        if (!isNaN(dFrom.getTime())) {
          dFrom.setUTCHours(0, 0, 0, 0);
          dateFilter.createdAt.$gte = dFrom;
        }
      }
      if (to) {
        const dTo = new Date(to);
        if (!isNaN(dTo.getTime())) {
          dTo.setUTCHours(23, 59, 59, 999);
          dateFilter.createdAt.$lte = dTo;
        }
      }
      if (Object.keys(dateFilter.createdAt).length === 0) {
        delete dateFilter.createdAt;
      }
    }

    const generatedAt = new Date().toISOString();
    const range = { from: from || null, to: to || null };

    if (type === 'users') {
      const match = { role: { $ne: 'admin' }, ...dateFilter };
      const [roleCounts, statusCounts, monthlyData, users] = await Promise.all([
        User.aggregate([
          { $match: match },
          { $group: { _id: '$role', count: { $sum: 1 } } },
        ]),
        User.aggregate([
          { $match: match },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        aggregateMonthlyCounts(User, match),
        User.find(match)
          .select('name email role department status createdAt')
          .sort({ createdAt: -1 })
          .limit(5000),
      ]);

      const totalUsers = users.length;
      const approvedCount = statusCounts
        .filter((s) => isApprovedStatus(s._id))
        .reduce((sum, s) => sum + s.count, 0);
      const pendingCount = (statusCounts.find((s) => s._id === 'pending')?.count) || 0;
      const rejectedCount = (statusCounts.find((s) => s._id === 'rejected')?.count) || 0;

      const roleLabels = roleCounts.map((r) => String(r._id || 'unknown').toUpperCase());
      const roleData = roleCounts.map((r) => r.count);
      const statusLabels = statusCounts.map((s) => String(s._id || 'unknown').toUpperCase());
      const statusData = statusCounts.map((s) => s.count);

      return res.json({
        title: 'Users Directory MIS Report',
        generatedAt,
        range,
        kpis: [
          { label: 'Total Registered Members', value: totalUsers },
          { label: 'Approved & Active Members', value: approvedCount },
          { label: 'Pending Approvals', value: pendingCount },
          { label: 'Rejected Registrations', value: rejectedCount },
        ],
        charts: [
          {
            id: 'users-by-role',
            title: 'Members by Academic Role',
            type: 'pie',
            labels: roleLabels.length ? roleLabels : ['No Data'],
            datasets: [
              {
                label: 'Users',
                data: roleData.length ? roleData : [0],
                backgroundColor: ['#0284c7', '#0d9488', '#f59e0b', '#6366f1', '#f43f5e'],
              },
            ],
          },
          {
            id: 'users-by-status',
            title: 'Account Status Breakdown',
            type: 'bar',
            labels: statusLabels.length ? statusLabels : ['No Data'],
            datasets: [
              {
                label: 'Accounts',
                data: statusData.length ? statusData : [0],
                backgroundColor: ['#10b981', '#0284c7', '#f59e0b', '#ef4444'],
              },
            ],
          },
          {
            id: 'users-monthly-registrations',
            title: 'New Registrations per Month',
            type: 'line',
            labels: monthlyData.labels.length ? monthlyData.labels : ['No Data'],
            datasets: [
              {
                label: 'Registrations',
                data: monthlyData.data.length ? monthlyData.data : [0],
                borderColor: '#0284c7',
                backgroundColor: 'rgba(2, 132, 199, 0.15)',
                fill: true,
              },
            ],
          },
        ],
        columns: ['User ID', 'Name', 'Email', 'Role', 'Department', 'Status', 'Registered At'],
        rows: users.map((u) => [
          String(u._id),
          u.name || '',
          u.email || '',
          u.role || '',
          u.department || '',
          u.status || '',
          u.createdAt ? u.createdAt.toISOString().slice(0, 10) : '',
        ]),
      });
    }

    if (type === 'resources') {
      const match = { ...dateFilter };
      const [typeCounts, catCounts, topDownloaded, monthlyData, resources] = await Promise.all([
        Resource.aggregate([
          { $match: match },
          { $group: { _id: '$type', count: { $sum: 1 } } },
        ]),
        Resource.aggregate([
          { $match: match },
          { $group: { _id: '$category', count: { $sum: 1 } } },
        ]),
        Resource.find(match)
          .select('title downloadCount')
          .sort({ downloadCount: -1 })
          .limit(5),
        aggregateMonthlyCounts(Resource, match),
        Resource.find(match)
          .populate('uploadedBy', 'name email')
          .select('title category type downloadCount createdAt uploadedBy')
          .sort({ createdAt: -1 })
          .limit(5000),
      ]);

      const totalResources = resources.length;
      const totalDownloads = resources.reduce((sum, r) => sum + (r.downloadCount || 0), 0);
      const avgDownloads = totalResources ? (totalDownloads / totalResources).toFixed(1) : 0;

      const typeLabels = typeCounts.map((t) => String(t._id || 'other').toUpperCase());
      const typeData = typeCounts.map((t) => t.count);
      const catLabels = catCounts.map((c) => String(c._id || 'General'));
      const catData = catCounts.map((c) => c.count);
      const topLabels = topDownloaded.map((t) => (t.title.length > 20 ? t.title.slice(0, 18) + '...' : t.title));
      const topData = topDownloaded.map((t) => t.downloadCount || 0);

      return res.json({
        title: 'Study Resources MIS Report',
        generatedAt,
        range,
        kpis: [
          { label: 'Total Study Resources', value: totalResources },
          { label: 'Cumulative Downloads', value: totalDownloads },
          { label: 'Average Downloads / File', value: avgDownloads },
          { label: 'Active Categories', value: catCounts.length },
        ],
        charts: [
          {
            id: 'resources-by-type',
            title: 'Resources by File Type',
            type: 'pie',
            labels: typeLabels.length ? typeLabels : ['No Data'],
            datasets: [
              {
                label: 'Files',
                data: typeData.length ? typeData : [0],
                backgroundColor: ['#0284c7', '#0d9488', '#f59e0b', '#8b5cf6', '#64748b'],
              },
            ],
          },
          {
            id: 'resources-by-category',
            title: 'Resources by Academic Category',
            type: 'bar',
            labels: catLabels.length ? catLabels : ['No Data'],
            datasets: [
              {
                label: 'Uploads',
                data: catData.length ? catData : [0],
                backgroundColor: '#0284c7',
              },
            ],
          },
          {
            id: 'resources-top-downloaded',
            title: 'Top 5 Most Downloaded Resources',
            type: 'bar',
            labels: topLabels.length ? topLabels : ['No Data'],
            datasets: [
              {
                label: 'Downloads',
                data: topData.length ? topData : [0],
                backgroundColor: '#10b981',
              },
            ],
          },
          {
            id: 'resources-monthly-uploads',
            title: 'Resource Uploads per Month',
            type: 'line',
            labels: monthlyData.labels.length ? monthlyData.labels : ['No Data'],
            datasets: [
              {
                label: 'Uploads',
                data: monthlyData.data.length ? monthlyData.data : [0],
                borderColor: '#10b981',
                backgroundColor: 'rgba(16, 185, 129, 0.15)',
                fill: true,
              },
            ],
          },
        ],
        columns: ['Resource ID', 'Title', 'Category', 'Type', 'Uploaded By', 'Downloads', 'Created At'],
        rows: resources.map((r) => [
          String(r._id),
          r.title || '',
          r.category || '',
          r.type || '',
          r.uploadedBy?.name || 'Unknown',
          r.downloadCount || 0,
          r.createdAt ? r.createdAt.toISOString().slice(0, 10) : '',
        ]),
      });
    }

    if (type === 'projects') {
      const match = { ...dateFilter };
      const [statusCounts, monthlyData, projects] = await Promise.all([
        Project.aggregate([
          { $match: match },
          { $group: { _id: '$status', count: { $sum: 1 }, avgProgress: { $avg: '$progressPercent' } } },
        ]),
        aggregateMonthlyCounts(Project, match),
        Project.find(match)
          .populate('owner', 'name email')
          .select('title status progressPercent maxMembers dueDate createdAt owner')
          .sort({ createdAt: -1 })
          .limit(5000),
      ]);

      const totalProjects = projects.length;
      const completedCount = (statusCounts.find((s) => s._id === 'completed')?.count) || 0;
      const inProgressCount = (statusCounts.find((s) => s._id === 'in_progress')?.count) || 0;
      const avgProgress = totalProjects
        ? Math.round(projects.reduce((acc, p) => acc + (p.progressPercent || 0), 0) / totalProjects)
        : 0;

      const statusLabels = statusCounts.map((s) => String(s._id || 'other').toUpperCase());
      const statusData = statusCounts.map((s) => s.count);
      const progressData = statusCounts.map((s) => Math.round(s.avgProgress || 0));

      return res.json({
        title: 'Project Registry MIS Report',
        generatedAt,
        range,
        kpis: [
          { label: 'Total Collaborative Projects', value: totalProjects },
          { label: 'Completed Projects', value: completedCount },
          { label: 'In-Progress Projects', value: inProgressCount },
          { label: 'Average Progress %', value: `${avgProgress}%` },
        ],
        charts: [
          {
            id: 'projects-by-status',
            title: 'Projects by Status',
            type: 'pie',
            labels: statusLabels.length ? statusLabels : ['No Data'],
            datasets: [
              {
                label: 'Projects',
                data: statusData.length ? statusData : [0],
                backgroundColor: ['#6366f1', '#0284c7', '#f59e0b', '#10b981'],
              },
            ],
          },
          {
            id: 'projects-avg-progress',
            title: 'Average Progress by Status (%)',
            type: 'bar',
            labels: statusLabels.length ? statusLabels : ['No Data'],
            datasets: [
              {
                label: 'Progress %',
                data: progressData.length ? progressData : [0],
                backgroundColor: '#6366f1',
              },
            ],
          },
          {
            id: 'projects-monthly',
            title: 'Projects Created per Month',
            type: 'line',
            labels: monthlyData.labels.length ? monthlyData.labels : ['No Data'],
            datasets: [
              {
                label: 'Projects',
                data: monthlyData.data.length ? monthlyData.data : [0],
                borderColor: '#6366f1',
                backgroundColor: 'rgba(99, 102, 241, 0.15)',
                fill: true,
              },
            ],
          },
        ],
        columns: ['Project ID', 'Title', 'Status', 'Progress %', 'Owner', 'Max Members', 'Due Date', 'Created At'],
        rows: projects.map((p) => [
          String(p._id),
          p.title || '',
          p.status || '',
          `${p.progressPercent || 0}%`,
          p.owner?.name || 'Unassigned',
          p.maxMembers || 1,
          p.dueDate ? p.dueDate.toISOString().slice(0, 10) : 'N/A',
          p.createdAt ? p.createdAt.toISOString().slice(0, 10) : '',
        ]),
      });
    }

    if (type === 'mentorship') {
      const match = { ...dateFilter };
      const [statusCounts, monthlyData, topMentors, requests] = await Promise.all([
        MentorshipRequest.aggregate([
          { $match: match },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        aggregateMonthlyCounts(MentorshipRequest, match),
        MentorshipRequest.aggregate([
          { $match: { status: 'accepted', ...match } },
          { $group: { _id: '$mentor', acceptedCount: { $sum: 1 } } },
          { $sort: { acceptedCount: -1 } },
          { $limit: 5 },
          {
            $lookup: {
              from: 'users',
              localField: '_id',
              foreignField: '_id',
              as: 'mentorUser',
            },
          },
          { $unwind: { path: '$mentorUser', preserveNullAndEmptyArrays: true } },
        ]),
        MentorshipRequest.find(match)
          .populate('student', 'name email')
          .populate('mentor', 'name email')
          .select('student mentor status createdAt')
          .sort({ createdAt: -1 })
          .limit(5000),
      ]);

      const totalRequests = requests.length;
      const acceptedCount = (statusCounts.find((s) => s._id === 'accepted')?.count) || 0;
      const pendingCount = (statusCounts.find((s) => s._id === 'pending')?.count) || 0;
      const acceptanceRate = totalRequests ? `${Math.round((acceptedCount / totalRequests) * 100)}%` : '0%';

      const statusLabels = statusCounts.map((s) => String(s._id || 'unknown').toUpperCase());
      const statusData = statusCounts.map((s) => s.count);
      const mentorLabels = topMentors.map((m) => m.mentorUser?.name || 'Faculty/Alumni');
      const mentorData = topMentors.map((m) => m.acceptedCount);

      return res.json({
        title: 'Mentorship Activity MIS Report',
        generatedAt,
        range,
        kpis: [
          { label: 'Total Mentorship Requests', value: totalRequests },
          { label: 'Accepted Mentorships', value: acceptedCount },
          { label: 'Pending Requests', value: pendingCount },
          { label: 'Acceptance Rate', value: acceptanceRate },
        ],
        charts: [
          {
            id: 'mentorship-by-status',
            title: 'Requests by Status',
            type: 'pie',
            labels: statusLabels.length ? statusLabels : ['No Data'],
            datasets: [
              {
                label: 'Requests',
                data: statusData.length ? statusData : [0],
                backgroundColor: ['#f59e0b', '#10b981', '#ef4444'],
              },
            ],
          },
          {
            id: 'mentorship-monthly',
            title: 'Mentorship Requests per Month',
            type: 'line',
            labels: monthlyData.labels.length ? monthlyData.labels : ['No Data'],
            datasets: [
              {
                label: 'Requests',
                data: monthlyData.data.length ? monthlyData.data : [0],
                borderColor: '#f59e0b',
                backgroundColor: 'rgba(245, 158, 11, 0.15)',
                fill: true,
              },
            ],
          },
          {
            id: 'mentorship-top-mentors',
            title: 'Top 5 Mentors by Accepted Requests',
            type: 'bar',
            labels: mentorLabels.length ? mentorLabels : ['No Data'],
            datasets: [
              {
                label: 'Accepted Mentees',
                data: mentorData.length ? mentorData : [0],
                backgroundColor: '#0d9488',
              },
            ],
          },
        ],
        columns: ['Request ID', 'Student Name', 'Student Email', 'Mentor Name', 'Mentor Email', 'Status', 'Created At'],
        rows: requests.map((m) => [
          String(m._id),
          m.student?.name || 'N/A',
          m.student?.email || 'N/A',
          m.mentor?.name || 'N/A',
          m.mentor?.email || 'N/A',
          m.status || '',
          m.createdAt ? m.createdAt.toISOString().slice(0, 10) : '',
        ]),
      });
    }

    if (type === 'connections') {
      const match = { ...dateFilter };
      const [statusCounts, monthlyData, connections] = await Promise.all([
        Connection.aggregate([
          { $match: match },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        aggregateMonthlyCounts(Connection, match),
        Connection.find(match)
          .populate('requester', 'name email')
          .populate('recipient', 'name email')
          .select('requester recipient status createdAt')
          .sort({ createdAt: -1 })
          .limit(5000),
      ]);

      const totalConnections = connections.length;
      const acceptedCount = (statusCounts.find((s) => s._id === 'accepted')?.count) || 0;
      const pendingCount = (statusCounts.find((s) => s._id === 'pending')?.count) || 0;
      const acceptanceRate = totalConnections ? `${Math.round((acceptedCount / totalConnections) * 100)}%` : '0%';

      const statusLabels = statusCounts.map((s) => String(s._id || 'unknown').toUpperCase());
      const statusData = statusCounts.map((s) => s.count);

      return res.json({
        title: 'Connections Network MIS Report',
        generatedAt,
        range,
        kpis: [
          { label: 'Total Connection Requests', value: totalConnections },
          { label: 'Active Connections', value: acceptedCount },
          { label: 'Pending Invitations', value: pendingCount },
          { label: 'Connection Rate', value: acceptanceRate },
        ],
        charts: [
          {
            id: 'connections-by-status',
            title: 'Connections by Status',
            type: 'pie',
            labels: statusLabels.length ? statusLabels : ['No Data'],
            datasets: [
              {
                label: 'Connections',
                data: statusData.length ? statusData : [0],
                backgroundColor: ['#0d9488', '#0284c7', '#ef4444'],
              },
            ],
          },
          {
            id: 'connections-monthly',
            title: 'Connections Created per Month',
            type: 'line',
            labels: monthlyData.labels.length ? monthlyData.labels : ['No Data'],
            datasets: [
              {
                label: 'Requests',
                data: monthlyData.data.length ? monthlyData.data : [0],
                borderColor: '#0d9488',
                backgroundColor: 'rgba(13, 148, 136, 0.15)',
                fill: true,
              },
            ],
          },
        ],
        columns: ['Connection ID', 'Requester Name', 'Requester Email', 'Recipient Name', 'Recipient Email', 'Status', 'Created At'],
        rows: connections.map((c) => [
          String(c._id),
          c.requester?.name || 'N/A',
          c.requester?.email || 'N/A',
          c.recipient?.name || 'N/A',
          c.recipient?.email || 'N/A',
          c.status || '',
          c.createdAt ? c.createdAt.toISOString().slice(0, 10) : '',
        ]),
      });
    }

    if (type === 'feedback') {
      const match = { ...dateFilter };
      const [catCounts, statusCounts, monthlyData, feedbacks] = await Promise.all([
        Feedback.aggregate([
          { $match: match },
          { $group: { _id: '$category', count: { $sum: 1 }, avgRating: { $avg: '$rating' } } },
        ]),
        Feedback.aggregate([
          { $match: match },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        aggregateMonthlyCounts(Feedback, match),
        Feedback.find(match)
          .populate('user', 'name email')
          .select('user category subject rating status createdAt')
          .sort({ createdAt: -1 })
          .limit(5000),
      ]);

      const totalFeedback = feedbacks.length;
      const reviewedCount = (statusCounts.find((s) => s._id === 'reviewed')?.count) || 0;
      const inProgressCount = (statusCounts.find((s) => s._id === 'in_progress')?.count) || 0;
      const avgRating = totalFeedback
        ? (feedbacks.reduce((acc, f) => acc + (f.rating || 0), 0) / totalFeedback).toFixed(2)
        : '0.00';

      const catLabels = catCounts.map((c) => String(c._id || 'other').toUpperCase());
      const catData = catCounts.map((c) => c.count);
      const catRatingData = catCounts.map((c) => Number((c.avgRating || 0).toFixed(1)));
      const statusLabels = statusCounts.map((s) => String(s._id || 'other').toUpperCase());
      const statusData = statusCounts.map((s) => s.count);

      return res.json({
        title: 'Feedback & Evaluations MIS Report',
        generatedAt,
        range,
        kpis: [
          { label: 'Total Feedback Submissions', value: totalFeedback },
          { label: 'Reviewed Feedback', value: reviewedCount },
          { label: 'In-Progress Triage', value: inProgressCount },
          { label: 'Overall Average Rating', value: `${avgRating} / 5` },
        ],
        charts: [
          {
            id: 'feedback-by-category',
            title: 'Submissions by Category',
            type: 'bar',
            labels: catLabels.length ? catLabels : ['No Data'],
            datasets: [
              {
                label: 'Feedback Count',
                data: catData.length ? catData : [0],
                backgroundColor: '#f43f5e',
              },
            ],
          },
          {
            id: 'feedback-by-status',
            title: 'Triage Status Ratio',
            type: 'pie',
            labels: statusLabels.length ? statusLabels : ['No Data'],
            datasets: [
              {
                label: 'Status',
                data: statusData.length ? statusData : [0],
                backgroundColor: ['#64748b', '#f59e0b', '#10b981'],
              },
            ],
          },
          {
            id: 'feedback-avg-rating',
            title: 'Average Rating per Category (out of 5)',
            type: 'bar',
            labels: catLabels.length ? catLabels : ['No Data'],
            datasets: [
              {
                label: 'Rating',
                data: catRatingData.length ? catRatingData : [0],
                backgroundColor: '#f59e0b',
              },
            ],
          },
          {
            id: 'feedback-monthly',
            title: 'Feedback Submissions per Month',
            type: 'line',
            labels: monthlyData.labels.length ? monthlyData.labels : ['No Data'],
            datasets: [
              {
                label: 'Submissions',
                data: monthlyData.data.length ? monthlyData.data : [0],
                borderColor: '#f43f5e',
                backgroundColor: 'rgba(244, 63, 94, 0.15)',
                fill: true,
              },
            ],
          },
        ],
        columns: ['Feedback ID', 'User Name', 'User Email', 'Category', 'Subject', 'Rating', 'Status', 'Created At'],
        rows: feedbacks.map((f) => [
          String(f._id),
          f.user?.name || 'Anonymous',
          f.user?.email || 'N/A',
          f.category || '',
          f.subject || '',
          f.rating || 0,
          f.status || '',
          f.createdAt ? f.createdAt.toISOString().slice(0, 10) : '',
        ]),
      });
    }

    // Default: summary
    const [uCount, rCount, pCount, mCount, cCount, fCount, uMonth, rMonth, pMonth] = await Promise.all([
      User.countDocuments({ role: { $ne: 'admin' }, ...dateFilter }),
      Resource.countDocuments(dateFilter),
      Project.countDocuments(dateFilter),
      MentorshipRequest.countDocuments({ status: 'accepted', ...dateFilter }),
      Connection.countDocuments({ status: 'accepted', ...dateFilter }),
      Feedback.countDocuments(dateFilter),
      aggregateMonthlyCounts(User, { role: { $ne: 'admin' }, ...dateFilter }),
      aggregateMonthlyCounts(Resource, dateFilter),
      aggregateMonthlyCounts(Project, dateFilter),
    ]);

    const allMonths = Array.from(new Set([...uMonth.labels, ...rMonth.labels, ...pMonth.labels])).sort();
    const uMap = Object.fromEntries(uMonth.labels.map((l, i) => [l, uMonth.data[i]]));
    const rMap = Object.fromEntries(rMonth.labels.map((l, i) => [l, rMonth.data[i]]));
    const pMap = Object.fromEntries(pMonth.labels.map((l, i) => [l, pMonth.data[i]]));

    return res.json({
      title: 'Platform Summary MIS Report',
      generatedAt,
      range,
      kpis: [
        { label: 'Total Registered Members', value: uCount },
        { label: 'Active Projects', value: pCount },
        { label: 'Study Resources Shared', value: rCount },
        { label: 'Accepted Mentorships', value: mCount },
        { label: 'Active Connections', value: cCount },
        { label: 'Feedback Submissions', value: fCount },
      ],
      charts: [
        {
          id: 'summary-monthly-growth',
          title: 'Monthly Platform Growth (Users, Resources, Projects)',
          type: 'line',
          labels: allMonths.length ? allMonths : ['No Data'],
          datasets: [
            {
              label: 'New Users',
              data: allMonths.map((m) => uMap[m] || 0),
              borderColor: '#0284c7',
              backgroundColor: 'rgba(2, 132, 199, 0.1)',
            },
            {
              label: 'Resources Uploaded',
              data: allMonths.map((m) => rMap[m] || 0),
              borderColor: '#10b981',
              backgroundColor: 'rgba(16, 185, 129, 0.1)',
            },
            {
              label: 'Projects Created',
              data: allMonths.map((m) => pMap[m] || 0),
              borderColor: '#6366f1',
              backgroundColor: 'rgba(99, 102, 241, 0.1)',
            },
          ],
        },
        {
          id: 'summary-module-totals',
          title: 'Total Volume by Academic Module',
          type: 'bar',
          labels: ['Users', 'Projects', 'Resources', 'Mentorships', 'Connections', 'Feedback'],
          datasets: [
            {
              label: 'Total Records',
              data: [uCount, pCount, rCount, mCount, cCount, fCount],
              backgroundColor: ['#0284c7', '#6366f1', '#10b981', '#f59e0b', '#0d9488', '#f43f5e'],
            },
          ],
        },
      ],
      columns: ['Module Name', 'Total Volume', 'Primary Status', 'Institutional Scope'],
      rows: [
        ['Users Directory', uCount, 'Approved / Active Members', 'GLS Campus Members'],
        ['Projects Registry', pCount, 'Collaborative Capstones', 'Student & Mentor Teams'],
        ['Study Resources', rCount, 'Verified Files', 'PDF / Document / Media'],
        ['Mentorship Network', mCount, 'Accepted Mentorships', 'Faculty & Alumni Guidance'],
        ['Connections Network', cCount, 'Accepted Connections', 'Peer Networking'],
        ['Feedback & Evaluations', fCount, 'Student Reviews', 'Triage System'],
      ],
    });
  } catch (err) {
    console.error('MIS Report endpoint error:', err);
    return res.status(500).json({ message: 'Failed to generate MIS report', error: err.message });
  }
});

module.exports = router;
