const generateWithGemini = require('../config/gemini');
const Ticket = require('../models/Ticket');
const Article = require('../models/Article');
const Department = require('../models/Department');
const Category = require('../models/Category');

// @desc   AI Chatbot - answer user questions
// @route  POST /api/ai/chat
// @access Private
const aiChat = async (req, res) => {
  try {
    const { message, conversationHistory } = req.body;
    if (!message) return res.status(400).json({ message: 'Message is required' });

    // Get system context
    const departments = await Department.find().select('name').lean();
    const categories = await Category.find({ isActive: true }).select('name').lean();

    // Get user's recent tickets for context
    const userTickets = await Ticket.find({ 
      $or: [{ assignedTo: req.user._id }, { createdBy: req.user._id }] 
    })
      .select('title status priority')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    // Search knowledge base for relevant articles
    let relevantArticles = [];
    try {
      relevantArticles = await Article.find(
        { $text: { $search: message }, status: 'published' },
        { score: { $meta: 'textScore' } }
      )
        .sort({ score: { $meta: 'textScore' } })
        .limit(3)
        .select('title category')
        .lean();
    } catch (e) {
      // Text search might fail if no text index, that's OK
    }

    const historyText = (conversationHistory || [])
      .slice(-6)
      .map((msg) => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`)
      .join('\n');

    const prompt = `You are SupportX AI Assistant — a helpful chatbot for an enterprise helpdesk system. 
You help users with:
- Understanding how the system works
- Troubleshooting common issues
- Suggesting which department/category to use for tickets
- Answering questions about ticket statuses

System Context:
- Available Departments: ${departments.map((d) => d.name).join(', ') || 'None configured'}
- Available Categories: ${categories.map((c) => c.name).join(', ') || 'None configured'}
- User's Recent Tickets: ${userTickets.length > 0 ? userTickets.map((t) => `"${t.title}" (${t.status})`).join(', ') : 'None'}
${relevantArticles.length > 0 ? `- Relevant Knowledge Base Articles: ${relevantArticles.map((a) => `"${a.title}" (${a.category})`).join(', ')}` : ''}

${historyText ? `Previous Conversation:\n${historyText}\n` : ''}

User's Message: "${message}"

Respond helpfully and concisely. If the user describes a problem that should be a ticket, suggest creating one and recommend the appropriate department and category. Use markdown formatting for better readability. Keep responses under 300 words.`;

    const response = await generateWithGemini(prompt);
    res.json({ 
      reply: response, 
      suggestedArticles: relevantArticles,
      timestamp: new Date().toISOString() 
    });
  } catch (error) {
    res.status(500).json({ message: 'AI chat failed', error: error.message });
  }
};

module.exports = { aiChat };
