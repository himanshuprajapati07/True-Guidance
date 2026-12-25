const express = require('express');
const Connection = require('../models/Connection');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');
const { APPROVED_STATUSES } = require('../utils/userStatus');

const router = express.Router();

// GET /api/connections - Retrieve all connections categorization for current user
router.get('/', requireAuth, async (req, res) => {
  try {
    const currentUserId = req.user._id;

    // Accepted connections
    const accepted = await Connection.find({
      $or: [
        { requester: currentUserId, status: 'accepted' },
        { recipient: currentUserId, status: 'accepted' },
      ],
    })
      .populate('requester', 'name email department role avatarUrl bio isOnline lastSeen')
      .populate('recipient', 'name email department role avatarUrl bio isOnline lastSeen')
      .sort({ updatedAt: -1 });

    // Incoming pending requests
    const incoming = await Connection.find({
      recipient: currentUserId,
      status: 'pending',
    })
      .populate('requester', 'name email department role avatarUrl bio')
      .sort({ createdAt: -1 });

    // Outgoing pending requests sent by user
    const sent = await Connection.find({
      requester: currentUserId,
      status: 'pending',
    })
      .populate('recipient', 'name email department role avatarUrl bio')
      .sort({ createdAt: -1 });

    // Format accepted connections to expose the other user cleanly
    const myConnections = accepted.map((conn) => {
      const otherUser =
        conn.requester._id.toString() === currentUserId.toString()
          ? conn.recipient
          : conn.requester;
      return {
        connectionId: conn._id,
        user: otherUser,
        connectedSince: conn.updatedAt,
      };
    });

    return res.json({
      myConnections,
      incomingRequests: incoming,
      sentRequests: sent,
      counts: {
        connections: myConnections.length,
        incoming: incoming.length,
        sent: sent.length,
      },
    });
  } catch (err) {
    console.error('Error fetching connections:', err);
    return res.status(500).json({ message: 'Failed to fetch connections', error: err.message });
  }
});

// POST /api/connections/request/:recipientId - Send connection request
router.post('/request/:recipientId', requireAuth, async (req, res) => {
  try {
    const requesterId = req.user._id;
    const { recipientId } = req.params;

    if (requesterId.toString() === recipientId) {
      return res.status(400).json({ message: 'Cannot connect with yourself.' });
    }

    const recipientUser = await User.findOne({
      _id: recipientId,
      status: { $in: APPROVED_STATUSES },
    });
    if (!recipientUser) {
      return res.status(404).json({ message: 'Recipient user not found or unavailable.' });
    }

    const existing = await Connection.findOne({
      $or: [
        { requester: requesterId, recipient: recipientId },
        { requester: recipientId, recipient: requesterId },
      ],
    });

    if (existing) {
      if (existing.status === 'accepted') {
        return res.status(400).json({ message: 'You are already connected.' });
      }
      if (existing.status === 'pending') {
        return res.status(400).json({ message: 'A connection request is already pending.' });
      }
      // If declined previously, reactivate as pending
      existing.requester = requesterId;
      existing.recipient = recipientId;
      existing.status = 'pending';
      await existing.save();

      await Notification.create({
        user: recipientId,
        type: 'connection_request',
        message: `${req.user.name} sent you a connection request.`,
        link: '/connections',
      });

      return res.json({ message: 'Connection request sent successfully.', connection: existing });
    }

    const newConnection = await Connection.create({
      requester: requesterId,
      recipient: recipientId,
      status: 'pending',
    });

    await Notification.create({
      user: recipientId,
      type: 'connection_request',
      message: `${req.user.name} sent you a connection request.`,
      link: '/connections',
    });

    return res.status(201).json({
      message: 'Connection request sent successfully.',
      connection: newConnection,
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ message: 'A connection request already exists between you.' });
    }
    console.error('Error sending connection request:', err);
    return res.status(500).json({ message: 'Failed to send connection request', error: err.message });
  }
});

// PUT /api/connections/:connectionId/accept - Accept connection
router.put('/:connectionId/accept', requireAuth, async (req, res) => {
  try {
    const connection = await Connection.findOne({
      _id: req.params.connectionId,
      recipient: req.user._id,
      status: 'pending',
    }).populate('requester', 'name');

    if (!connection) {
      return res.status(404).json({ message: 'Pending connection request not found.' });
    }

    connection.status = 'accepted';
    await connection.save();

    await Notification.create({
      user: connection.requester._id,
      type: 'connection_request',
      message: `${req.user.name} accepted your connection request. You can now chat!`,
      link: '/chat',
    });

    return res.json({ message: 'Connection request accepted.', connection });
  } catch (err) {
    console.error('Error accepting connection:', err);
    return res.status(500).json({ message: 'Failed to accept connection', error: err.message });
  }
});

// PUT /api/connections/:connectionId/decline - Decline connection
router.put('/:connectionId/decline', requireAuth, async (req, res) => {
  try {
    const connection = await Connection.findOne({
      _id: req.params.connectionId,
      recipient: req.user._id,
      status: 'pending',
    });

    if (!connection) {
      return res.status(404).json({ message: 'Pending connection request not found.' });
    }

    connection.status = 'declined';
    await connection.save();

    return res.json({ message: 'Connection request declined.', connection });
  } catch (err) {
    console.error('Error declining connection:', err);
    return res.status(500).json({ message: 'Failed to decline connection', error: err.message });
  }
});

// DELETE /api/connections/:connectionId - Disconnect / Remove connection
router.delete('/:connectionId', requireAuth, async (req, res) => {
  try {
    const connection = await Connection.findOneAndDelete({
      _id: req.params.connectionId,
      $or: [{ requester: req.user._id }, { recipient: req.user._id }],
    });

    if (!connection) {
      return res.status(404).json({ message: 'Connection not found.' });
    }

    return res.json({ message: 'Connection removed successfully.' });
  } catch (err) {
    console.error('Error removing connection:', err);
    return res.status(500).json({ message: 'Failed to remove connection', error: err.message });
  }
});

// GET /api/connections/status/:userId - Check connection status
router.get('/status/:userId', requireAuth, async (req, res) => {
  try {
    const targetUserId = req.params.userId;
    const currentUserId = req.user._id;

    if (currentUserId.toString() === targetUserId) {
      return res.json({ status: 'self' });
    }

    const conn = await Connection.findOne({
      $or: [
        { requester: currentUserId, recipient: targetUserId },
        { requester: targetUserId, recipient: currentUserId },
      ],
    });

    if (!conn) {
      return res.json({ status: 'none' });
    }

    return res.json({
      status: conn.status,
      isRequester: conn.requester.toString() === currentUserId.toString(),
      connectionId: conn._id,
    });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to check status', error: err.message });
  }
});

module.exports = router;
