const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Message = require('../models/Message');
const { getConversationId, checkChatPermission } = require('../routes/chat');
const { getJwtSecret } = require('../config/jwt');
const { isApprovedStatus } = require('../utils/userStatus');

const demo = require('../demo');

const setupChatSocket = (io) => {
  const inSession = (sid, fn) => demo.als.run(sid || undefined, fn);

  // Authentication middleware for Socket.io
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) {
        return next(new Error('Authentication token required.'));
      }

      const decoded = jwt.verify(token, getJwtSecret());
      if (decoded.demo) {
        if (!(await demo.live(decoded))) return next(new Error('Demo session expired.'));
        socket.sid = decoded.sid;
      }
      const user = await inSession(socket.sid, async () => User.findById(decoded.userId));
      if (!user || !isApprovedStatus(user.status)) {
        return next(new Error('User unauthorized or pending approval.'));
      }

      socket.user = user;
      socket.use(async (packet, done) => {
        try {
          jwt.verify(token, getJwtSecret());
          if (decoded.demo && !(await demo.live(decoded))) {
            socket.disconnect(true);
            return done(new Error('Demo session expired.'));
          }
          done();
        } catch {
          socket.disconnect(true);
          done(new Error('Session expired or unavailable.'));
        }
      });
      next();
    } catch (err) {
      return next(new Error('Authentication failed: ' + err.message));
    }
  });

  io.on('connection', (socket) => inSession(socket.sid, async () => {
    const scope = socket.sid || 'real';
    socket.join(scope);
    const userId = socket.user._id.toString();
    const roomFor = (id) => `user_${scope}_${id}`;
    const userRoom = roomFor(userId);
    socket.join(userRoom);

    // Listen for sending message
    socket.on('send_message', (data, callback) => inSession(socket.sid, async () => {
      try {
        const { recipientId, text } = data || {};
        if (!recipientId || typeof text !== 'string' || !text.trim()) {
          if (typeof callback === 'function') callback({ error: 'Recipient and message text are required.' });
          return;
        }

        // Validate permission (connection or mentorship accepted)
        const isAllowed = await checkChatPermission(userId, recipientId);
        if (!isAllowed) {
          if (typeof callback === 'function') callback({ error: 'Permission denied. Must be connected or in accepted mentorship.' });
          return;
        }

        const conversationId = getConversationId(userId, recipientId);
        const newMessage = await Message.create({
          conversationId,
          sender: userId,
          recipient: recipientId,
          text: text.trim(),
        });

        const populated = await Message.findById(newMessage._id)
          .populate('sender', 'name avatarUrl role')
          .populate('recipient', 'name avatarUrl role');

        // Emit to recipient's room and sender's room
        io.to(roomFor(recipientId)).to(userRoom).emit('receive_message', populated);
        socket.emit('message_sent', populated);

        if (typeof callback === 'function') callback({ success: true, message: populated });
      } catch (err) {
        console.error('Socket send_message error:', err);
        if (typeof callback === 'function') callback({ error: 'Failed to send message.' });
      }
    }));

    // Explicitly enter the demo database context inside every event handler.
    for (const [event, outgoing] of [
      ['typing_start', 'user_typing'],
      ['typing_stop', 'user_stopped_typing'],
    ]) {
      socket.on(event, (data) => inSession(socket.sid, async () => {
        try {
          const recipientId = data?.recipientId;
          if (recipientId && await checkChatPermission(userId, recipientId)) {
            io.to(roomFor(recipientId)).emit(outgoing, { senderId: userId });
          }
        } catch (err) {
          console.warn('Typing event failed:', err.message);
        }
      }));
    }

    // Disconnect event
    socket.on('disconnect', () => inSession(socket.sid, async () => {
      console.log(`Socket disconnected: ${socket.user.name} (${userId})`);

      // Another tab may still be connected as this user.
      if (io.sockets.adapter.rooms.get(userRoom)?.size) return;
      // Do not recreate a demo database after the session was removed.
      try {
        if (socket.sid && !(await demo.live({ sid: socket.sid }))) return;
      await User.findByIdAndUpdate(userId, {
        isOnline: false,
        lastSeen: new Date(),
      });

      // Broadcast offline status
      io.to(scope).emit('user_status_changed', {
        userId,
        isOnline: false,
        lastSeen: new Date(),
      });
      } catch (err) {
        console.warn('Presence update failed:', err.message);
      }
    }));

    // Register all listeners before awaiting database writes.
    try {
      await User.findByIdAndUpdate(userId, { isOnline: true, lastSeen: new Date() });
      if (!socket.connected) return;
      io.to(scope).emit('user_status_changed', { userId, isOnline: true, lastSeen: new Date() });
      const onlineIds = [...(io.sockets.adapter.rooms.get(scope) || [])]
        .map(id => io.sockets.sockets.get(id)?.user?._id?.toString()).filter(Boolean);
      socket.emit('online_users', [...new Set(onlineIds)]);
    } catch (err) {
      console.warn('Presence initialization failed:', err.message);
    }
  }));
};

module.exports = { setupChatSocket };
