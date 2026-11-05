const mongoose = require('mongoose');

const ticketHistorySchema = new mongoose.Schema(
  {
    ticket: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ticket',
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      required: true,
      enum: [
        'created',
        'assigned',
        'status_changed',
        'priority_changed',
        'comment_added',
        'resolved',
        'closed',
        'rated',
        'reopened',
        'reassigned',
      ],
    },
    oldValue: { type: String, default: '' },
    newValue: { type: String, default: '' },
    description: { type: String, default: '' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

// Index for fast ticket-specific history queries
ticketHistorySchema.index({ ticket: 1, createdAt: -1 });

module.exports = mongoose.model('TicketHistory', ticketHistorySchema);
