const Comment = require('../models/Comment');
const Ticket = require('../models/Ticket');
const logActivity = require('../utils/logActivity');
const { recordTicketEvent } = require('../services/ticketHistoryService');
const { createNotification } = require('../services/notificationService');

// @desc   Add a comment to a ticket
// @route  POST /api/tickets/:id/comments
// @access Private
const addComment = async (req, res) => {
  try {
    const { text, isResolution, isInternal } = req.body;
    if (!text || (typeof text === 'string' && !text.trim())) return res.status(400).json({ message: 'Comment text is required' });

    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });

    const canPostInternal =
      req.user.role === 'admin' ||
      (ticket.assignedTo && ticket.assignedTo.toString() === req.user._id.toString());
    const internalFlag = canPostInternal ? !!isInternal : false;

    const comment = await Comment.create({
      ticket: ticket._id,
      user: req.user._id,
      text: text.trim(),
      isResolution: internalFlag ? false : !!isResolution,
      isInternal: internalFlag,
    });

    if (!Array.isArray(ticket.comments)) ticket.comments = [];
    ticket.comments.push(comment._id);
    const wasOpen = !internalFlag && ticket.status === 'Open';
    if (wasOpen) {
      ticket.status = 'In Progress';
      if (!ticket.startedAt) ticket.startedAt = new Date();
    }
    await ticket.save();

    await logActivity(
      req.user._id,
      internalFlag ? 'Internal Note Added' : 'Comment Added',
      `${internalFlag ? 'Internal note' : 'Comment'} added on ticket "${ticket.title}"`,
      req.ip
    );

    // Record in ticket history (non-blocking)
    try {
      if (wasOpen) {
        await recordTicketEvent({
          ticketId: ticket._id,
          userId: req.user._id,
          action: 'status_changed',
          oldValue: 'Open',
          newValue: 'In Progress',
          description: `Ticket moved to In Progress via new comment by ${req.user.name || 'User'}`,
        });
      }

      if (!internalFlag) {
        await recordTicketEvent({
          ticketId: ticket._id,
          userId: req.user._id,
          action: 'comment_added',
          description: `Comment added by ${req.user.name || 'User'}${isResolution ? ' (resolution note)' : ''}`,
          metadata: { isResolution: !!isResolution },
        });
      }

      // Notify ticket assignee or creator about new comment (skip creator if internal note)
      const recipientIds = new Set();
      if (ticket.assignedTo && ticket.assignedTo.toString() !== req.user._id.toString()) {
        recipientIds.add(ticket.assignedTo.toString());
      }
      if (!internalFlag && ticket.createdBy && ticket.createdBy.toString() !== req.user._id.toString()) {
        recipientIds.add(ticket.createdBy.toString());
      }

      for (const recipientId of recipientIds) {
        await createNotification({
          userId: recipientId,
          type: 'info',
          title: internalFlag ? 'New Internal Note' : 'New Comment',
          message: `${internalFlag ? 'Internal note' : 'New comment'} on ticket "${ticket.title}"`,
          link: `/tickets/${ticket._id}`,
          relatedId: ticket._id,
          relatedModel: 'Ticket',
        });
      }
    } catch (historyErr) {
      console.error('Comment history/notification error (non-blocking):', historyErr.message);
    }

    const populatedComment = await comment.populate('user', 'name avatar role');
    res.status(201).json(populatedComment);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Delete a comment
// @route  DELETE /api/comments/:id
// @access Private
const deleteComment = async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.id);
    if (!comment) return res.status(404).json({ message: 'Comment not found' });

    if (comment.user?.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to delete this comment' });
    }

    await Ticket.findByIdAndUpdate(comment.ticket, { $pull: { comments: comment._id } });
    await comment.deleteOne();
    res.json({ message: 'Comment deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

module.exports = { addComment, deleteComment };
