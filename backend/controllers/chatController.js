const Message = require('../models/Message');
const User = require('../models/User');
const Department = require('../models/Department');
const { getIO } = require('../services/socketService');

// Normalize room names (treat 'global' and 'global-lounge' interchangeably)
const getRoomQuery = (room) => {
  if (room === 'global' || room === 'global-lounge') {
    return { chatRoom: { $in: ['global', 'global-lounge'] } };
  }
  return { chatRoom: room };
};

// @desc   Get messages for a chat room
// @route  GET /api/chat/:room
// @access Private
const getMessages = async (req, res) => {
  try {
    const { room } = req.params;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = 60;
    
    const query = getRoomQuery(room);
    const messages = await Message.find(query)
      .populate('sender', 'name avatar role department')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    res.json(messages.reverse());
  } catch (error) {
    res.status(500).json({ message: 'Failed to get messages', error: error.message });
  }
};

// @desc   Send a message to a chat room
// @route  POST /api/chat/:room
// @access Private
const sendMessage = async (req, res) => {
  try {
    const { room } = req.params;
    const { text } = req.body;
    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ message: 'Message text is required' });
    }

    const normalizedRoom = (room === 'global') ? 'global-lounge' : room;

    const message = await Message.create({
      sender: req.user._id,
      chatRoom: normalizedRoom,
      text: text.trim(),
      readBy: [req.user._id],
    });

    const populated = await Message.findById(message._id).populate('sender', 'name avatar role department');

    const io = getIO();
    if (io) {
      // Emit to both normalized room and original room room listeners
      io.to(`chat_${normalizedRoom}`).emit('new_message', populated);
      if (normalizedRoom === 'global-lounge') {
        io.to('chat_global').emit('new_message', populated);
      }
    }

    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: 'Failed to send message', error: error.message });
  }
};

// @desc   Get all active chat rooms + department channels
// @route  GET /api/chat/rooms
// @access Private
const getChatRooms = async (req, res) => {
  try {
    // 1. Get custom and active message channels
    const activeRooms = await Message.aggregate([
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: '$chatRoom',
          lastMessage: { $first: '$text' },
          lastSender: { $first: '$sender' },
          lastTime: { $first: '$createdAt' },
          messageCount: { $sum: 1 },
        },
      },
      { $sort: { lastTime: -1 } },
    ]);

    const populatedRooms = await User.populate(activeRooms, { path: 'lastSender', select: 'name' });

    // 2. Fetch all departments to automatically provide department channels
    const departments = await Department.find().select('name').lean();

    const roomMap = new Map();

    // Default primary company channel: #global-lounge
    roomMap.set('global-lounge', {
      room: 'global-lounge',
      name: 'global-lounge',
      topic: 'Company-wide general discussions & announcements',
      lastMessage: 'Welcome to Global Lounge 👋',
      lastSenderName: 'SupportX System',
      lastTime: new Date(),
      messageCount: 0,
      isDefault: true,
    });

    // Add department channels
    departments.forEach((dept) => {
      const channelSlug = dept.name.toLowerCase().replace(/\s+/g, '-');
      roomMap.set(channelSlug, {
        room: channelSlug,
        name: dept.name,
        topic: `${dept.name} department discussions`,
        lastMessage: 'No messages yet',
        lastSenderName: '',
        lastTime: dept.createdAt || new Date(),
        messageCount: 0,
        isDepartment: true,
      });
    });

    // Merge active database message rooms
    populatedRooms.forEach((r) => {
      const rawRoom = r._id;
      const normalizedKey = (rawRoom === 'global') ? 'global-lounge' : rawRoom;

      const existing = roomMap.get(normalizedKey);
      if (existing) {
        existing.lastMessage = r.lastMessage;
        existing.lastSenderName = r.lastSender?.name || 'Unknown';
        existing.lastTime = r.lastTime;
        existing.messageCount = (existing.messageCount || 0) + r.messageCount;
      } else {
        roomMap.set(normalizedKey, {
          room: normalizedKey,
          name: normalizedKey,
          topic: `Discussion in #${normalizedKey}`,
          lastMessage: r.lastMessage,
          lastSenderName: r.lastSender?.name || 'Unknown',
          lastTime: r.lastTime,
          messageCount: r.messageCount,
        });
      }
    });

    res.json(Array.from(roomMap.values()));
  } catch (error) {
    res.status(500).json({ message: 'Failed to get chat rooms', error: error.message });
  }
};

// @desc   Delete a chat message
// @route  DELETE /api/chat/message/:id
// @access Private
const deleteMessage = async (req, res) => {
  try {
    const message = await Message.findById(req.params.id);
    if (!message) return res.status(404).json({ message: 'Message not found' });

    if (message.sender.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to delete this message' });
    }

    const room = message.chatRoom;
    await message.deleteOne();

    const io = getIO();
    if (io) {
      io.to(`chat_${room}`).emit('message_deleted', { messageId: req.params.id, room });
      if (room === 'global' || room === 'global-lounge') {
        io.to('chat_global').emit('message_deleted', { messageId: req.params.id, room: 'global' });
        io.to('chat_global-lounge').emit('message_deleted', { messageId: req.params.id, room: 'global-lounge' });
      }
    }

    res.json({ message: 'Message deleted', messageId: req.params.id });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete message', error: error.message });
  }
};

module.exports = { getMessages, sendMessage, getChatRooms, deleteMessage };
