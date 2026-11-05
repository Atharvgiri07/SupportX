const mongoose = require('mongoose');

const cannedResponseSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    category: { type: String, default: 'General', trim: true },
    shortcut: { type: String, trim: true, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    isGlobal: { type: Boolean, default: true },
  },
  { timestamps: true }
);

cannedResponseSchema.index({ category: 1 });
cannedResponseSchema.index({ title: 'text', content: 'text' });

module.exports = mongoose.model('CannedResponse', cannedResponseSchema);
