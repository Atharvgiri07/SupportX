const mongoose = require('mongoose');
const generateWithGemini = require('../config/gemini');
const Ticket = require('../models/Ticket');
const {
  SLA_HOURS,
  ACTION_START_MARKER,
  getOrganizationMetadata,
  gatherCopilotContext,
  buildSystemInstruction,
  buildGeminiContents,
  parseAndValidateCopilotOutput,
  ensureExplicitActionFallback,
  buildFallbackResponse,
} = require('../services/aiCopilotService');

const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY_ITEMS = 10;

const sanitizeHistory = (history) => {
  if (!Array.isArray(history)) return [];
  return history
    .slice(-MAX_HISTORY_ITEMS)
    .filter((item) => item && (item.role === 'user' || item.role === 'assistant') && typeof item.content === 'string')
    .map((item) => ({
      role: item.role,
      content: item.content.trim().slice(0, 1500),
    }))
    .filter((item) => item.content.length > 0);
};

const writeSseEvent = (res, event, data) => {
  if (res.writableEnded || res.destroyed) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
};

// @desc   Get Copilot workspace metadata (departments, categories, SLA policy, queue summary)
// @route  GET /api/ai/copilot-context
// @access Private
const getCopilotContext = async (req, res) => {
  try {
    const [{ departments, categories }, openCount, overdueCount] = await Promise.all([
      getOrganizationMetadata(),
      Ticket.countDocuments(
        req.user.role === 'admin'
          ? { status: { $in: ['Open', 'In Progress'] } }
          : { $or: [{ assignedTo: req.user._id }, { createdBy: req.user._id }], status: { $in: ['Open', 'In Progress'] } }
      ),
      Ticket.countDocuments(
        req.user.role === 'admin'
          ? { status: { $in: ['Open', 'In Progress'] }, dueDate: { $lt: new Date() } }
          : { $or: [{ assignedTo: req.user._id }, { createdBy: req.user._id }], status: { $in: ['Open', 'In Progress'] }, dueDate: { $lt: new Date() } }
      ),
    ]);

    res.json({
      role: req.user.role,
      departments: departments.map((d) => ({ _id: d._id, name: d.name })),
      categories: categories.map((c) => ({ _id: c._id, name: c.name })),
      slaHours: SLA_HOURS,
      stats: { openCount, overdueCount },
      aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'your_gemini_api_key_here'),
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load copilot context' });
  }
};

// @desc   AI Support Copilot chat (supports SSE streaming & structured JSON)
// @route  POST /api/ai/chat
// @access Private
const aiChat = async (req, res) => {
  const { message, conversationHistory, ticketId, stream } = req.body || {};

  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ message: 'Message is required' });
  }

  const cleanMessage = message.trim();
  if (cleanMessage.length > MAX_MESSAGE_LENGTH) {
    return res.status(400).json({ message: `Message exceeds maximum length of ${MAX_MESSAGE_LENGTH} characters` });
  }

  if (ticketId && !mongoose.Types.ObjectId.isValid(ticketId)) {
    return res.status(400).json({ message: 'Invalid ticket reference ID' });
  }

  const cleanHistory = sanitizeHistory(conversationHistory);
  const wantsStream = stream !== false && req.headers.accept !== 'application/json';

  const abortController = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      abortController.abort(new Error('Client disconnected'));
    }
  });

  try {
    const context = await gatherCopilotContext({
      user: req.user,
      message: cleanMessage,
      ticketId,
    });

    const systemInstruction = buildSystemInstruction({ user: req.user, context });
    const contents = buildGeminiContents(cleanHistory, cleanMessage);

    const metaBase = {
      suggestedArticles: context.kbArticles.map(({ _id, title, category }) => ({ _id, title, category })),
      referencedTickets: context.focusedTicket ? [context.focusedTicket] : (context.intent.wantsTicketList ? context.recentTickets.slice(0, 5) : []),
      departments: context.departments.map((d) => ({ _id: d._id, name: d.name })),
      categories: context.categories.map((c) => ({ _id: c._id, name: c.name })),
      unauthorizedTicketRequested: context.unauthorizedTicketRequested,
    };

    if (!wantsStream) {
      try {
        const rawText = await generateWithGemini({
          systemInstruction,
          contents,
          temperature: 0.35,
          maxOutputTokens: 1200,
          timeoutMs: 18000,
          signal: abortController.signal,
        });

        const parsed = parseAndValidateCopilotOutput(rawText, context, req.user);
        const action = ensureExplicitActionFallback({
          action: parsed.action,
          message: cleanMessage,
          history: cleanHistory,
          context,
        });
        return res.json({
          reply: parsed.cleanText,
          action,
          ...metaBase,
          fallback: false,
          timestamp: new Date().toISOString(),
        });
      } catch (aiErr) {
        if (abortController.signal.aborted) return;
        console.warn('AI Copilot falling back to DB-backed responder:', aiErr.message);
        const fallback = buildFallbackResponse({ message: cleanMessage, context });
        return res.json({
          ...fallback,
          ...metaBase,
          timestamp: new Date().toISOString(),
        });
      }
    }

    // Streaming SSE response
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();

    // Send initial metadata immediately so UI has departments/categories/tickets ready
    writeSseEvent(res, 'context', metaBase);

    const keepTail = ACTION_START_MARKER.length - 1;
    let pendingBuffer = '';
    let actionStarted = false;

    try {
      const { text: rawText, model } = await generateWithGemini.streamWithGemini({
        systemInstruction,
        contents,
        temperature: 0.35,
        maxOutputTokens: 1200,
        timeoutMs: 25000,
        signal: abortController.signal,
        onChunk: (delta) => {
          if (actionStarted || abortController.signal.aborted) return;
          pendingBuffer += delta;

          const markerIdx = pendingBuffer.indexOf(ACTION_START_MARKER);
          if (markerIdx !== -1) {
            const safePrefix = pendingBuffer.slice(0, markerIdx);
            if (safePrefix) {
              writeSseEvent(res, 'chunk', { text: safePrefix });
            }
            actionStarted = true;
            pendingBuffer = '';
            return;
          }

          if (pendingBuffer.length > keepTail) {
            const safeSlice = pendingBuffer.slice(0, pendingBuffer.length - keepTail);
            pendingBuffer = pendingBuffer.slice(pendingBuffer.length - keepTail);
            if (safeSlice) {
              writeSseEvent(res, 'chunk', { text: safeSlice });
            }
          }
        },
      });

      if (!actionStarted && pendingBuffer) {
        writeSseEvent(res, 'chunk', { text: pendingBuffer });
      }

      const parsed = parseAndValidateCopilotOutput(rawText, context, req.user);
      const action = ensureExplicitActionFallback({
        action: parsed.action,
        message: cleanMessage,
        history: cleanHistory,
        context,
      });
      writeSseEvent(res, 'done', {
        reply: parsed.cleanText,
        action,
        model,
        fallback: false,
        timestamp: new Date().toISOString(),
      });
      return res.end();
    } catch (streamErr) {
      if (abortController.signal.aborted) {
        return res.end();
      }
      console.warn('AI Copilot stream fallback triggered:', streamErr.message);
      const fallback = buildFallbackResponse({ message: cleanMessage, context });
      writeSseEvent(res, 'chunk', { text: fallback.reply, replace: true });
      writeSseEvent(res, 'done', {
        ...fallback,
        timestamp: new Date().toISOString(),
      });
      return res.end();
    }
  } catch (error) {
    console.error('AI Copilot error:', error.message);
    if (res.headersSent) {
      writeSseEvent(res, 'error', { message: 'AI Copilot could not complete the request. Please try again.' });
      return res.end();
    }
    return res.status(500).json({ message: 'AI Copilot failed to process request' });
  }
};

module.exports = { aiChat, getCopilotContext };
