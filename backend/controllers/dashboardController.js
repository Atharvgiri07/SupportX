const mongoose = require('mongoose');
const User = require('../models/User');
const Ticket = require('../models/Ticket');
const Department = require('../models/Department');

// @desc   Overview counts for the admin dashboard (supports optional department filter)
// @route  GET /api/dashboard/stats?department=<departmentId>
// @access Private/Admin
const getStats = async (req, res) => {
  try {
    const { department } = req.query;
    const isValidDept = department && mongoose.Types.ObjectId.isValid(department);
    const deptFilter = isValidDept ? { department: new mongoose.Types.ObjectId(department) } : {};

    const [totalTickets, openTickets, inProgressTickets, resolvedTickets, closedTickets, overdueTickets, totalEmployees, totalDepartments] = await Promise.all([
      Ticket.countDocuments(deptFilter),
      Ticket.countDocuments({ ...deptFilter, status: 'Open' }),
      Ticket.countDocuments({ ...deptFilter, status: 'In Progress' }),
      Ticket.countDocuments({ ...deptFilter, status: 'Resolved' }),
      Ticket.countDocuments({ ...deptFilter, status: 'Closed' }),
      Ticket.countDocuments({
        ...deptFilter,
        status: { $in: ['Open', 'In Progress'] },
        dueDate: { $ne: null, $lt: new Date() },
      }),
      isValidDept
        ? User.countDocuments({ role: 'employee', department: new mongoose.Types.ObjectId(department) })
        : User.countDocuments({ role: 'employee' }),
      Department.countDocuments(),
    ]);

    res.json({
      totalTickets,
      openTickets,
      inProgressTickets,
      resolvedTickets,
      closedTickets,
      overdueTickets,
      totalEmployees,
      totalDepartments,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Data shaped for dashboard charts (supports optional department filter)
// @route  GET /api/dashboard/chart-data?department=<departmentId>
// @access Private/Admin
const getChartData = async (req, res) => {
  try {
    const { department } = req.query;
    const isValidDept = department && mongoose.Types.ObjectId.isValid(department);
    const matchStage = isValidDept
      ? { $match: { department: new mongoose.Types.ObjectId(department) } }
      : null;

    // Build pipelines with optional department filter
    const statusPipeline = [
      ...(matchStage ? [matchStage] : []),
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ];

    const priorityPipeline = [
      ...(matchStage ? [matchStage] : []),
      { $group: { _id: '$priority', count: { $sum: 1 } } },
    ];

    const departmentPipeline = [
      {
        $group: {
          _id: '$department',
          count: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: 'departments',
          localField: '_id',
          foreignField: '_id',
          as: 'dept',
        },
      },
      { $unwind: { path: '$dept', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          name: { $ifNull: ['$dept.name', 'Unassigned'] },
          count: 1,
          _id: 0,
        },
      },
    ];

    // Monthly trend — last 6 months (setDate before setMonth to avoid rollover bugs)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const trendPipeline = [
      { $match: { createdAt: { $gte: sixMonthsAgo }, ...(isValidDept ? { department: new mongoose.Types.ObjectId(department) } : {}) } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          created: { $sum: 1 },
          resolved: { $sum: { $cond: [{ $ne: ['$resolvedAt', null] }, 1, 0] } },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { month: '$_id', created: 1, resolved: 1, _id: 0 } },
    ];

    const [byStatus, byPriority, byDepartment, monthlyTrend] = await Promise.all([
      Ticket.aggregate(statusPipeline),
      Ticket.aggregate(priorityPipeline),
      Ticket.aggregate(departmentPipeline),
      Ticket.aggregate(trendPipeline),
    ]);

    res.json({ byStatus, byPriority, byDepartment, monthlyTrend });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc   Personal stats for the logged-in employee
// @route  GET /api/dashboard/my-stats
// @access Private
const getMyStats = async (req, res) => {
  try {
    const userId = req.user._id;
    const assigneeFilter = { assignedTo: userId };

    const [openTickets, inProgressTickets, resolvedTickets, closedTickets, overdueTickets, totalAssigned] = await Promise.all([
      Ticket.countDocuments({ ...assigneeFilter, status: 'Open' }),
      Ticket.countDocuments({ ...assigneeFilter, status: 'In Progress' }),
      Ticket.countDocuments({ ...assigneeFilter, status: 'Resolved' }),
      Ticket.countDocuments({ ...assigneeFilter, status: 'Closed' }),
      Ticket.countDocuments({
        ...assigneeFilter,
        status: { $in: ['Open', 'In Progress'] },
        dueDate: { $ne: null, $lt: new Date() },
      }),
      Ticket.countDocuments(assigneeFilter),
    ]);

    // Monthly trend for this employee — last 6 months
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const monthlyTrend = await Ticket.aggregate([
      { $match: { assignedTo: userId, createdAt: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          created: { $sum: 1 },
          resolved: { $sum: { $cond: [{ $ne: ['$resolvedAt', null] }, 1, 0] } },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { month: '$_id', created: 1, resolved: 1, _id: 0 } },
    ]);

    // Status distribution for pie chart
    const byStatus = await Ticket.aggregate([
      { $match: { assignedTo: userId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    res.json({
      totalTickets: totalAssigned,
      openTickets,
      inProgressTickets,
      resolvedTickets,
      closedTickets,
      overdueTickets,
      performanceScore: req.user.performanceScore || 0,
      totalResolved: req.user.totalResolved || 0,
      byStatus,
      monthlyTrend,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

module.exports = { getStats, getChartData, getMyStats };
