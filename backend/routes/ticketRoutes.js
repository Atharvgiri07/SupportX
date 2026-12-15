const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/ticketController');
const { addComment } = require('../controllers/commentController');
const { protect } = require('../middleware/auth');
const { requireAdmin } = require('../middleware/rbac');

// AI routes (must come before /:id to avoid param conflicts)
router.post('/ai-categorize', protect, aiCategorize);
router.post('/ai-priority', protect, aiPriority);

router.get('/search', protect, searchTickets);
router.get('/export', protect, requireAdmin, exportTickets);
router.post('/', protect, createTicket);
router.get('/', protect, requireAdmin, getAllTickets);
router.get('/my', protect, getMyTickets); // must come before '/:id'
router.get('/raised', protect, getRaisedTickets); // must come before '/:id'
router.get('/:id', protect, getTicketById);
router.get('/:id/history', protect, getTicketHistory);
router.post('/:id/ai-summary', protect, aiSummary);
router.put('/:id/assign', protect, requireAdmin, assignTicket);
router.put('/:id/status', protect, updateTicketStatus);
router.put('/:id/resolve', protect, resolveTicket);
router.put('/:id/rate', protect, requireAdmin, rateTicket);
router.patch('/:id/tags', protect, updateTags);
router.patch('/:id/quick-status', protect, quickStatusUpdate);
router.delete('/:id', protect, requireAdmin, deleteTicket);

router.post('/:id/comments', protect, addComment);

module.exports = router;
