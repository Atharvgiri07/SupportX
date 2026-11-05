const Notification = require('../models/Notification');
const { getIO } = require('./socketService');

/**
 * Creates a notification in the database and pushes it in real-time via Socket.IO.
 * Designed to be non-blocking — failures are logged but never thrown.
 */
const createNotification = async ({ userId, type = 'info', title, message, link = '', relatedId = null, relatedModel = null }) => {
  try {
    if (!userId || !title || !message) return null;

    const notification = await Notification.create({
      user: userId,
      type,
      title,
      message,
      link,
      relatedId,
      relatedModel,
    });

    // Push real-time notification via Socket.IO
    const io = getIO();
    if (io) {
      io.to(`user_${userId.toString()}`).emit('new_notification', notification);
    }

    return notification;
  } catch (error) {
    console.error('Notification service error (non-blocking):', error.message);
    return null;
  }
};

module.exports = { createNotification };
