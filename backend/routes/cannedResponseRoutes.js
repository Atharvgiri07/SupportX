const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { requireAdmin } = require('../middleware/rbac');
const {
  getCannedResponses,
  createCannedResponse,
  updateCannedResponse,
  deleteCannedResponse,
} = require('../controllers/cannedResponseController');

router.get('/', protect, getCannedResponses);
router.post('/', protect, requireAdmin, createCannedResponse);
router.put('/:id', protect, requireAdmin, updateCannedResponse);
router.delete('/:id', protect, requireAdmin, deleteCannedResponse);

module.exports = router;
