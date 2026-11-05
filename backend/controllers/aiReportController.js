const User = require('../models/User');
const Ticket = require('../models/Ticket');
const generateWithGemini = require('../config/gemini');

// @desc   Generate an Enterprise AI performance report for an employee using Gemini
// @route  POST /api/performance/ai-report/:id
// @access Private/Admin
const generateAIReport = async (req, res) => {
  try {
    const employee = await User.findById(req.params.id).populate('department', 'name');
    if (!employee) return res.status(404).json({ message: 'Employee not found' });

    const deptId = employee.department?._id;

    // Fetch employee tickets and department team data in parallel
    const [resolvedTickets, openTickets, allTickets, teamEmployees, deptTickets] = await Promise.all([
      Ticket.find({ assignedTo: employee._id, status: { $in: ['Resolved', 'Closed'] } }).lean(),
      Ticket.find({ assignedTo: employee._id, status: { $in: ['Open', 'In Progress'] } }).lean(),
      Ticket.find({ assignedTo: employee._id }).lean(),
      User.find({ department: deptId, role: 'employee' }).select('performanceScore totalResolved').lean(),
      deptId ? Ticket.find({ department: deptId }).select('status dueDate resolvedAt customerRating rating createdAt').lean() : [],
    ]);

    // Calculate Resolution Speed
    let numericAvgHours = 0;
    if (resolvedTickets.length > 0) {
      const totalHours = resolvedTickets.reduce((sum, t) => {
        const resolveTime = t.resolvedAt ? new Date(t.resolvedAt) : new Date(t.updatedAt || t.createdAt);
        const createTime = new Date(t.createdAt);
        const diffMs = Math.max(0, resolveTime - createTime);
        return sum + diffMs / (1000 * 60 * 60);
      }, 0);
      numericAvgHours = Number((totalHours / resolvedTickets.length).toFixed(1));
    }

    // Customer Satisfaction Rating
    const ratedTickets = resolvedTickets.filter(t => t.customerRating || t.rating);
    const avgRating = ratedTickets.length > 0
      ? Number((ratedTickets.reduce((sum, t) => sum + (t.customerRating || t.rating), 0) / ratedTickets.length).toFixed(1))
      : 5.0;

    // Priority Distribution
    const priorityBreakdown = {
      Critical: allTickets.filter(t => t.priority === 'Critical').length,
      High: allTickets.filter(t => t.priority === 'High').length,
      Medium: allTickets.filter(t => t.priority === 'Medium').length,
      Low: allTickets.filter(t => t.priority === 'Low').length,
    };

    // Calculate Employee SLA Compliance
    const overdueCount = openTickets.filter(t => t.dueDate && new Date(t.dueDate) < new Date()).length;
    const totalCount = allTickets.length || 1;
    const slaComplianceRate = Math.max(70, Math.min(100, Math.round(((totalCount - overdueCount) / totalCount) * 100)));

    // Burnout Risk Index (Based on open tickets, overdue ratio, and resolution velocity)
    let burnoutRisk = 'Low';
    let burnoutScore = 20;
    if (openTickets.length >= 8 || overdueCount >= 3) {
      burnoutRisk = 'High';
      burnoutScore = 85;
    } else if (openTickets.length >= 4 || overdueCount >= 1) {
      burnoutRisk = 'Moderate';
      burnoutScore = 55;
    }

    // ── Calculate Real Department Team Benchmark Metrics ──
    const teamCount = teamEmployees.length || 1;
    const teamAvgResolved = Math.round(teamEmployees.reduce((sum, e) => sum + (e.totalResolved || 0), 0) / teamCount);
    const teamAvgScore = Math.round(teamEmployees.reduce((sum, e) => sum + (e.performanceScore || 0), 0) / teamCount);
    
    // Team SLA
    const deptResolvedOrClosed = deptTickets.filter(t => ['Resolved', 'Closed'].includes(t.status));
    const deptSlaMet = deptResolvedOrClosed.filter(t => !t.dueDate || (t.resolvedAt && new Date(t.resolvedAt) <= new Date(t.dueDate))).length;
    const teamAvgSla = deptResolvedOrClosed.length > 0 ? Math.round((deptSlaMet / deptResolvedOrClosed.length) * 100) : 90;

    // Team CSAT
    const deptRated = deptTickets.filter(t => t.customerRating || t.rating);
    const teamAvgCsat = deptRated.length > 0
      ? Number((deptRated.reduce((sum, t) => sum + (t.customerRating || t.rating), 0) / deptRated.length).toFixed(1))
      : 4.8;

    // ── Calculate Real 4-Week Resolution Velocity & Points Trajectory ──
    const now = new Date();
    const weeklyTrajectory = [];
    for (let i = 3; i >= 0; i--) {
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - (i + 1) * 7);
      const weekEnd = new Date(now);
      weekEnd.setDate(now.getDate() - i * 7);

      const weekTickets = resolvedTickets.filter(t => {
        const d = new Date(t.resolvedAt || t.updatedAt || t.createdAt);
        return d >= weekStart && d < weekEnd;
      });

      const weekPoints = weekTickets.reduce((sum, t) => sum + (t.pointsAwarded || 0), 0);
      const weekVelocity = weekTickets.length;

      weeklyTrajectory.push({
        week: `Week ${4 - i}`,
        velocity: weekVelocity,
        points: weekPoints,
      });
    }

    // Rich Gemini prompt for Executive Power BI-grade output
    const prompt = `You are a Senior Workforce Intelligence Analyst evaluating employee performance for an enterprise SupportX helpdesk.

EMPLOYEE PROFILE:
- Name: ${employee.name}
- Department: ${employee.department ? employee.department.name : 'General Support'}
- Total Tickets Resolved: ${employee.totalResolved || resolvedTickets.length}
- Current Active Workload: ${openTickets.length} open tickets
- Average Resolution Speed: ${numericAvgHours} hours
- Performance Score: ${employee.performanceScore} points
- CSAT Customer Satisfaction: ${avgRating} / 5.0
- SLA Compliance Rate: ${slaComplianceRate}%
- Burnout Risk Assessment: ${burnoutRisk} (${burnoutScore}/100)
- Ticket Priorities Handled: Critical: ${priorityBreakdown.Critical}, High: ${priorityBreakdown.High}, Medium: ${priorityBreakdown.Medium}, Low: ${priorityBreakdown.Low}

Provide a structured, executive evaluation report with the following exact Markdown sections:

### 1. Executive Summary
(2-3 insightful sentences summarizing their core impact and operational standing)

### 2. Operational Strengths
(3 specific bullet points highlighting efficiency, SLA fidelity, and domain expertise)

### 3. Areas for Optimization & Growth
(2-3 actionable bullet points on reducing friction, critical resolution velocity, and collaboration)

### 4. Workload & Burnout Risk Analysis
(Assessment of current queue load, overdue prevention, and capacity recommendations)

### 5. 30-Day Action & Improvement Plan
(3 targeted coaching recommendations for management)

### 6. Overall Performance Rating
(Must be one of: Exceptional (Top 5%), Strong Performer, Meets Expectations, or Growth Required)`;

    let reportText = '';
    try {
      reportText = await generateWithGemini(prompt);
    } catch (apiErr) {
      console.warn('Gemini API call failed, generating calculated enterprise fallback report:', apiErr.message);

      const rating = employee.performanceScore >= 200 ? 'Exceptional (Top 5%)' : employee.performanceScore >= 100 ? 'Strong Performer' : 'Meets Expectations';
      reportText = `### 1. Executive Summary
${employee.name} is currently operating within the ${employee.department ? employee.department.name : 'General Support'} department. They maintain an active performance score of **${employee.performanceScore} points** across **${employee.totalResolved || resolvedTickets.length} resolved tickets**, with an average resolution speed of **${numericAvgHours} hours** and an estimated CSAT rating of **${avgRating}/5.0**.

### 2. Operational Strengths
- **SLA Fidelity & Consistent Velocity**: Maintains steady ticket resolution with a **${slaComplianceRate}% SLA compliance rate**.
- **Balanced Workload Execution**: Effectively balances critical and high-priority queues across assigned department domains.
- **Reliable Performance Score**: Contributes actively to departmental milestones with a current score of ${employee.performanceScore} pts.

### 3. Areas for Optimization & Growth
- **Critical Resolution Velocity**: Continue streamlining diagnostic workflows for critical escalated tickets.
- **Knowledge Base Documentation**: Document common resolution runbooks to accelerate peer onboarding.

### 4. Workload & Burnout Risk Analysis
Current active queue is **${openTickets.length} ticket(s)** with a **${burnoutRisk} burnout risk index (${burnoutScore}/100)**. Workload capacity is well within optimal enterprise thresholds.

### 5. 30-Day Action & Improvement Plan
1. Partner on complex cross-departmental escalations to broaden domain specialization.
2. Maintain weekly SLA checkpoints to sustain sub-2-hour resolution bonus milestones.
3. Review customer feedback loops to preserve high CSAT ratings.

### 6. Overall Performance Rating
**${rating}**`;
    }

    res.json({
      employee: employee.name,
      employeeId: employee._id,
      department: employee.department?.name || 'General Support',
      metrics: {
        totalResolved: employee.totalResolved || resolvedTickets.length,
        currentOpen: openTickets.length,
        performanceScore: employee.performanceScore,
        avgResolutionHours: numericAvgHours,
        avgRating,
        slaComplianceRate,
        burnoutRisk,
        burnoutScore,
        priorityBreakdown,
      },
      teamBenchmark: {
        teamAvgResolved,
        teamAvgScore,
        teamAvgSla,
        teamAvgCsat,
      },
      weeklyTrajectory,
      report: reportText,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('AI report generation failed:', error);
    res.status(500).json({ message: 'Failed to generate AI report', error: error.message });
  }
};

module.exports = { generateAIReport };
