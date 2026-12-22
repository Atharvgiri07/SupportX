const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema(
  {
    ticketKey: { type: String, trim: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    category: { type: String, required: true, trim: true },
    priority: { type: String, enum: ['Low', 'Medium', 'High', 'Critical'], default: 'Medium' },
    status: { type: String, enum: ['Open', 'In Progress', 'Resolved', 'Closed'], default: 'Open' },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    comments: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Comment' }],
    tags: [{ type: String, trim: true }],
    pointsAwarded: { type: Number, default: 0 },
    startedAt: { type: Date, default: null },
    resolvedAt: { type: Date, default: null },
    closedAt: { type: Date, default: null },
    rating: { type: Number, min: 1, max: 5, default: null },
    customerRating: { type: Number, min: 1, max: 5, default: null },
    customerFeedback: { type: String, default: '' },
    dueDate: { type: Date, default: null },
  },
  { timestamps: true }
);

// Indexes for department analytics and query performance
ticketSchema.index({ department: 1, status: 1 });
ticketSchema.index({ assignedTo: 1, status: 1 });
ticketSchema.index({ dueDate: 1, status: 1 });
ticketSchema.index({ createdAt: -1 });
ticketSchema.index({ title: 'text', description: 'text' });
ticketSchema.index({ tags: 1 });

module.exports = mongoose.model('Ticket', ticketSchema);
