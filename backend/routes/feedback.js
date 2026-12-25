const express = require('express');
const Feedback = require('../models/Feedback');
const Notification = require('../models/Notification');
const { requireAuth } = require('../middleware/auth');
const { adminOnly } = require('../middleware/roleCheck');

const router = express.Router();

// GET /api/feedback/my - User contribution stats and past submissions
router.get('/my', requireAuth, async (req, res) => {
  try {
    const userId = req.user._id;

    const feedbacks = await Feedback.find({ user: userId }).sort({ createdAt: -1 });

    const total = feedbacks.length;
    const reviewedCount = feedbacks.filter((f) => f.status === 'reviewed').length;
    const inProgressCount = feedbacks.filter((f) => f.status === 'in_progress').length;
    const submittedCount = feedbacks.filter((f) => f.status === 'submitted').length;

    return res.json({
      feedbacks,
      stats: {
        total,
        reviewedCount,
        inProgressCount,
        submittedCount,
      },
    });
  } catch (err) {
    console.error('Error fetching user feedback:', err);
    return res.status(500).json({ message: 'Failed to fetch feedback history', error: err.message });
  }
});

// POST /api/feedback - Submit new feedback
router.post('/', requireAuth, async (req, res) => {
  try {
    const { category, subject, rating, message } = req.body;

    if (!category || !subject || !rating || !message) {
      return res.status(400).json({ message: 'All feedback fields are required.' });
    }

    const validCategories = ['course', 'faculty', 'infrastructure', 'administration', 'other'];
    if (!validCategories.includes(category.toLowerCase())) {
      return res.status(400).json({ message: 'Invalid category specified.' });
    }

    const parsedRating = parseInt(rating, 10);
    if (isNaN(parsedRating) || parsedRating < 1 || parsedRating > 5) {
      return res.status(400).json({ message: 'Rating must be an integer between 1 and 5.' });
    }

    const feedback = await Feedback.create({
      user: req.user._id,
      category: category.toLowerCase(),
      subject: subject.trim(),
      rating: parsedRating,
      message: message.trim(),
      status: 'submitted',
    });

    return res.status(201).json({
      message: 'Thank you! Your feedback has been submitted.',
      feedback,
    });
  } catch (err) {
    console.error('Submit feedback error:', err);
    return res.status(500).json({ message: 'Failed to submit feedback', error: err.message });
  }
});

// GET /api/feedback/admin - View all feedback (Admin only)
router.get('/admin', requireAuth, adminOnly, async (req, res) => {
  try {
    const { status, category } = req.query;
    const filter = {};

    if (status && status !== 'all') {
      filter.status = status;
    }

    if (category && category !== 'all') {
      filter.category = category;
    }

    const feedbacks = await Feedback.find(filter)
      .populate('user', 'name email department role avatarUrl')
      .sort({ createdAt: -1 });

    return res.json({ feedbacks });
  } catch (err) {
    console.error('Admin feedback list error:', err);
    return res.status(500).json({ message: 'Failed to fetch feedbacks for admin', error: err.message });
  }
});

// Handler for feedback review status updates (Admin only)
const updateFeedbackStatusHandler = async (req, res) => {
  try {
    const { status } = req.body;

    if (!['submitted', 'in_progress', 'reviewed'].includes(status)) {
      return res.status(400).json({ message: 'Invalid feedback status.' });
    }

    const feedback = await Feedback.findById(req.params.id);
    if (!feedback) {
      return res.status(404).json({ message: 'Feedback entry not found' });
    }

    feedback.status = status;
    await feedback.save();

    if (status === 'reviewed' && feedback.user) {
      try {
        await Notification.create({
          user: feedback.user,
          type: 'feedback_reviewed',
          message: `Your feedback on "${feedback.subject}" has been reviewed by administration.`,
          link: '/feedback',
        });
      } catch (notifErr) {
        console.warn('Could not dispatch notification for reviewed feedback:', notifErr.message);
      }
    }

    const populatedFeedback = await Feedback.findById(feedback._id)
      .populate('user', 'name email department role avatarUrl');

    return res.json({
      message: `Feedback status updated to ${status}.`,
      feedback: populatedFeedback || feedback,
    });
  } catch (err) {
    console.error('Error updating feedback status:', err);
    return res.status(500).json({ message: 'Failed to update feedback status', error: err.message });
  }
};

router.put('/admin/:id/status', requireAuth, adminOnly, updateFeedbackStatusHandler);
router.patch('/admin/:id/status', requireAuth, adminOnly, updateFeedbackStatusHandler);
router.put('/:id/status', requireAuth, adminOnly, updateFeedbackStatusHandler);
router.patch('/:id/status', requireAuth, adminOnly, updateFeedbackStatusHandler);

module.exports = router;
