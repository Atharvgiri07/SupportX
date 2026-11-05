const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Message = require('../models/Message');

// Track online users: Map<userId, Set<socketId>>
const onlineUsers = new Map();

let io = null;

const getIO = () => io;

const initializeSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: true,
      credentials: true,
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  // JWT Authentication middleware for socket connections
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) return next(new Error('Authentication required'));

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('name email role avatar isActive tokenVersion');
      if (!user) return next(new Error('User not found'));
      if (!user.isActive) return next(new Error('Account deactivated'));
      if (decoded.tokenVersion !== undefined && decoded.tokenVersion !== (user.tokenVersion || 0)) {
        return next(new Error('Session expired or invalidated'));
      }

      socket.userId = user._id.toString();
      socket.userName = user.name;
      socket.userRole = user.role;
      next();
    } catch (err) {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.userId;
    console.log(`🔌 Socket connected: ${socket.userName} (${userId})`);

    // Track online status
    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId).add(socket.id);

    // Broadcast online status
    io.emit('user_online', { userId, userName: socket.userName });
    socket.emit('online_users', Array.from(onlineUsers.keys()));

    // Join user's personal notification room
    socket.join(`user_${userId}`);

    // Helper to normalize room name
    const normalizeRoom = (r) => (r === 'global' ? 'global-lounge' : (r || 'global-lounge'));

    // --- Chat Room Events ---
    socket.on('join_room', (room) => {
      const normalized = normalizeRoom(room);
      socket.join(`chat_${normalized}`);
      if (normalized === 'global-lounge') socket.join('chat_global');
      socket.to(`chat_${normalized}`).emit('user_joined', { userId, userName: socket.userName, room: normalized });
    });

    socket.on('leave_room', (room) => {
      const normalized = normalizeRoom(room);
      socket.leave(`chat_${normalized}`);
      if (normalized === 'global-lounge') socket.leave('chat_global');
      socket.to(`chat_${normalized}`).emit('user_left', { userId, userName: socket.userName, room: normalized });
    });

    socket.on('send_message', async ({ room, text }) => {
      try {
        const normalized = normalizeRoom(room);
        const message = await Message.create({
          sender: userId,
          chatRoom: normalized,
          text: text.trim(),
          readBy: [userId],
        });

        const populated = await Message.findById(message._id)
          .populate('sender', 'name avatar role');

        io.to(`chat_${normalized}`).emit('new_message', populated);
        if (normalized === 'global-lounge') {
          io.to('chat_global').emit('new_message', populated);
        }
      } catch (err) {
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    socket.on('typing', (data) => {
      const rawRoom = typeof data === 'string' ? data : data?.room;
      const room = normalizeRoom(rawRoom);
      const userName = (typeof data === 'object' && data?.userName) || socket.userName;
      if (room) {
        socket.to(`chat_${room}`).emit('user_typing', { userName, room });
        if (room === 'global-lounge') socket.to('chat_global').emit('user_typing', { userName, room });
      }
    });

    socket.on('stop_typing', (data) => {
      const rawRoom = typeof data === 'string' ? data : data?.room;
      const room = normalizeRoom(rawRoom);
      if (room) {
        socket.to(`chat_${room}`).emit('user_stop_typing', { userId, room, userName: socket.userName });
        if (room === 'global-lounge') socket.to('chat_global').emit('user_stop_typing', { userId, room, userName: socket.userName });
      }
    });

    socket.on('message_read', async ({ messageId }) => {
      try {
        await Message.findByIdAndUpdate(messageId, {
          $addToSet: { readBy: userId },
        });
      } catch (err) {
        // Silent fail for read receipts
      }
    });

    // --- Disconnect ---
    socket.on('disconnect', () => {
      console.log(`🔌 Socket disconnected: ${socket.userName}`);
      const sockets = onlineUsers.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          onlineUsers.delete(userId);
          io.emit('user_offline', { userId });
        }
      }
    });
  });

  return io;
};

module.exports = { initializeSocket, getIO, onlineUsers };
