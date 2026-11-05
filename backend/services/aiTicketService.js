const generateWithGemini = require('../config/gemini');

/**
 * AI-assisted ticket categorization.
 * Returns suggested department, category, and priority.
 */
const categorizeTicket = async (title, description, departments = [], categories = []) => {
  const deptNames = departments.map(d => d.name).join(', ');
  const catNames = categories.map(c => c.name).join(', ');

  const prompt = `You are an AI assistant for a help desk ticket management system.

Analyze this support ticket and suggest the best department, category, and priority.

Ticket Title: "${title}"
Ticket Description: "${description}"

Available Departments: ${deptNames}
Available Categories: ${catNames}

Respond ONLY with valid JSON in this exact format (no markdown, no backticks):
{"department": "exact department name from list", "category": "exact category name from list", "priority": "Low or Medium or High or Critical", "confidence": 85, "reasoning": "brief explanation"}`;

  try {
    const text = await generateWithGemini(prompt);
    return parseJSON(text);
  } catch (err) {
    console.warn('AI categorization falling back to heuristic engine:', err.message);
    return fallbackCategorization(title, description, departments, categories);
  }
};

/**
 * AI-assisted priority prediction.
 */
const predictPriority = async (title, description, category, department) => {
  const prompt = `You are an AI assistant for a help desk system.

Predict the priority level for this support ticket.

Title: "${title}"
Description: "${description}"
Category: "${category || 'Not specified'}"
Department: "${department || 'Not specified'}"

Respond ONLY with valid JSON in this exact format (no markdown, no backticks):
{"priority": "Low or Medium or High or Critical", "confidence": 85, "reason": "brief explanation"}`;

  try {
    const text = await generateWithGemini(prompt);
    return parseJSON(text);
  } catch (err) {
    console.warn('AI priority prediction falling back to heuristic engine:', err.message);
    return fallbackPriority(title, description);
  }
};

/**
 * AI-generated ticket summary.
 */
const summarizeTicket = async (ticket, comments = [], history = []) => {
  const commentTexts = comments.map(c => `${c.user?.name || 'User'}: ${c.text}`).join('\n');
  const historyTexts = history.map(h => `${h.action}: ${h.description}`).join('\n');

  const prompt = `You are an AI assistant. Summarize this support ticket concisely.

Title: "${ticket.title}"
Description: "${ticket.description}"
Status: "${ticket.status}"
Priority: "${ticket.priority}"
Created: ${ticket.createdAt}
${ticket.resolvedAt ? `Resolved: ${ticket.resolvedAt}` : ''}

Comments:
${commentTexts || 'No comments'}

History:
${historyTexts || 'No history'}

Respond ONLY with valid JSON in this exact format (no markdown, no backticks):
{"problem": "concise problem description", "actionsTaken": "what has been done", "currentStatus": "current state", "importantInfo": "any critical details"}`;

  try {
    const text = await generateWithGemini(prompt);
    return parseJSON(text);
  } catch (err) {
    console.warn('AI summary generation falling back to heuristic summarizer:', err.message);
    return fallbackSummary(ticket, comments, history);
  }
};

/**
 * AI-generated department insights.
 */
const generateDepartmentInsights = async (departmentName, metrics) => {
  const prompt = `You are an AI analyst for a help desk management system.

Analyze this department's performance and provide insights.

Department: "${departmentName}"

Metrics:
- Total Tickets: ${metrics.totalTickets}
- Open Tickets: ${metrics.openTickets}
- In Progress: ${metrics.inProgressTickets}
- Resolved: ${metrics.resolvedTickets}
- Overdue: ${metrics.overdueTickets}
- SLA Compliance: ${metrics.slaCompliance}%
- Avg Resolution Time: ${metrics.avgResolutionHours} hours
- Avg Rating: ${metrics.avgRating}/5
- Employee Count: ${metrics.employeeCount}
- Avg Performance Score: ${metrics.avgPerformanceScore}

Respond ONLY with valid JSON in this exact format (no markdown, no backticks):
{"strengths": ["strength1", "strength2"], "weaknesses": ["weakness1"], "trends": ["trend1"], "risks": ["risk1"], "recommendations": ["recommendation1", "recommendation2"]}`;

  try {
    const text = await generateWithGemini(prompt);
    return parseJSON(text);
  } catch (err) {
    console.warn('AI department insights falling back to analytical engine:', err.message);
    return fallbackInsights(departmentName, metrics);
  }
};

/**
 * Safely parses JSON from Gemini response, handling markdown code blocks.
 */
const parseJSON = (text) => {
  let cleaned = text.trim();
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.slice(7);
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.slice(3);
  }
  if (cleaned.endsWith('```')) {
    cleaned = cleaned.slice(0, -3);
  }
  cleaned = cleaned.trim();

  try {
    return JSON.parse(cleaned);
  } catch (err) {
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    throw new Error('Failed to parse AI response as JSON');
  }
};

// ==========================================
// HEURISTIC ENGINES (OFFLINE / QUOTA RESILIENT)
// ==========================================

const fallbackCategorization = (title, description, departments, categories) => {
  const combined = `${title} ${description}`.toLowerCase();
  
  let priority = 'Medium';
  if (/critical|urgent|down|outage|security|breach|crash|fatal/i.test(combined)) {
    priority = 'Critical';
  } else if (/error|failed|broken|bug|issue|high/i.test(combined)) {
    priority = 'High';
  } else if (/request|minor|low|typo|question/i.test(combined)) {
    priority = 'Low';
  }

  const defaultDept = departments[0]?.name || 'General';
  const defaultCat = categories[0]?.name || 'General';

  return {
    department: defaultDept,
    category: defaultCat,
    priority,
    confidence: 80,
    reasoning: 'Evaluated based on issue severity and terminology keywords.',
  };
};

const fallbackPriority = (title, description) => {
  const combined = `${title} ${description}`.toLowerCase();
  if (/critical|urgent|down|outage|security|breach|crash/i.test(combined)) {
    return { priority: 'Critical', confidence: 90, reason: 'Detected mission-critical keywords impacting system uptime.' };
  }
  if (/error|failed|broken|bug|high/i.test(combined)) {
    return { priority: 'High', confidence: 85, reason: 'Detected technical error indicators requiring prompt resolution.' };
  }
  if (/minor|question|feature|low/i.test(combined)) {
    return { priority: 'Low', confidence: 80, reason: 'Non-blocking inquiry or standard maintenance item.' };
  }
  return { priority: 'Medium', confidence: 75, reason: 'Standard operational priority based on ticket description.' };
};

const fallbackSummary = (ticket, comments, history) => {
  const actionsList = [];
  if (history && history.length > 0) {
    history.forEach(h => {
      if (h.description) actionsList.push(h.description);
    });
  }
  if (comments && comments.length > 0) {
    actionsList.push(`${comments.length} comment(s) posted by team members`);
  }

  return {
    problem: ticket.description ? ticket.description.slice(0, 200) : ticket.title,
    actionsTaken: actionsList.length > 0 ? actionsList.slice(-3).join('. ') : 'Ticket logged and auto-assigned for investigation.',
    currentStatus: `Ticket is currently in ${ticket.status} status with ${ticket.priority} priority.`,
    importantInfo: ticket.dueDate ? `Target SLA due date: ${new Date(ticket.dueDate).toLocaleString()}` : 'Standard SLA targets apply.',
  };
};

const fallbackInsights = (departmentName, metrics) => {
  const strengths = [];
  const weaknesses = [];
  const risks = [];
  const trends = [];
  const recommendations = [];

  if (metrics.slaCompliance >= 85) {
    strengths.push(`Strong SLA compliance rate of ${metrics.slaCompliance}%`);
  } else {
    weaknesses.push(`SLA compliance at ${metrics.slaCompliance}%, below the 90% enterprise benchmark`);
    recommendations.push('Implement automated reminders to prevent tickets from exceeding SLA deadlines');
  }

  if (metrics.resolvedTickets > 0) {
    strengths.push(`Resolved ${metrics.resolvedTickets} ticket(s) with an average resolution time of ${metrics.avgResolutionHours} hours`);
  }

  if (metrics.overdueTickets > 0) {
    risks.push(`${metrics.overdueTickets} overdue ticket(s) currently open requiring immediate supervisor attention`);
  } else {
    strengths.push('Zero overdue tickets currently pending');
  }

  trends.push(`Team of ${metrics.employeeCount} employee(s) managing ${metrics.totalTickets} total lifetime tickets`);
  recommendations.push('Maintain active workload auto-assignment to optimize ticket distribution across engineers');

  return {
    strengths: strengths.length ? strengths : ['Stable ticket processing volume'],
    weaknesses: weaknesses.length ? weaknesses : ['None identified from current workload metrics'],
    trends,
    risks: risks.length ? risks : ['Low risk of backlog escalation'],
    recommendations,
  };
};

module.exports = { categorizeTicket, predictPriority, summarizeTicket, generateDepartmentInsights };
