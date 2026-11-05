const Attachment = require('../models/Attachment');
const Ticket = require('../models/Ticket');
const { recordTicketEvent } = require('../services/ticketHistoryService');
const fs = require('fs');
const path = require('path');

// @desc   Upload attachments to a ticket
// @route  POST /api/tickets/:id/attachments
// @access Private
const uploadAttachments = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'No files uploaded' });
    }

    const attachments = await Promise.all(
      req.files.map((file) =>
        Attachment.create({
          ticket: ticket._id,
          uploadedBy: req.user._id,
          filename: file.filename,
          originalName: file.originalname,
          mimetype: file.mimetype,
          size: file.size,
          path: file.path,
        })
      )
    );

    // Record in ticket history (non-blocking)
    try {
      await recordTicketEvent({
        ticketId: ticket._id,
        userId: req.user._id,
        action: 'attachment_added',
        description: `${attachments.length} file(s) uploaded: ${attachments.map((a) => a.originalName).join(', ')}`,
      });
    } catch (e) {
      console.error('History error (non-blocking):', e.message);
    }

    const populated = await Attachment.find({ _id: { $in: attachments.map((a) => a._id) } })
      .populate('uploadedBy', 'name avatar');

    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: 'Upload failed', error: error.message });
  }
};

// @desc   Get all attachments for a ticket
// @route  GET /api/tickets/:id/attachments
// @access Private
const getAttachments = async (req, res) => {
  try {
    const attachments = await Attachment.find({ ticket: req.params.id })
      .populate('uploadedBy', 'name avatar')
      .sort({ createdAt: -1 });
    res.json(attachments);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch attachments', error: error.message });
  }
};

// @desc   Delete an attachment
// @route  DELETE /api/attachments/:id
// @access Private
const deleteAttachment = async (req, res) => {
  try {
    const attachment = await Attachment.findById(req.params.id);
    if (!attachment) return res.status(404).json({ message: 'Attachment not found' });

    // Only uploader or admin can delete
    if (attachment.uploadedBy.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to delete this attachment' });
    }

    // Delete file from disk
    try {
      if (fs.existsSync(attachment.path)) {
        fs.unlinkSync(attachment.path);
      }
    } catch (e) {
      console.error('File deletion error (non-blocking):', e.message);
    }

    await attachment.deleteOne();
    res.json({ message: 'Attachment deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete attachment', error: error.message });
  }
};

// @desc   Download an attachment
// @route  GET /api/attachments/:id/download
// @access Private
const downloadAttachment = async (req, res) => {
  try {
    const attachment = await Attachment.findById(req.params.id);
    if (!attachment) return res.status(404).json({ message: 'Attachment not found' });

    if (!fs.existsSync(attachment.path)) {
      return res.status(404).json({ message: 'File not found on server' });
    }

    res.download(attachment.path, attachment.originalName);
  } catch (error) {
    res.status(500).json({ message: 'Download failed', error: error.message });
  }
};

module.exports = { uploadAttachments, getAttachments, deleteAttachment, downloadAttachment };
