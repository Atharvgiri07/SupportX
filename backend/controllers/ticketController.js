const Ticket = require('../models/Ticket');
const User = require('../models/User');
const Department = require('../models/Department');
const Notification = require('../models/Notification');
const { recordTicketEvent, getTicketTimeline } = require('../services/ticketHistoryService');
const { createNotification } = require('../services/notificationService');
const { categorizeTicket, predictPriority, summarizeTicket } = require('../services/aiTicketService');
const Category = require('../models/Category');
const Comment = require('../models/Comment');
const Attachment = require('../models/Attachment');
const TicketHistory = require('../models/TicketHistory');
const { canAccessTicket, isStaffOnTicket } = require('../services/aiCopilotService');
const fs = require('fs');
const findBestAssignee = require('../utils/autoAssign');
const calculatePoints = require('../utils/calculatePoints');
const { checkAndAwardBadges } = require('../utils/checkBadges');
const logActivity = require('../utils/logActivity');

// @desc   Create a ticket — auto-assigns it to the best available employee
// @route  POST /api/tickets
// @access Private
const createTicket = async (req, res) => {
  try {
    const { title, description, category, priority, department, tags } = req.body;

    if (!title || !description || !category || !department) {
      return res.status(400).json({ message: 'Please fill all required fields' });
    }

    const departmentExists = await Department.findById(department);
    if (!departmentExists) {
      return res.status(404).json({ message: 'Department not found' });
    }

    const assignee = await findBestAssignee(department);

    // Auto-calculate dueDate based on priority (SLA deadlines)
    const SLA_HOURS = { Low: 72, Medium: 48, High: 24, Critical: 4 };
    const slaHours = SLA_HOURS[priority] || SLA_HOURS.Medium;
    const dueDate = new Date(Date.now() + slaHours * 60 * 60 * 1000);

    const cleanTags = Array.isArray(tags)
      ? [...new Set(tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean))]
      : [];

    const seqNum = 1001 + (await Ticket.countDocuments());
    const ticketKey = `SX-${seqNum}`;

    const ticket = await Ticket.create({
      ticketKey,
      title: title.trim(),
      description: description.trim(),
      category: category.trim(),
      priority: priority || 'Medium',
      department,
      tags: cleanTags,
      createdBy: req.user._id,
      assignedTo: assignee ? assignee._id : null,
      dueDate,
    });

    // Record ticket creation in history (non-blocking)
    try {
      await recordTicketEvent({
        ticketId: ticket._id,
        userId: req.user._id,
        action: 'created',
        newValue: ticket.status,
        description: `Ticket created by ${req.user.name || 'Admin'}`,
      });
      if (ticket.assignedTo) {
        await recordTicketEvent({
          ticketId: ticket._id,
          userId: req.user._id,
          action: 'assigned',
          newValue: assignee ? assignee.name : 'Employee',
          description: `Auto-assigned to ${assignee ? assignee.name : 'an employee'}`,
        });
      }
    } catch (historyErr) {
      console.error('Ticket history error (non-blocking):', historyErr.message);
    }

    // Keep assignee's open-ticket counter in sync immediately
    if (assignee) {
      assignee.currentOpen += 1;
      await assignee.save();

      // Create notification for assigned employee
      await createNotification({
        userId: assignee._id,
        title: 'New Ticket Assigned',
        message: `You have been assigned ticket "${ticket.title}" (${ticket.priority} priority)`,
        type: 'assignment',
        link: `/tickets/${ticket._id}`,
        relatedId: ticket._id,
        relatedModel: 'Ticket',
      });
    }

    // Log Activity
    await logActivity(
      req.user._id,
      'Ticket Created',
      `Ticket "${ticket.title}" created and assigned to ${assignee ? assignee.name : 'Unassigned'}`,
      req.ip
    );

    const populatedTicket = await Ticket.findById(ticket._id)
      .populate('assignedTo', 'name email performanceScore currentOpen')
      .populate('createdBy', 'name email')
      .populate('department', 'name');

    res.status(201).json({
      ticket: populatedTicket,
      assignmentInfo: assignee
        ? `Auto-assigned to ${assignee.name} (now ${assignee.currentOpen} open ticket(s))`
        : 'No available employee in this department — assign manually',
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Get all tickets
// @route  GET /api/tickets
// @access Private/Admin
const getAllTickets = async (req, res) => {
  try {
    const tickets = await Ticket.find()
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email')
      .populate('department', 'name')
      .sort({ createdAt: -1 });
    res.json(tickets);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Get tickets assigned to the logged-in employee
// @route  GET /api/tickets/my
// @access Private
const getMyTickets = async (req, res) => {
  try {
    const tickets = await Ticket.find({ assignedTo: req.user._id })
      .populate('department', 'name')
      .populate('assignedTo', 'name email')
      .sort({ createdAt: -1 });
    res.json(tickets);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Get tickets raised/created by the logged-in user
// @route  GET /api/tickets/raised
// @access Private
const getRaisedTickets = async (req, res) => {
  try {
    const tickets = await Ticket.find({ createdBy: req.user._id })
      .populate('department', 'name')
      .populate('assignedTo', 'name email')
      .sort({ createdAt: -1 });
    res.json(tickets);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Get a single ticket with its comments
// @route  GET /api/tickets/:id
// @access Private
const getTicketById = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email')
      .populate('department', 'name')
      .populate({
        path: 'comments',
        populate: { path: 'user', select: 'name avatar role' },
      });

    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });

    if (!canAccessTicket(req.user, ticket)) {
      return res.status(403).json({ message: 'Not authorized to view this ticket' });
    }

    const isStaffViewer = isStaffOnTicket(req.user, ticket);

    const ticketObj = ticket.toObject();
    if (!isStaffViewer && Array.isArray(ticketObj.comments)) {
      ticketObj.comments = ticketObj.comments.filter((c) => !c.isInternal);
    }

    res.json(ticketObj);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Valid status transitions map
const VALID_TRANSITIONS = {
  'Open': ['In Progress'],
  'In Progress': ['Resolved', 'Open'],
  'Resolved': ['Closed'],
  'Closed': [],
};

// @desc   Update ticket status (e.g. Open -> In Progress)
// @route  PUT /api/tickets/:id/status
// @access Private
const updateTicketStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!status) return res.status(400).json({ message: 'Status is required' });

    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });

    // If target status is Resolved, validate the transition first, then delegate to resolveTicket
    if (status === 'Resolved') {
      const allowedForResolve = VALID_TRANSITIONS[ticket.status] || [];
      if (!allowedForResolve.includes('Resolved')) {
        return res.status(400).json({
          message: `Invalid status transition: ${ticket.status} → Resolved. Allowed: ${allowedForResolve.join(', ') || 'none (terminal state)'}`,
        });
      }
      return resolveTicket(req, res);
    }

    const oldStatus = ticket.status;

    // Closing tickets is strictly reserved for administrators
    if (status === 'Closed' && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only administrators can close tickets' });
    }

    // Validate transition
    const allowed = VALID_TRANSITIONS[oldStatus] || [];
    if (!allowed.includes(status)) {
      return res.status(400).json({
        message: `Invalid status transition: ${oldStatus} → ${status}. Allowed: ${allowed.join(', ') || 'none (terminal state)'}`,
      });
    }

    ticket.status = status;

    // Record lifecycle timestamps
    if (status === 'In Progress' && !ticket.startedAt) {
      ticket.startedAt = new Date();
    }
    if (status === 'Closed') {
      ticket.closedAt = new Date();
    }

    await ticket.save();

    try {
      await recordTicketEvent({
        ticketId: ticket._id,
        userId: req.user._id,
        action: status === 'Closed' ? 'closed' : 'status_changed',
        oldValue: oldStatus,
        newValue: status,
        description: status === 'Closed'
          ? `Ticket closed by ${req.user.name || 'User'}`
          : status === 'In Progress'
            ? `${req.user.name || 'Employee'} started working on the ticket`
            : `Status changed from ${oldStatus} to ${status}`,
      });
    } catch (historyErr) {
      console.error('Ticket history error (non-blocking):', historyErr.message);
    }

    // Notify relevant users
    if (status === 'Closed' && ticket.assignedTo) {
      await createNotification({
        userId: ticket.assignedTo,
        title: 'Ticket Closed',
        message: `Ticket "${ticket.title}" has been closed`,
        type: 'info',
        link: `/tickets/${ticket._id}`,
      });
    }

    await logActivity(
      req.user._id,
      'Ticket Status Updated',
      `Ticket "${ticket.title}" status changed from ${oldStatus} to ${status}`,
      req.ip
    );

    res.json(ticket);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Resolve a ticket — awards points and frees up the employee
// @route  PUT /api/tickets/:id/resolve
// @access Private
const resolveTicket = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
    if (ticket.status === 'Resolved' || ticket.status === 'Closed') {
      return res.status(400).json({ message: 'Ticket is already resolved' });
    }

    const points = calculatePoints(ticket.priority, ticket.createdAt, ticket.dueDate);

    const oldStatus = ticket.status;
    ticket.status = 'Resolved';
    ticket.resolvedAt = new Date();
    ticket.pointsAwarded = points;
    await ticket.save();

    try {
      await recordTicketEvent({
        ticketId: ticket._id,
        userId: req.user._id,
        action: 'resolved',
        oldValue: oldStatus,
        newValue: 'Resolved',
        description: `Ticket resolved by ${req.user.name || 'Employee'}. Points awarded: ${points}`,
        metadata: { pointsAwarded: points },
      });
    } catch (historyErr) {
      console.error('Ticket history error (non-blocking):', historyErr.message);
    }

    let newBadges = [];
    if (ticket.assignedTo) {
      const employee = await User.findById(ticket.assignedTo);
      if (employee) {
        employee.performanceScore += points;
        employee.totalResolved += 1;
        employee.currentOpen = Math.max(0, employee.currentOpen - 1);
        await employee.save();
        newBadges = await checkAndAwardBadges(employee._id);

        // Notify creator
        if (ticket.createdBy && ticket.createdBy.toString() !== employee._id.toString()) {
          await createNotification({
            userId: ticket.createdBy,
            title: 'Ticket Resolved',
            message: `Your ticket "${ticket.title}" has been resolved by ${employee.name}`,
            type: 'success',
            link: `/tickets/${ticket._id}`,
            relatedId: ticket._id,
            relatedModel: 'Ticket',
          });
        }
      }
    }

    await logActivity(
      req.user._id,
      'Ticket Resolved',
      `Ticket "${ticket.title}" resolved (+${points} points)`,
      req.ip
    );

    res.json({ message: 'Ticket resolved', ticket, pointsAwarded: points, newBadges });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Rate a resolved ticket (1-5)
// @route  PUT /api/tickets/:id/rate
// @access Private
const rateTicket = async (req, res) => {
  try {
    // Only administrators can submit resolution ratings and customer evaluation feedback
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only administrators can evaluate tickets and submit feedback' });
    }

    const { rating, feedback } = req.body;
    const rateVal = rating || req.body.customerRating;
    const feedbackVal = feedback || req.body.customerFeedback || '';

    if (!rateVal || rateVal < 1 || rateVal > 5) {
      return res.status(400).json({ message: 'Rating must be a number between 1 and 5' });
    }

    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });

    if (ticket.status !== 'Resolved' && ticket.status !== 'Closed') {
      return res.status(400).json({ message: 'Only resolved tickets can be rated' });
    }

    ticket.rating = rateVal;
    ticket.customerRating = rateVal;
    ticket.customerFeedback = feedbackVal;
    await ticket.save();

    try {
      await recordTicketEvent({
        ticketId: ticket._id,
        userId: req.user._id,
        action: 'rated',
        newValue: String(rateVal),
        description: `Ticket rated ${rateVal}/5${feedbackVal ? ': ' + feedbackVal : ''}`,
      });
    } catch (historyErr) {
      console.error('Ticket history error (non-blocking):', historyErr.message);
    }

    res.json(ticket);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Delete a ticket
// @route  DELETE /api/tickets/:id
// @access Private/Admin
const deleteTicket = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });

    // Decrement open ticket count if unresolved
    if (ticket.assignedTo && (ticket.status === 'Open' || ticket.status === 'In Progress')) {
      const employee = await User.findById(ticket.assignedTo);
      if (employee) {
        employee.currentOpen = Math.max(0, (employee.currentOpen || 0) - 1);
        await employee.save();
      }
    }

    // Clean up related sub-documents and attachment files
    const attachments = await Attachment.find({ ticket: ticket._id });
    for (const att of attachments) {
      try {
        if (att.path && fs.existsSync(att.path)) fs.unlinkSync(att.path);
      } catch (e) { /* non-blocking */ }
    }
    await Attachment.deleteMany({ ticket: ticket._id });
    await Comment.deleteMany({ ticket: ticket._id });
    await TicketHistory.deleteMany({ ticket: ticket._id });
    await Notification.deleteMany({ relatedId: ticket._id });

    await logActivity(req.user._id, 'Ticket Deleted', `Ticket "${ticket.title}" deleted`, req.ip);

    await ticket.deleteOne();
    res.json({ message: 'Ticket deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Get ticket activity timeline
// @route  GET /api/tickets/:id/history
// @access Private
const getTicketHistory = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id).select('assignedTo createdBy').lean();
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
    if (!canAccessTicket(req.user, ticket)) {
      return res.status(403).json({ message: 'Not authorized to view this ticket history' });
    }

    const timeline = await getTicketTimeline(req.params.id);
    res.json(timeline);
  } catch (error) {
    res.status(500).json({ message: 'Failed to get ticket history', error: error.message });
  }
};

// @desc   AI-assisted ticket categorization
// @route  POST /api/tickets/ai-categorize
// @access Private/Admin
const aiCategorize = async (req, res) => {
  try {
    const { title, description } = req.body;
    if (!title || !description) {
      return res.status(400).json({ message: 'Title and description are required' });
    }
    const departments = await Department.find().select('name').lean();
    const categories = await Category.find({ isActive: true }).select('name').lean();
    const result = await categorizeTicket(title, description, departments, categories);
    res.json(result);
  } catch (error) {
    res.status(500).json({ message: 'AI categorization failed', error: error.message });
  }
};

// @desc   AI-assisted priority prediction
// @route  POST /api/tickets/ai-priority
// @access Private
const aiPriority = async (req, res) => {
  try {
    const { title, description, category, department } = req.body;
    if (!title || !description) {
      return res.status(400).json({ message: 'Title and description are required' });
    }
    const result = await predictPriority(title, description, category, department);
    res.json(result);
  } catch (error) {
    res.status(500).json({ message: 'AI priority prediction failed', error: error.message });
  }
};

// @desc   AI-generated ticket summary
// @route  POST /api/tickets/:id/ai-summary
// @access Private
const aiSummary = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
    if (!canAccessTicket(req.user, ticket)) {
      return res.status(403).json({ message: 'Not authorized to summarize this ticket' });
    }

    const allowInternal = isStaffOnTicket(req.user, ticket);
    const commentFilter = allowInternal
      ? { ticket: ticket._id }
      : { ticket: ticket._id, isInternal: { $ne: true } };

    const comments = await Comment.find(commentFilter)
      .populate('user', 'name')
      .sort({ createdAt: 1 })
      .lean();
    const history = await TicketHistory.find({ ticket: ticket._id })
      .sort({ createdAt: 1 })
      .lean();

    const result = await summarizeTicket(ticket, comments, history);
    res.json({ ...result, generatedAt: new Date().toISOString() });
  } catch (error) {
    res.status(500).json({ message: 'AI summary generation failed', error: error.message });
  }
};

// @desc   Assign or reassign a ticket to an employee
// @route  PUT /api/tickets/:id/assign
// @access Private/Admin
const assignTicket = async (req, res) => {
  try {
    const { employeeId } = req.body;
    if (!employeeId) return res.status(400).json({ message: 'Employee ID is required' });

    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });

    const newEmployee = await User.findById(employeeId);
    if (!newEmployee) return res.status(404).json({ message: 'Target employee not found' });

    const prevAssignedId = ticket.assignedTo;
    const isOpenTicket = ticket.status === 'Open' || ticket.status === 'In Progress';

    // Only adjust currentOpen counters for tickets that are still active (Open/In Progress).
    // Resolved/Closed tickets already had their counters decremented at resolution time.
    if (isOpenTicket && prevAssignedId && !prevAssignedId.equals(newEmployee._id)) {
      await User.findByIdAndUpdate(prevAssignedId, { $inc: { currentOpen: -1 } });
    }

    if (isOpenTicket && (!prevAssignedId || !prevAssignedId.equals(newEmployee._id))) {
      newEmployee.currentOpen = (newEmployee.currentOpen || 0) + 1;
      await newEmployee.save();
    }

    ticket.assignedTo = newEmployee._id;
    await ticket.save();

    try {
      await recordTicketEvent({
        ticketId: ticket._id,
        userId: req.user._id,
        action: prevAssignedId ? 'reassigned' : 'assigned',
        newValue: newEmployee.name,
        description: `Ticket ${prevAssignedId ? 'reassigned' : 'assigned'} to ${newEmployee.name}`,
      });
    } catch (historyErr) {
      console.error('Ticket history error (non-blocking):', historyErr.message);
    }

    try {
      await createNotification({
        userId: newEmployee._id,
        title: 'New Ticket Assignment',
        message: `You have been assigned ticket: "${ticket.title}"`,
        type: 'info',
        link: `/tickets/${ticket._id}`,
        relatedId: ticket._id,
        relatedModel: 'Ticket',
      });
    } catch (notifErr) {
      console.error('Notification error (non-blocking):', notifErr.message);
    }

    const populated = await Ticket.findById(ticket._id)
      .populate('assignedTo', 'name email avatar performanceScore')
      .populate('department', 'name');

    res.json({ message: 'Ticket assigned successfully', ticket: populated });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Update ticket tags
// @route  PATCH /api/tickets/:id/tags
// @access Private
const updateTags = async (req, res) => {
  try {
    const { tags } = req.body;
    if (!Array.isArray(tags)) {
      return res.status(400).json({ message: 'Tags must be an array' });
    }
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });

    const cleanTags = tags.map((t) => t.trim().toLowerCase()).filter(Boolean);
    ticket.tags = [...new Set(cleanTags)];
    await ticket.save();

    try {
      await recordTicketEvent({
        ticketId: ticket._id,
        userId: req.user._id,
        action: 'tags_updated',
        newValue: cleanTags.join(', '),
        description: `Tags updated to: ${cleanTags.join(', ')}`,
      });
    } catch (e) {
      console.error('History error (non-blocking):', e.message);
    }

    res.json(ticket);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Quick status update (for Kanban board)
// @route  PATCH /api/tickets/:id/quick-status
// @access Private
const quickStatusUpdate = async (req, res) => {
  try {
    const { status } = req.body;
    if (!status) return res.status(400).json({ message: 'Status is required' });

    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });

    const isAuthorized =
      req.user.role === 'admin' ||
      (ticket.assignedTo && ticket.assignedTo.toString() === req.user._id.toString());
    if (!isAuthorized) {
      return res.status(403).json({ message: 'Not authorized to move this ticket' });
    }

    if (status === 'Resolved') {
      return resolveTicket(req, res);
    }

    const KANBAN_TRANSITIONS = {
      'Open': ['In Progress'],
      'In Progress': ['Resolved', 'Open'],
      'Resolved': ['Closed'],
      'Closed': [],
    };

    const oldStatus = ticket.status;
    const allowed = KANBAN_TRANSITIONS[oldStatus] || [];

    if (status === 'Closed' && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only admins can close tickets' });
    }

    if (!allowed.includes(status)) {
      return res.status(400).json({ message: `Cannot move from ${oldStatus} to ${status}` });
    }

    ticket.status = status;
    if (status === 'In Progress' && !ticket.startedAt) ticket.startedAt = new Date();
    if (status === 'Closed') ticket.closedAt = new Date();
    await ticket.save();

    try {
      await recordTicketEvent({
        ticketId: ticket._id,
        userId: req.user._id,
        action: 'status_changed',
        oldValue: oldStatus,
        newValue: status,
        description: `Status changed from ${oldStatus} to ${status} via Kanban`,
      });
    } catch (e) {
      console.error('History error (non-blocking):', e.message);
    }

    const populated = await Ticket.findById(ticket._id)
      .populate('assignedTo', 'name email avatar')
      .populate('department', 'name');

    try {
      const { getIO } = require('../services/socketService');
      const io = getIO();
      if (io) io.emit('ticket_status_changed', { ticket: populated, oldStatus, newStatus: status });
    } catch (e) { /* non-blocking */ }

    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Search tickets with advanced filters
// @route  GET /api/tickets/search
// @access Private
const searchTickets = async (req, res) => {
  try {
    const { q, status, priority, department, tags, dateFrom, dateTo, page = 1, limit = 20 } = req.query;
    const filter = {};

    if (q) filter.$text = { $search: q };
    if (status) filter.status = { $in: status.split(',') };
    if (priority) filter.priority = { $in: priority.split(',') };
    if (department) filter.department = department;
    if (tags) filter.tags = { $in: tags.split(',').map((t) => t.trim().toLowerCase()) };
    if (dateFrom || dateTo) {
      filter.createdAt = {};
      if (dateFrom) filter.createdAt.$gte = new Date(dateFrom);
      if (dateTo) filter.createdAt.$lte = new Date(dateTo);
    }
    if (req.user.role !== 'admin') filter.assignedTo = req.user._id;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [tickets, total] = await Promise.all([
      Ticket.find(filter)
        .populate('assignedTo', 'name email avatar')
        .populate('department', 'name')
        .populate('createdBy', 'name')
        .sort(q ? { score: { $meta: 'textScore' } } : { createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Ticket.countDocuments(filter),
    ]);

    res.json({ tickets, total, page: parseInt(page), totalPages: Math.ceil(total / parseInt(limit)) });
  } catch (error) {
    res.status(500).json({ message: 'Search failed', error: error.message });
  }
};

// @desc   Export tickets as CSV
// @route  GET /api/tickets/export
// @access Private/Admin
const exportTickets = async (req, res) => {
  try {
    const { status, priority, department, dateFrom, dateTo } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (department) filter.department = department;
    if (dateFrom || dateTo) {
      filter.createdAt = {};
      if (dateFrom) filter.createdAt.$gte = new Date(dateFrom);
      if (dateTo) filter.createdAt.$lte = new Date(dateTo);
    }

    const tickets = await Ticket.find(filter)
      .populate('assignedTo', 'name email')
      .populate('department', 'name')
      .populate('createdBy', 'name')
      .sort({ createdAt: -1 })
      .lean();

    const { Parser } = require('json2csv');
    const fields = [
      { label: 'Ticket ID', value: '_id' },
      { label: 'Title', value: 'title' },
      { label: 'Description', value: 'description' },
      { label: 'Category', value: 'category' },
      { label: 'Priority', value: 'priority' },
      { label: 'Status', value: 'status' },
      { label: 'Tags', value: (row) => (row.tags || []).join('; ') },
      { label: 'Assigned To', value: (row) => row.assignedTo?.name || 'Unassigned' },
      { label: 'Created By', value: (row) => row.createdBy?.name || 'Unknown' },
      { label: 'Department', value: (row) => row.department?.name || 'N/A' },
      { label: 'Points', value: 'pointsAwarded' },
      { label: 'Rating', value: (row) => row.customerRating || 'N/A' },
      { label: 'Due Date', value: (row) => row.dueDate ? new Date(row.dueDate).toISOString() : 'N/A' },
      { label: 'Created At', value: (row) => new Date(row.createdAt).toISOString() },
      { label: 'Resolved At', value: (row) => row.resolvedAt ? new Date(row.resolvedAt).toISOString() : 'N/A' },
    ];

    const parser = new Parser({ fields });
    const csv = parser.parse(tickets);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=tickets_export_${Date.now()}.csv`);
    res.send(csv);
  } catch (error) {
    res.status(500).json({ message: 'Export failed', error: error.message });
  }
};

module.exports = {
  createTicket,
  getAllTickets,
  getMyTickets,
  getRaisedTickets,
  getTicketById,
  updateTicketStatus,
  resolveTicket,
  rateTicket,
  deleteTicket,
  aiCategorize,
  aiPriority,
  aiSummary,
  getTicketHistory,
  assignTicket,
  updateTags,
  quickStatusUpdate,
  searchTickets,
  exportTickets,
};
