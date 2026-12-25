const express = require('express');
const MentorshipRequest = require('../models/MentorshipRequest');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { requireAuth } = require('../middleware/auth');
const { facultyOrAlumni, studentOnly } = require('../middleware/roleCheck');
const { APPROVED_STATUSES } = require('../utils/userStatus');
const { escapeRegex } = require('../utils/regex');

const router = express.Router();

// GET /api/mentorship/mentors - Directory of faculty and alumni mentors
router.get('/mentors', requireAuth, async (req, res) => {
  try {
    const { search, role, availability, expertise } = req.query;

    const filter = {
      _id: { $ne: req.user._id },
      role: { $in: ['faculty', 'alumni'] },
      status: { $in: APPROVED_STATUSES },
    };

    if (role && ['faculty', 'alumni'].includes(role)) {
      filter.role = role;
    }

    if (availability && ['Available', 'Busy'].includes(availability)) {
      filter.availability = availability;
    }

    if (expertise) {
      filter.expertise = { $in: [new RegExp(escapeRegex(expertise), 'i')] };
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { name: rx },
        { department: rx },
        { bio: rx },
        { expertise: { $in: [rx] } },
      ];
    }

    const selectFields = req.user.role === 'admin' ? '-passwordHash' : '-passwordHash -collegeIdCardUrl';
    const mentors = await User.find(filter).select(selectFields).sort({ rating: -1, name: 1 });

    // Find any existing requests the current student has sent
    const myRequests = await MentorshipRequest.find({ student: req.user._id });
    const requestStatusMap = {};
    myRequests.forEach((r) => {
      requestStatusMap[r.mentor.toString()] = {
        requestId: r._id,
        status: r.status,
      };
    });

    return res.json({ mentors, myRequests: requestStatusMap });
  } catch (err) {
    console.error('Error fetching mentors:', err);
    return res.status(500).json({ message: 'Failed to fetch mentors', error: err.message });
  }
});

// POST /api/mentorship/request/:mentorId - Submit mentorship request (Students & Faculty)
router.post('/request/:mentorId', requireAuth, async (req, res) => {
  try {
    const studentId = req.user._id;
    const { mentorId } = req.params;
    const { message } = req.body;

    const mentor = await User.findOne({
      _id: mentorId,
      role: { $in: ['faculty', 'alumni'] },
      status: { $in: APPROVED_STATUSES },
    });

    if (!mentor) {
      return res.status(404).json({ message: 'Mentor not found or unavailable.' });
    }

    const existing = await MentorshipRequest.findOne({
      student: studentId,
      mentor: mentorId,
    });

    if (existing) {
      if (existing.status === 'accepted') {
        return res.status(400).json({ message: 'You are already in an active mentorship.' });
      }
      if (existing.status === 'pending') {
        return res.status(400).json({ message: 'A mentorship request is already pending.' });
      }
      // Re-apply if previously declined
      existing.status = 'pending';
      existing.message = message || existing.message;
      await existing.save();

      await Notification.create({
        user: mentorId,
        type: 'mentorship_request',
        message: `${req.user.name} submitted a mentorship request.`,
        link: '/mentorship',
      });

      return res.json({ message: 'Mentorship request submitted successfully.', request: existing });
    }

    const newRequest = await MentorshipRequest.create({
      student: studentId,
      mentor: mentorId,
      message: message || '',
      status: 'pending',
    });

    await Notification.create({
      user: mentorId,
      type: 'mentorship_request',
      message: `${req.user.name} submitted a mentorship request: "${message ? message.slice(0, 50) + '...' : ''}"`,
      link: '/mentorship',
    });

    return res.status(201).json({
      message: 'Mentorship request sent successfully.',
      request: newRequest,
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ message: 'A mentorship request already exists for this mentor.' });
    }
    console.error('Error submitting mentorship request:', err);
    return res.status(500).json({ message: 'Failed to submit mentorship request', error: err.message });
  }
});

// GET /api/mentorship/my-mentors - Connected mentorship pairs
router.get('/my-mentors', requireAuth, async (req, res) => {
  try {
    const isStudent = req.user.role === 'student';

    const query = {
      status: 'accepted',
      ...(isStudent ? { student: req.user._id } : { mentor: req.user._id }),
    };

    const mentorships = await MentorshipRequest.find(query)
      .populate(isStudent ? 'mentor' : 'student', 'name email department role avatarUrl bio expertise rating location isOnline')
      .sort({ updatedAt: -1 });

    return res.json({ mentorships });
  } catch (err) {
    console.error('Error fetching my mentors:', err);
    return res.status(500).json({ message: 'Failed to fetch mentors', error: err.message });
  }
});

// GET /api/mentorship/requests - Faculty/Alumni view of incoming & historical requests
router.get('/requests', requireAuth, facultyOrAlumni, async (req, res) => {
  try {
    const pending = await MentorshipRequest.find({
      mentor: req.user._id,
      status: 'pending',
    })
      .populate('student', 'name email department role avatarUrl bio')
      .sort({ createdAt: -1 });

    const history = await MentorshipRequest.find({
      mentor: req.user._id,
      status: { $in: ['accepted', 'declined'] },
    })
      .populate('student', 'name email department role avatarUrl bio')
      .sort({ updatedAt: -1 });

    return res.json({ pending, history });
  } catch (err) {
    console.error('Error fetching mentorship requests:', err);
    return res.status(500).json({ message: 'Failed to fetch requests', error: err.message });
  }
});

// PUT /api/mentorship/requests/:requestId/accept - Accept mentorship
router.put('/requests/:requestId/accept', requireAuth, facultyOrAlumni, async (req, res) => {
  try {
    const request = await MentorshipRequest.findOne({
      _id: req.params.requestId,
      mentor: req.user._id,
      status: 'pending',
    }).populate('student', 'name');

    if (!request) {
      return res.status(404).json({ message: 'Pending mentorship request not found.' });
    }

    request.status = 'accepted';
    await request.save();

    await Notification.create({
      user: request.student._id,
      type: 'mentorship_request',
      message: `Congratulations! ${req.user.name} accepted your mentorship request. You can now chat!`,
      link: '/chat',
    });

    return res.json({ message: 'Mentorship request accepted.', request });
  } catch (err) {
    console.error('Error accepting mentorship:', err);
    return res.status(500).json({ message: 'Failed to accept mentorship', error: err.message });
  }
});

// PUT /api/mentorship/requests/:requestId/decline - Decline mentorship
router.put('/requests/:requestId/decline', requireAuth, facultyOrAlumni, async (req, res) => {
  try {
    const request = await MentorshipRequest.findOne({
      _id: req.params.requestId,
      mentor: req.user._id,
      status: 'pending',
    }).populate('student', 'name');

    if (!request) {
      return res.status(404).json({ message: 'Pending mentorship request not found.' });
    }

    request.status = 'declined';
    await request.save();

    await Notification.create({
      user: request.student._id,
      type: 'mentorship_request',
      message: `${req.user.name} was unable to accept your mentorship request at this time.`,
      link: '/mentorship',
    });

    return res.json({ message: 'Mentorship request declined.', request });
  } catch (err) {
    console.error('Error declining mentorship:', err);
    return res.status(500).json({ message: 'Failed to decline mentorship', error: err.message });
  }
});

module.exports = router;
