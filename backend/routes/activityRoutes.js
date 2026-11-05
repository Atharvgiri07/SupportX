const express = require('express');
const router = express.Router();
const { getActivityLogs } = require('../controllers/activityController');
const { protect } = require('../middleware/auth');
const { requireAdmin } = require('../middleware/rbac');

router.get('/', protect, requireAdmin, getActivityLogs);

module.exports = router;
