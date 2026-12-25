
const express = require('express');
const Message = require('../models/Message');
const Connection = require('../models/Connection');
const MentorshipRequest = require('../models/MentorshipRequest');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');
const { als } = require('../demo/context');
const { APPROVED_STATUSES } = require('../utils/userStatus');

const router = express.Router();

// Generate a unique conversation ID for two users
const getConversationId = (uid1, uid2) => {
  return [uid1.toString(), uid2.toString()]
    .sort()
    .join('_');
};

// Check whether two users are authorized to chat
const checkChatPermission = async (user1Id, user2Id) => {
  if (!user1Id || !user2Id) return false;

  if (user1Id.toString() === user2Id.toString()) {
    return false;
  }

  const [u1, u2] = await Promise.all([
    User.findById(user1Id).select('role status'),
    User.findById(user2Id).select('role status'),
  ]);

  if (
    !u1 ||
    !u2 ||
    !APPROVED_STATUSES.includes(u1.status) ||
    !APPROVED_STATUSES.includes(u2.status)
  ) {
    return false;
  }

  // Admin can communicate with any approved user.
  // Approved users can also communicate with Admin.
  if (u1.role === 'admin' || u2.role === 'admin') {
    return true;
  }

  // Check accepted connection
  const conn = await Connection.findOne({
    $or: [
      {
        requester: user1Id,
        recipient: user2Id,
        status: 'accepted',
      },
      {
        requester: user2Id,
        recipient: user1Id,
        status: 'accepted',
      },
    ],
  });

  if (conn) return true;

  // Check accepted mentorship
  const mentorship = await MentorshipRequest.findOne({
    $or: [
      {
        student: user1Id,
        mentor: user2Id,
        status: 'accepted',
      },
      {
        student: user2Id,
        mentor: user1Id,
        status: 'accepted',
      },
    ],
  });

  if (mentorship) return true;

  return false;
};

// ========================================
// GET /api/chat/conversations
// ========================================

router.get('/conversations', requireAuth, async (req, res) => {
  try {
    const currentUserId = req.user._id;
    const currentUserRole = req.user.role;

    const allowedUserIds = new Set();

    // Include existing conversations
    const existingMessages = await Message.find({
      $or: [
        { sender: currentUserId },
        { recipient: currentUserId },
      ],
    }).select('sender recipient');

    existingMessages.forEach((m) => {
      const other =
        m.sender.toString() === currentUserId.toString()
          ? m.recipient.toString()
          : m.sender.toString();

      allowedUserIds.add(other);
    });

    // Admin can view all approved platform users
    if (currentUserRole === 'admin') {
      const allMembers = await User.find({
        role: { $ne: 'admin' },
        status: { $in: APPROVED_STATUSES },
      }).select('_id');

      allMembers.forEach((u) => {
        allowedUserIds.add(u._id.toString());
      });
    } else {
      // NEW: Always include approved administrators
      // in Student, Faculty and Alumni chat lists
      const admins = await User.find({
        role: 'admin',
        status: { $in: APPROVED_STATUSES },
      }).select('_id');

      admins.forEach((admin) => {
        allowedUserIds.add(admin._id.toString());
      });

      // Include accepted connections
      const connections = await Connection.find({
        $or: [
          {
            requester: currentUserId,
            status: 'accepted',
          },
          {
            recipient: currentUserId,
            status: 'accepted',
          },
        ],
      });

      connections.forEach((c) => {
        const other =
          c.requester.toString() === currentUserId.toString()
            ? c.recipient.toString()
            : c.requester.toString();

        allowedUserIds.add(other);
      });

      // Include accepted mentorship connections
      const mentorships = await MentorshipRequest.find({
        $or: [
          {
            student: currentUserId,
            status: 'accepted',
          },
          {
            mentor: currentUserId,
            status: 'accepted',
          },
        ],
      });

      mentorships.forEach((m) => {
        const other =
          m.student.toString() === currentUserId.toString()
            ? m.mentor.toString()
            : m.student.toString();

        allowedUserIds.add(other);
      });
    }

    // Prevent current user from appearing in own contact list
    allowedUserIds.delete(currentUserId.toString());

    // Fetch approved user details
    const users = await User.find({
      _id: {
        $in: Array.from(allowedUserIds),
      },
      status: {
        $in: APPROVED_STATUSES,
      },
    }).select(
      'name email department role avatarUrl isOnline lastSeen'
    );

    // Retrieve latest message and unread count
    const conversations = await Promise.all(
      users.map(async (u) => {
        const convId = getConversationId(
          currentUserId,
          u._id
        );

        const [lastMsg, unreadCount] = await Promise.all([
          Message.findOne({
            conversationId: convId,
          }).sort({
            createdAt: -1,
          }),

          Message.countDocuments({
            conversationId: convId,
            recipient: currentUserId,
            readAt: null,
          }),
        ]);

        return {
          user: u,
          lastMessage: lastMsg ? lastMsg.text : '',
          lastMessageTimestamp: lastMsg
            ? lastMsg.createdAt
            : null,
          lastMessageSender: lastMsg
            ? lastMsg.sender
            : null,
          unreadCount,
        };
      })
    );

    // Sort latest messages first.
    // Admin is prioritized when conversations have no messages.
    conversations.sort((a, b) => {
      if (
        a.lastMessageTimestamp &&
        b.lastMessageTimestamp
      ) {
        return (
          new Date(b.lastMessageTimestamp) -
          new Date(a.lastMessageTimestamp)
        );
      }

      if (a.lastMessageTimestamp) return -1;
      if (b.lastMessageTimestamp) return 1;

      if (
        a.user.role === 'admin' &&
        b.user.role !== 'admin'
      ) {
        return -1;
      }

      if (
        b.user.role === 'admin' &&
        a.user.role !== 'admin'
      ) {
        return 1;
      }

      return (a.user.name || '').localeCompare(
        b.user.name || ''
      );
    });

    return res.json({ conversations });

  } catch (err) {
    console.error(
      'Error fetching chat conversations:',
      err
    );

    return res.status(500).json({
      message: 'Failed to fetch conversations',
      error: err.message,
    });
  }
});

// ========================================
// GET /api/chat/messages/:targetUserId
// ========================================

router.get(
  '/messages/:targetUserId',
  requireAuth,
  async (req, res) => {
    try {
      const currentUserId = req.user._id;
      const { targetUserId } = req.params;

      const allowed = await checkChatPermission(
        currentUserId,
        targetUserId
      );

      if (!allowed) {
        return res.status(403).json({
          message:
            'You are not authorized to access this conversation.',
        });
      }

      const conversationId = getConversationId(
        currentUserId,
        targetUserId
      );

      const messages = await Message.find({
        conversationId,
      })
        .sort({ createdAt: 1 })
        .populate(
          'sender',
          'name avatarUrl role department'
        )
        .populate(
          'recipient',
          'name avatarUrl role department'
        );

      // Mark received messages as read
      await Message.updateMany(
        {
          conversationId,
          recipient: currentUserId,
          readAt: null,
        },
        {
          $set: {
            readAt: new Date(),
          },
        }
      );

      return res.json({ messages });

    } catch (err) {
      console.error(
        'Error fetching messages:',
        err
      );

      return res.status(500).json({
        message: 'Failed to fetch messages',
        error: err.message,
      });
    }
  }
);

// ========================================
// POST /api/chat/messages/:targetUserId
// ========================================

router.post(
  '/messages/:targetUserId',
  requireAuth,
  async (req, res) => {
    try {
      const currentUserId = req.user._id;
      const { targetUserId } = req.params;
      const { text } = req.body;

      if (
        typeof text !== 'string' ||
        !text.trim()
      ) {
        return res.status(400).json({
          message: 'Message text cannot be empty.',
        });
      }

      const allowed = await checkChatPermission(
        currentUserId,
        targetUserId
      );

      if (!allowed) {
        return res.status(403).json({
          message:
            'You are not authorized to message this user.',
        });
      }

      const conversationId = getConversationId(
        currentUserId,
        targetUserId
      );

      // Save message in MongoDB
      const message = await Message.create({
        conversationId,
        sender: currentUserId,
        recipient: targetUserId,
        text: text.trim(),
      });

      const populated = await Message.findById(
        message._id
      )
        .populate(
          'sender',
          'name avatarUrl role department'
        )
        .populate(
          'recipient',
          'name avatarUrl role department'
        );

      // Preserve isolation between real and demo users
      const scope = als.getStore() || 'real';

      const io = req.app.get('io');

      const senderRoom =
        `user_${scope}_${currentUserId}`;

      const recipientRoom =
        `user_${scope}_${targetUserId}`;

      // Deliver saved message immediately to both users
      if (io) {
        io.to(senderRoom)
          .to(recipientRoom)
          .emit('receive_message', populated);
      } else {
        console.warn(
          'Socket.IO unavailable. Message saved to database.'
        );
      }

      return res.status(201).json({
        message: populated,
      });

    } catch (err) {
      console.error(
        'Error sending message:',
        err
      );

      return res.status(500).json({
        message: 'Failed to send message',
        error: err.message,
      });
    }
  }
);

module.exports = {
  router,
  getConversationId,
  checkChatPermission,
};
