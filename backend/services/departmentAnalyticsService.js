const mongoose = require('mongoose');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const Department = require('../models/Department');

/**
 * Gets comprehensive performance metrics for all departments.
 * Uses MongoDB aggregation pipelines for efficiency.
 */
const getDepartmentMetrics = async () => {
  const departments = await Department.find().lean();
  const now = new Date();

  const metrics = await Promise.all(
    departments.map(async (dept) => {
      const deptId = dept._id;

      // Aggregate ticket stats for this department
      const [ticketStats] = await Ticket.aggregate([
        { $match: { department: deptId } },
        {
          $group: {
            _id: null,
            totalTickets: { $sum: 1 },
            openTickets: {
              $sum: { $cond: [{ $eq: ['$status', 'Open'] }, 1, 0] },
            },
            inProgressTickets: {
              $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] },
            },
            resolvedTickets: {
              $sum: { $cond: [{ $in: ['$status', ['Resolved', 'Closed']] }, 1, 0] },
            },
            closedTickets: {
              $sum: { $cond: [{ $eq: ['$status', 'Closed'] }, 1, 0] },
            },
            overdueTickets: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $in: ['$status', ['Open', 'In Progress']] },
                      { $ne: ['$dueDate', null] },
                      { $lt: ['$dueDate', now] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            // SLA compliance: resolved before dueDate
            slaMetTickets: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $in: ['$status', ['Resolved', 'Closed']] },
                      { $ne: ['$dueDate', null] },
                      { $ne: ['$resolvedAt', null] },
                      { $lte: ['$resolvedAt', '$dueDate'] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            slaApplicableTickets: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $in: ['$status', ['Resolved', 'Closed']] },
                      { $ne: ['$dueDate', null] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            totalResolutionMs: {
              $sum: {
                $cond: [
                  { $ne: ['$resolvedAt', null] },
                  { $subtract: ['$resolvedAt', '$createdAt'] },
                  0,
                ],
              },
            },
            resolvedCount: {
              $sum: { $cond: [{ $ne: ['$resolvedAt', null] }, 1, 0] },
            },
            totalRating: {
              $sum: { $ifNull: ['$customerRating', 0] },
            },
            ratedCount: {
              $sum: { $cond: [{ $ne: ['$customerRating', null] }, 1, 0] },
            },
          },
        },
      ]);

      const stats = ticketStats || {
        totalTickets: 0, openTickets: 0, inProgressTickets: 0,
        resolvedTickets: 0, closedTickets: 0, overdueTickets: 0,
        slaMetTickets: 0, slaApplicableTickets: 0,
        totalResolutionMs: 0, resolvedCount: 0,
        totalRating: 0, ratedCount: 0,
      };

      // Employee stats
      const employees = await User.find({ department: deptId, role: 'employee' }).select('performanceScore').lean();
      const employeeCount = employees.length;
      const avgPerformanceScore = employeeCount > 0
        ? Number((employees.reduce((s, e) => s + (e.performanceScore || 0), 0) / employeeCount).toFixed(1))
        : 0;

      // Calculate derived metrics
      const slaCompliance = stats.slaApplicableTickets > 0
        ? Number(((stats.slaMetTickets / stats.slaApplicableTickets) * 100).toFixed(1))
        : 100;

      const avgResolutionHours = stats.resolvedCount > 0
        ? Number(((stats.totalResolutionMs / stats.resolvedCount) / 3600000).toFixed(1))
        : 0;

      const avgRating = stats.ratedCount > 0
        ? Number((stats.totalRating / stats.ratedCount).toFixed(1))
        : 0;

      return {
        _id: deptId,
        name: dept.name,
        totalTickets: stats.totalTickets,
        openTickets: stats.openTickets,
        inProgressTickets: stats.inProgressTickets,
        resolvedTickets: stats.resolvedTickets,
        closedTickets: stats.closedTickets,
        overdueTickets: stats.overdueTickets,
        slaCompliance,
        avgResolutionHours,
        avgRating,
        employeeCount,
        avgPerformanceScore,
      };
    })
  );

  return metrics;
};

module.exports = { getDepartmentMetrics };
