const express = require('express');
const router = express.Router();
const { getStats, getChartData, getMyStats } = require('../controllers/dashboardController');
const { protect } = require('../middleware/auth');
const { requireAdmin } = require('../middleware/rbac');

router.get('/stats', protect, requireAdmin, getStats);
router.get('/chart-data', protect, requireAdmin, getChartData);
router.get('/my-stats', protect, getMyStats);

module.exports = router;
