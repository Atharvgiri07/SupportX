const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { requireAdmin } = require('../middleware/rbac');
const { getDepartmentMetrics } = require('../services/departmentAnalyticsService');
const { generateDepartmentInsights } = require('../services/aiTicketService');

// @desc   Get department performance metrics
// @route  GET /api/dashboard/department-performance
// @access Private/Admin
router.get('/department-performance', protect, requireAdmin, async (req, res) => {
  try {
    const metrics = await getDepartmentMetrics();
    res.json(metrics);
  } catch (error) {
    res.status(500).json({ message: 'Failed to get department metrics', error: error.message });
  }
});

// @desc   Generate AI insights for a department
// @route  POST /api/dashboard/department-insights
// @access Private/Admin
router.post('/department-insights', protect, requireAdmin, async (req, res) => {
  try {
    const { departmentName, metrics } = req.body;
    if (!departmentName || !metrics) {
      return res.status(400).json({ message: 'Department name and metrics are required' });
    }
    const insights = await generateDepartmentInsights(departmentName, metrics);
    res.json(insights);
  } catch (error) {
    res.status(500).json({ message: 'Failed to generate AI insights', error: error.message });
  }
});

module.exports = router;
