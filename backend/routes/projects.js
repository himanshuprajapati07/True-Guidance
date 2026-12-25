const express = require('express');
const Project = require('../models/Project');
const Notification = require('../models/Notification');
const { requireAuth } = require('../middleware/auth');
const { studentOnly } = require('../middleware/roleCheck');
const { escapeRegex } = require('../utils/regex');

const router = express.Router();

// GET /api/projects - List projects with optional filter
router.get('/', requireAuth, async (req, res) => {
  try {
    const { tab, search, tag } = req.query;
    const filter = {};

    if (tab === 'my') {
      filter.$or = [{ owner: req.user._id }, { members: req.user._id }];
    } else if (tab === 'in_progress') {
      filter.status = 'in_progress';
    } else if (tab === 'completed') {
      filter.status = 'completed';
    } else if (tab === 'open') {
      filter.status = 'open';
    }

    if (tag) {
      filter.tags = { $in: [new RegExp(escapeRegex(tag), 'i')] };
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { title: rx },
        { description: rx },
        { tags: { $in: [rx] } },
      ];
    }

    const projects = await Project.find(filter)
      .populate('owner', 'name email department role avatarUrl')
      .populate('members', 'name email department role avatarUrl')
      .sort({ createdAt: -1 });

    return res.json({ projects });
  } catch (err) {
    console.error('Error fetching projects:', err);
    return res.status(500).json({ message: 'Failed to fetch projects', error: err.message });
  }
});

// GET /api/projects/:id - Project details
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate('owner', 'name email department role avatarUrl')
      .populate('members', 'name email department role avatarUrl');

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    return res.json({ project });
  } catch (err) {
    return res.status(500).json({ message: 'Error fetching project details', error: err.message });
  }
});

// POST /api/projects - Create project (Any role)
router.post('/', requireAuth, async (req, res) => {
  try {
    const { title, description, tags, requirements, maxMembers, dueDate } = req.body;

    if (!title || !description) {
      return res.status(400).json({ message: 'Project title and description are required.' });
    }

    const tagsArray = Array.isArray(tags)
      ? tags
      : typeof tags === 'string'
      ? tags.split(',').map((t) => t.trim()).filter(Boolean)
      : [];

    const project = await Project.create({
      title: title.trim(),
      description: description.trim(),
      tags: tagsArray,
      requirements: requirements ? requirements.trim() : '',
      dueDate: dueDate ? new Date(dueDate) : null,
      maxMembers: maxMembers ? parseInt(maxMembers, 10) : 4,
      status: 'open',
      progressPercent: 0,
      owner: req.user._id,
      members: [req.user._id],
    });

    const populated = await Project.findById(project._id)
      .populate('owner', 'name email department role avatarUrl')
      .populate('members', 'name email department role avatarUrl');

    return res.status(201).json({
      message: 'Project created successfully.',
      project: populated,
    });
  } catch (err) {
    console.error('Create project error:', err);
    return res.status(500).json({ message: 'Failed to create project', error: err.message });
  }
});

// POST /api/projects/:id/join - Join project (STUDENTS ONLY)
router.post('/:id/join', requireAuth, studentOnly, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if already member
    const alreadyMember = project.members.some(
      (m) => m.toString() === req.user._id.toString()
    );
    if (alreadyMember) {
      return res.status(400).json({ message: 'You are already a member of this project.' });
    }

    // Check max members
    if (project.members.length >= project.maxMembers) {
      return res.status(400).json({ message: 'Project has reached its maximum member capacity.' });
    }

    project.members.push(req.user._id);

    // If project capacity is reached, automatically mark as in_progress if currently open
    if (project.members.length >= project.maxMembers && project.status === 'open') {
      project.status = 'in_progress';
    }

    await project.save();

    // Notify project owner
    if (project.owner.toString() !== req.user._id.toString()) {
      await Notification.create({
        user: project.owner,
        type: 'project_invite',
        message: `${req.user.name} joined your project: "${project.title}"`,
        link: '/projects',
      });
    }

    const populated = await Project.findById(project._id)
      .populate('owner', 'name email department role avatarUrl')
      .populate('members', 'name email department role avatarUrl');

    return res.json({
      message: 'Successfully joined the project!',
      project: populated,
    });
  } catch (err) {
    console.error('Join project error:', err);
    return res.status(500).json({ message: 'Failed to join project', error: err.message });
  }
});

// PUT /api/projects/:id - Update status / progress % (Owner or Admin only)
router.put('/:id', requireAuth, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    if (project.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Permission denied. Only the project owner can edit this.' });
    }

    const { status, progressPercent, title, description, requirements, dueDate } = req.body;

    if (status && ['planning', 'open', 'in_progress', 'completed'].includes(status)) {
      project.status = status;
    }

    if (progressPercent !== undefined) {
      const parsed = parseInt(progressPercent, 10);
      if (!isNaN(parsed) && parsed >= 0 && parsed <= 100) {
        project.progressPercent = parsed;
        if (parsed === 100) {
          project.status = 'completed';
        }
      }
    }

    if (title) project.title = title.trim();
    if (description) project.description = description.trim();
    if (requirements !== undefined) project.requirements = requirements.trim();
    if (dueDate) project.dueDate = new Date(dueDate);

    await project.save();

    const populated = await Project.findById(project._id)
      .populate('owner', 'name email department role avatarUrl')
      .populate('members', 'name email department role avatarUrl');

    return res.json({
      message: 'Project updated successfully.',
      project: populated,
    });
  } catch (err) {
    console.error('Update project error:', err);
    return res.status(500).json({ message: 'Failed to update project', error: err.message });
  }
});

module.exports = router;
