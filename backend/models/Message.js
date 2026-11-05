const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  chatRoom: { type: String, required: true, default: 'global' },
  text: { type: String, required: true, trim: true },
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  messageType: { type: String, enum: ['text', 'system', 'image'], default: 'text' },
}, { timestamps: true });

// Compound index for fast room-based message queries
messageSchema.index({ chatRoom: 1, createdAt: -1 });

module.exports = mongoose.model('Message', messageSchema);
