const TicketHistory = require('../models/TicketHistory');

/**
 * Records a ticket activity event. Non-blocking — failures are logged.
 */
const recordTicketEvent = async ({ ticketId, userId, action, oldValue = '', newValue = '', description = '', metadata = {} }) => {
  try {
    if (!ticketId || !userId || !action) return null;

    const event = await TicketHistory.create({
      ticket: ticketId,
      user: userId,
      action,
      oldValue,
      newValue,
      description,
      metadata,
    });

    return event;
  } catch (error) {
    console.error('Ticket history service error (non-blocking):', error.message);
    return null;
  }
};

/**
 * Gets the complete timeline for a ticket.
 */
const getTicketTimeline = async (ticketId) => {
  return TicketHistory.find({ ticket: ticketId })
    .populate('user', 'name avatar role')
    .sort({ createdAt: 1 });
};

module.exports = { recordTicketEvent, getTicketTimeline };
