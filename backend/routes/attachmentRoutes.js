const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const upload = require('../middleware/upload');
const {
  uploadAttachments,
  getAttachments,
  deleteAttachment,
  downloadAttachment,
} = require('../controllers/attachmentController');

// Ticket attachment routes
router.post('/tickets/:id/attachments', protect, upload.array('files', 5), uploadAttachments);
router.get('/tickets/:id/attachments', protect, getAttachments);

// Individual attachment routes
router.delete('/attachments/:id', protect, deleteAttachment);
router.get('/attachments/:id/download', protect, downloadAttachment);

module.exports = router;
