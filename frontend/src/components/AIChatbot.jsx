import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-toastify';
import CopilotLogo from './copilot/CopilotLogo';
import CopilotAmbientBg from './copilot/CopilotAmbientBg';
import { formatTicketKey } from '../utils/ticketFormat';
import {
  FiX,
  FiSend,
  FiSquare,
  FiCopy,
  FiCheck,
  FiRefreshCw,
  FiPlus,
  FiMaximize2,
  FiMinimize2,
  FiTool,
  FiPlusCircle,
  FiList,
  FiClock,
  FiFileText,
  FiBook,
  FiArrowRight,
  FiAlertCircle,
  FiCheckCircle,
} from 'react-icons/fi';
import './AIChatbot.css';

const SLA_LABELS = {
  Critical: '4h SLA',
  High: '24h SLA',
  Medium: '48h SLA',
  Low: '72h SLA',
};

const createWelcomeMessage = (user) => ({
  id: 'welcome',
  role: 'assistant',
  content: `Hello **${user?.name || 'there'}** — I'm your **SupportX AI Copilot**. I can help troubleshoot technical issues, inspect your authorized tickets and SLAs, summarize ticket threads, or prepare a support ticket for confirmation.`,
  timestamp: new Date().toISOString(),
});

const formatTime = (iso) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
};

const CodeBlock = ({ inline, className, children, ...props }) => {
  const [copied, setCopied] = useState(false);
  const codeText = String(children || '').replace(/\n$/, '');
  const match = /language-(\w+)/.exec(className || '');

  if (inline) {
    return (
      <code className="copilot-inline-code" {...props}>
        {children}
      </code>
    );
  }

  const handleCopyCode = () => {
    navigator.clipboard.writeText(codeText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="copilot-code-block">
      <div className="copilot-code-header">
        <span>{match ? match[1] : 'code'}</span>
        <button type="button" onClick={handleCopyCode} className="copilot-code-copy">
          {copied ? <><FiCheck size={12} /> Copied</> : <><FiCopy size={12} /> Copy</>}
        </button>
      </div>
      <pre>
        <code className={className} {...props}>
          {codeText}
        </code>
      </pre>
    </div>
  );
};

const TicketDraftCard = ({ action, departments, categories, onCreated, onOpenTicket }) => {
  const [form, setForm] = useState({
    title: action.draft?.title || '',
    description: action.draft?.description || '',
    departmentId: action.draft?.departmentId || departments[0]?._id || '',
    category: action.draft?.category || categories[0]?.name || '',
    priority: action.draft?.priority || 'Medium',
    tags: action.draft?.tags || [],
  });
  const [submitting, setSubmitting] = useState(false);
  const [createdTicket, setCreatedTicket] = useState(action.createdTicket || null);

  useEffect(() => {
    if (!form.departmentId && departments.length > 0) {
      setForm((prev) => ({ ...prev, departmentId: departments[0]._id }));
    }
    if (!form.category && categories.length > 0) {
      setForm((prev) => ({ ...prev, category: categories[0].name }));
    }
  }, [departments, categories, form.departmentId, form.category]);

  const handleConfirmCreate = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim() || !form.departmentId || !form.category) {
      toast.warning('Please fill title, description, department, and category');
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await api.post('/tickets', {
        title: form.title.trim(),
        description: form.description.trim(),
        department: form.departmentId,
        category: form.category,
        priority: form.priority,
        tags: form.tags,
      });
      const ticket = data.ticket || data;
      setCreatedTicket(ticket);
      onCreated?.(ticket, data.assignmentInfo);
      toast.success('Ticket created & auto-assigned!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not create ticket');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdTicket) {
    return (
      <motion.div
        className="copilot-action-card created"
        initial={{ opacity: 0, scale: 0.96, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="copilot-action-head">
          <span className="copilot-success-ring">
            <FiCheckCircle size={15} />
          </span>
          <span>Ticket Created Successfully</span>
          <span className="copilot-ticket-id">{formatTicketKey(createdTicket)}</span>
        </div>
        <div className="copilot-created-body">
          <strong>{createdTicket.title}</strong>
          <div className="copilot-created-meta">
            <span>Status: <b>{createdTicket.status}</b></span>
            <span>Priority: <b>{createdTicket.priority}</b></span>
            <span>Assignee: <b>{createdTicket.assignedTo?.name || 'Unassigned'}</b></span>
          </div>
          <button
            type="button"
            onClick={() => onOpenTicket?.(createdTicket._id)}
            className="copilot-link-btn"
          >
            Open Ticket <FiArrowRight size={13} />
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.form
      className="copilot-action-card"
      onSubmit={handleConfirmCreate}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
    >
      <div className="copilot-action-head">
        <FiPlusCircle size={15} />
        <span>Ticket Creation Preview (Review & Confirm)</span>
      </div>

      {action.missingFields?.length > 0 && (
        <div className="copilot-missing-note">
          Tip: You may want to specify: {action.missingFields.join(', ')}
        </div>
      )}

      <div className="copilot-draft-field">
        <label>Title</label>
        <input
          type="text"
          value={form.title}
          onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
          placeholder="Concise summary of the issue"
          required
        />
      </div>

      <div className="copilot-draft-field">
        <label>Description</label>
        <textarea
          rows={3}
          value={form.description}
          onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
          placeholder="Detailed problem description and troubleshooting notes"
          required
        />
      </div>

      <div className="copilot-draft-grid">
        <div className="copilot-draft-field">
          <label>Department</label>
          <select
            value={form.departmentId}
            onChange={(e) => setForm((p) => ({ ...p, departmentId: e.target.value }))}
            required
          >
            <option value="" disabled>Select</option>
            {departments.map((d) => (
              <option key={d._id} value={d._id}>{d.name}</option>
            ))}
          </select>
        </div>

        <div className="copilot-draft-field">
          <label>Category</label>
          <select
            value={form.category}
            onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
            required
          >
            <option value="" disabled>Select</option>
            {categories.map((c) => (
              <option key={c._id} value={c.name}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className="copilot-draft-field">
          <label>Priority</label>
          <select
            value={form.priority}
            onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
          >
            {['Low', 'Medium', 'High', 'Critical'].map((p) => (
              <option key={p} value={p}>{p} ({SLA_LABELS[p]})</option>
            ))}
          </select>
        </div>
      </div>

      <div className="copilot-draft-actions">
        <button type="submit" className="btn btn-primary btn-sm copilot-micro-btn" disabled={submitting}>
          {submitting ? 'Creating Ticket...' : 'Confirm & Create Ticket'}
        </button>
      </div>
    </motion.form>
  );
};

const ReplyDraftCard = ({ action, onPostedSuccess }) => {
  const [replyText, setReplyText] = useState(action.replyText || '');
  const [isResolution, setIsResolution] = useState(Boolean(action.isResolution));
  const [posting, setPosting] = useState(false);
  const [posted, setPosted] = useState(false);

  const handlePostReply = async () => {
    if (!replyText.trim() || !action.ticketId) return;
    setPosting(true);
    try {
      await api.post(`/tickets/${action.ticketId}/comments`, {
        text: replyText.trim(),
        isResolution,
      });
      setPosted(true);
      onPostedSuccess?.();
      toast.success('Reply posted to ticket');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to post reply');
    } finally {
      setPosting(false);
    }
  };

  return (
    <motion.div
      className={`copilot-action-card${posted ? ' created' : ''}`}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
    >
      <div className="copilot-action-head">
        <FiFileText size={15} />
        <span>Draft Reply for {formatTicketKey(action.ticketId)}</span>
      </div>
      <textarea
        className="copilot-reply-textarea"
        rows={3}
        value={replyText}
        onChange={(e) => setReplyText(e.target.value)}
        disabled={posted}
      />
      <div className="copilot-reply-footer">
        <label className="copilot-res-check">
          <input
            type="checkbox"
            checked={isResolution}
            onChange={(e) => setIsResolution(e.target.checked)}
            disabled={posted}
          />
          Mark as resolution note
        </label>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm copilot-micro-btn"
            onClick={() => {
              navigator.clipboard.writeText(replyText);
              toast.success('Copied reply draft');
            }}
          >
            <FiCopy size={12} /> Copy
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm copilot-micro-btn"
            disabled={posting || posted || !replyText.trim()}
            onClick={handlePostReply}
          >
            {posted ? 'Posted' : posting ? 'Posting...' : 'Post to Ticket'}
          </button>
        </div>
      </div>
    </motion.div>
  );
};

const AIChatbot = () => {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const storageKey = user?._id ? `supportx_copilot_${user._id}` : null;

  const [isOpen, setIsOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState(() => {
    if (storageKey) {
      try {
        const saved = sessionStorage.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {
        // ignore storage errors
      }
    }
    return [createWelcomeMessage(user)];
  });
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [hasFirstToken, setHasFirstToken] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedMsgId, setCopiedMsgId] = useState(null);
  const [actionSuccessPulse, setActionSuccessPulse] = useState(false);
  const [sendBurst, setSendBurst] = useState(false);
  const [copilotMeta, setCopilotMeta] = useState({
    departments: [],
    categories: [],
    stats: { openCount: 0, overdueCount: 0 },
    aiConfigured: true,
    loaded: false,
  });

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const abortRef = useRef(null);
  const successTimerRef = useRef(null);

  const activeTicketId = useMemo(() => {
    const match = location.pathname.match(/^\/tickets\/([a-f0-9]{24})$/i);
    return match ? match[1] : null;
  }, [location.pathname]);

  const triggerSuccessState = useCallback(() => {
    setActionSuccessPulse(true);
    if (successTimerRef.current) clearTimeout(successTimerRef.current);
    successTimerRef.current = setTimeout(() => {
      setActionSuccessPulse(false);
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
    };
  }, []);

  // Derive visual Copilot logo & ambient state
  const copilotVisualState = useMemo(() => {
    if (errorMsg) return 'error';
    if (streaming) return hasFirstToken ? 'generating' : 'thinking';
    if (actionSuccessPulse) return 'success';
    return 'idle';
  }, [errorMsg, streaming, hasFirstToken, actionSuccessPulse]);

  useEffect(() => {
    if (!storageKey) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(messages.slice(-30)));
    } catch {
      // ignore quota
    }
  }, [messages, storageKey]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streaming]);

  useEffect(() => {
    if (!isOpen) return;
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 140);
    if (!copilotMeta.loaded) {
      api
        .get('/ai/copilot-context')
        .then((res) => {
          setCopilotMeta({
            departments: res.data.departments || [],
            categories: res.data.categories || [],
            stats: res.data.stats || { openCount: 0, overdueCount: 0 },
            aiConfigured: res.data.aiConfigured !== false,
            loaded: true,
          });
        })
        .catch(() => {
          setCopilotMeta((prev) => ({ ...prev, loaded: true }));
        });
    }
    return () => clearTimeout(focusTimer);
  }, [isOpen, copilotMeta.loaded]);

  const stopGeneration = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setStreaming(false);
    setHasFirstToken(false);
  }, []);

  const sendMessage = useCallback(
    async (overrideText, customHistory) => {
      const text = String(overrideText ?? input).trim();
      if (!text || streaming) return;

      setErrorMsg('');
      setActionSuccessPulse(false);
      setHasFirstToken(false);
      setSendBurst(true);
      setTimeout(() => setSendBurst(false), 380);

      if (overrideText === undefined) setInput('');

      const userMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: text,
        timestamp: new Date().toISOString(),
      };

      const assistantId = `a-${Date.now() + 1}`;
      const baseHistory = customHistory ?? messages;
      const historyForApi = baseHistory
        .filter((m) => m.id !== 'welcome' && (m.role === 'user' || m.role === 'assistant') && m.content)
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.content }));

      setMessages([
        ...baseHistory,
        userMessage,
        {
          id: assistantId,
          role: 'assistant',
          content: '',
          timestamp: new Date().toISOString(),
          isStreaming: true,
        },
      ]);

      setStreaming(true);
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const token = localStorage.getItem('supportx_token');
        const baseURL = api.defaults.baseURL;

        const response = await fetch(`${baseURL}/ai/chat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'text/event-stream',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            message: text,
            conversationHistory: historyForApi,
            ticketId: activeTicketId || undefined,
            stream: true,
          }),
          signal: controller.signal,
        });

        if (response.status === 401) {
          localStorage.removeItem('supportx_token');
          localStorage.removeItem('supportx_user');
          window.location.href = '/login';
          return;
        }

        if (!response.ok) {
          const errJson = await response.json().catch(() => ({}));
          throw new Error(errJson.message || `Request failed (${response.status})`);
        }

        const contentType = response.headers.get('content-type') || '';
        if (!contentType.includes('text/event-stream') || !response.body) {
          const data = await response.json();
          setHasFirstToken(true);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: data.reply || 'No response generated.',
                    action: data.action || null,
                    suggestedArticles: data.suggestedArticles || [],
                    referencedTickets: data.referencedTickets || [],
                    fallback: Boolean(data.fallback),
                    isStreaming: false,
                  }
                : m
            )
          );
          if (data.action) triggerSuccessState();
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        let streamMeta = {};

        const processBlock = (block) => {
          const lines = block.split(/\r?\n/);
          let eventName = 'message';
          const dataLines = [];

          for (const line of lines) {
            if (line.startsWith('event:')) {
              eventName = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              dataLines.push(line.slice(5).trim());
            }
          }

          if (dataLines.length === 0) return;
          let payload = null;
          try {
            payload = JSON.parse(dataLines.join('\n'));
          } catch {
            return;
          }

          if (eventName === 'context') {
            streamMeta = payload;
            if (payload.departments || payload.categories) {
              setCopilotMeta((prev) => ({
                ...prev,
                departments: payload.departments || prev.departments,
                categories: payload.categories || prev.categories,
              }));
            }
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      suggestedArticles: payload.suggestedArticles || [],
                      referencedTickets: payload.referencedTickets || [],
                    }
                  : m
              )
            );
          } else if (eventName === 'chunk') {
            setHasFirstToken(true);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      content: payload.replace ? payload.text : (m.content || '') + (payload.text || ''),
                    }
                  : m
              )
            );
          } else if (eventName === 'done') {
            setHasFirstToken(true);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      content: payload.reply || m.content,
                      action: payload.action || null,
                      fallback: Boolean(payload.fallback),
                      suggestedArticles: streamMeta.suggestedArticles || m.suggestedArticles || [],
                      referencedTickets: streamMeta.referencedTickets || m.referencedTickets || [],
                      timestamp: payload.timestamp || m.timestamp,
                      isStreaming: false,
                    }
                  : m
              )
            );
            if (payload.action) triggerSuccessState();
          } else if (eventName === 'error') {
            setErrorMsg(payload.message || 'AI Copilot encountered an error.');
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, content: m.content || 'Unable to generate response. Please retry.', isStreaming: false, isError: true }
                  : m
              )
            );
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const blocks = buffer.split(/\r?\n\r?\n/);
          buffer = blocks.pop() || '';
          for (const block of blocks) {
            if (block.trim()) processBlock(block);
          }
        }
        if (buffer.trim()) processBlock(buffer);
      } catch (err) {
        if (err.name === 'AbortError') {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, content: m.content || '_Generation stopped._', isStreaming: false }
                : m
            )
          );
        } else {
          setErrorMsg(err.message || 'Connection issue while contacting AI Copilot.');
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: m.content || 'Sorry, I could not reach the AI Copilot right now. Please try again.',
                    isStreaming: false,
                    isError: true,
                  }
                : m
            )
          );
        }
      } finally {
        abortRef.current = null;
        setStreaming(false);
        setHasFirstToken(false);
      }
    },
    [input, streaming, messages, activeTicketId, triggerSuccessState]
  );

  const handleNewConversation = () => {
    stopGeneration();
    setErrorMsg('');
    setActionSuccessPulse(false);
    const reset = [createWelcomeMessage(user)];
    setMessages(reset);
    if (storageKey) {
      sessionStorage.removeItem(storageKey);
    }
  };

  const handleRegenerate = () => {
    if (streaming) return;
    const lastUserIdx = [...messages].reverse().findIndex((m) => m.role === 'user');
    if (lastUserIdx === -1) return;
    const actualUserIdx = messages.length - 1 - lastUserIdx;
    const lastUserMessage = messages[actualUserIdx];
    const priorHistory = messages.slice(0, actualUserIdx);
    sendMessage(lastUserMessage.content, priorHistory);
  };

  const handleCopyMessage = (msg) => {
    navigator.clipboard.writeText(msg.content || '');
    setCopiedMsgId(msg.id);
    setTimeout(() => setCopiedMsgId(null), 1800);
  };

  const handleCreateFromConversation = () => {
    if (streaming) return;
    sendMessage('Please prepare a support ticket draft based on our conversation so I can review and confirm.');
  };

  const quickActions = useMemo(
    () => [
      {
        label: 'Troubleshoot an Issue',
        icon: FiTool,
        prompt: 'I need help troubleshooting a technical issue. Please ask me the right diagnostic questions.',
      },
      {
        label: 'Create a Support Ticket',
        icon: FiPlusCircle,
        prompt: 'I want to create a support ticket. Ask me about the problem and prepare a ticket preview.',
      },
      {
        label: 'Check My Tickets',
        icon: FiList,
        prompt: 'Check my current open and overdue tickets with their status, priority, and SLA deadlines.',
      },
      {
        label: 'Explain an SLA',
        icon: FiClock,
        prompt: 'Explain SupportX SLA deadlines by priority and how ticket escalation works.',
      },
      {
        label: activeTicketId ? 'Summarize This Ticket' : 'Summarize a Ticket',
        icon: FiFileText,
        prompt: activeTicketId
          ? `Summarize ticket ${activeTicketId}, highlight SLA status, and suggest next troubleshooting steps.`
          : 'Summarize my most urgent open ticket and suggest the next steps.',
      },
    ],
    [activeTicketId]
  );

  const showQuickActions = messages.length <= 1;
  const hasConversation = messages.some((m) => m.role === 'user');

  const statusText = useMemo(() => {
    if (errorMsg) return 'Attention';
    if (streaming) return hasFirstToken ? 'Generating' : 'Thinking';
    if (actionSuccessPulse) return 'Completed';
    return copilotMeta.aiConfigured ? 'Ready' : 'Fallback';
  }, [errorMsg, streaming, hasFirstToken, actionSuccessPulse, copilotMeta.aiConfigured]);

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait">
        {!isOpen ? (
          <motion.button
            key="copilot-fab"
            type="button"
            className={`chatbot-fab state-${copilotVisualState}`}
            onClick={() => setIsOpen(true)}
            aria-label="Open SupportX AI Copilot"
            title="SupportX AI Copilot"
            initial={{ opacity: 0, scale: 0.72, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.72, y: 12 }}
            whileHover={{ scale: 1.06, y: -2 }}
            whileTap={{ scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
          >
            <CopilotLogo size={34} state={copilotVisualState} />
            {copilotMeta.stats?.overdueCount > 0 && (
              <span className="chatbot-fab-badge" aria-hidden="true" />
            )}
          </motion.button>
        ) : (
          <motion.aside
            key="copilot-panel"
            className={`chatbot-window${expanded ? ' expanded' : ''}`}
            role="dialog"
            aria-label="SupportX AI Copilot"
            style={{ transformOrigin: 'bottom right' }}
            initial={{ opacity: 0, scale: 0.88, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.88, y: 20 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <motion.header
              className="chatbot-header"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: 0.04 }}
            >
              <div className="chatbot-header-left">
                <div className="chatbot-brand-icon">
                  <CopilotLogo size={28} state={copilotVisualState} />
                </div>
                <div className="chatbot-header-meta">
                  <div className="chatbot-title-row">
                    <span className="chatbot-title">SupportX AI Copilot</span>
                    <span className={`chatbot-status-pill state-${copilotVisualState} ${!copilotMeta.aiConfigured && !streaming && !errorMsg ? 'fallback' : ''}`}>
                      <span className="status-dot" />
                      {statusText}
                    </span>
                  </div>
                  <div className="chatbot-subtitle">
                    {activeTicketId
                      ? `Context: ${formatTicketKey(activeTicketId)}`
                      : `${user?.role === 'admin' ? 'Admin' : 'Employee'} • ${copilotMeta.stats?.openCount || 0} active`}
                  </div>
                </div>
              </div>

              <div className="chatbot-header-actions">
                <button
                  type="button"
                  onClick={handleNewConversation}
                  title="New conversation"
                  aria-label="New conversation"
                  className="copilot-icon-btn"
                >
                  <FiPlus size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setExpanded((p) => !p)}
                  title={expanded ? 'Compact view' : 'Expand workspace'}
                  aria-label={expanded ? 'Compact view' : 'Expand workspace'}
                  className="chatbot-expand-btn copilot-icon-btn"
                >
                  {expanded ? <FiMinimize2 size={14} /> : <FiMaximize2 size={14} />}
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  title="Close Copilot"
                  aria-label="Close Copilot"
                  className="copilot-icon-btn"
                >
                  <FiX size={16} />
                </button>
              </div>
            </motion.header>

            <div className="chatbot-workspace-stage">
              <CopilotAmbientBg active={isOpen} state={copilotVisualState} />

              <div className="chatbot-messages">
                {messages.map((msg, index) => {
                  const isLastAssistant = msg.role === 'assistant' && index === messages.length - 1;
                  const avatarState = msg.isStreaming
                    ? (msg.content ? 'generating' : 'thinking')
                    : msg.isError
                      ? 'error'
                      : (isLastAssistant && actionSuccessPulse ? 'success' : 'idle');

                  return (
                    <motion.div
                      key={msg.id}
                      className={`chatbot-msg ${msg.role}`}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, delay: index === 0 ? 0.08 : 0 }}
                    >
                      {msg.role === 'assistant' && (
                        <div className="chatbot-avatar" aria-hidden="true">
                          <CopilotLogo size={22} state={avatarState} />
                        </div>
                      )}

                      <div className="chatbot-msg-body">
                        <div className={`chatbot-msg-content${msg.isError ? ' error' : ''}${msg.isStreaming ? ' is-streaming' : ''}`}>
                          {msg.isStreaming && !msg.content ? (
                            <div className="copilot-typing" aria-label="AI is thinking">
                              <span className="copilot-typing-bars">
                                <span className="dot" />
                                <span className="dot" />
                                <span className="dot" />
                              </span>
                              <span className="copilot-typing-label">Analyzing context...</span>
                            </div>
                          ) : msg.role === 'assistant' ? (
                            <ReactMarkdown components={{ code: CodeBlock }}>
                              {msg.content}
                            </ReactMarkdown>
                          ) : (
                            <p className="copilot-user-text">{msg.content}</p>
                          )}
                        </div>

                        {msg.referencedTickets?.length > 0 && !msg.isStreaming && (
                          <div className="copilot-refs">
                            {msg.referencedTickets.map((t) => {
                              const ticketCode = formatTicketKey(t);
                              const prioClass = String(t.priority || 'medium').toLowerCase();
                              const statusClass = String(t.status || 'open').toLowerCase().replace(/\s+/g, '-');
                              return (
                                <button
                                  key={t._id}
                                  type="button"
                                  className={`copilot-ref-chip${t.isOverdue ? ' overdue' : ''}`}
                                  onClick={() => navigate(`/tickets/${t._id}`)}
                                >
                                  <div className="ref-top-row">
                                    <span className="ref-id">{ticketCode}</span>
                                    <span className={`ref-priority ${prioClass}`}>{t.priority}</span>
                                    {t.isOverdue && <span className="ref-overdue-pill">Overdue</span>}
                                    <span className={`ref-status ${statusClass}`}>{t.status}</span>
                                  </div>
                                  <div className="ref-title-row">
                                    <span className="ref-title">{t.title}</span>
                                    <FiArrowRight size={13} className="ref-arrow" />
                                  </div>
                                  <div className="ref-meta-row">
                                    <span>{t.department || 'General'}</span>
                                    {t.assignedTo && <span>• {t.assignedTo}</span>}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {msg.suggestedArticles?.length > 0 && !msg.isStreaming && (
                          <div className="copilot-kb-refs">
                            {msg.suggestedArticles.map((art) => (
                              <button
                                key={art._id}
                                type="button"
                                className="copilot-kb-chip"
                                onClick={() => navigate('/knowledge-base')}
                              >
                                <FiBook size={12} />
                                <span>{art.title}</span>
                              </button>
                            ))}
                          </div>
                        )}

                        {msg.action?.type === 'CREATE_TICKET_DRAFT' && !msg.isStreaming && (
                          <TicketDraftCard
                            action={msg.action}
                            departments={copilotMeta.departments}
                            categories={copilotMeta.categories}
                            onCreated={triggerSuccessState}
                            onOpenTicket={(tid) => navigate(`/tickets/${tid}`)}
                          />
                        )}

                        {msg.action?.type === 'TICKET_DRAFT_REPLY' && !msg.isStreaming && (
                          <ReplyDraftCard
                            action={msg.action}
                            onPostedSuccess={triggerSuccessState}
                          />
                        )}

                        <div className="chatbot-msg-meta">
                          <span>{formatTime(msg.timestamp)}</span>
                          {msg.fallback && <span className="copilot-fallback-tag">Verified DB Fallback</span>}
                          {msg.role === 'assistant' && !msg.isStreaming && msg.content && (
                            <div className="chatbot-msg-tools">
                              <button
                                type="button"
                                onClick={() => handleCopyMessage(msg)}
                                title="Copy response"
                                aria-label="Copy response"
                              >
                                {copiedMsgId === msg.id ? <FiCheck size={12} /> : <FiCopy size={12} />}
                              </button>
                              {isLastAssistant && hasConversation && (
                                <button
                                  type="button"
                                  onClick={handleRegenerate}
                                  title="Regenerate response"
                                  aria-label="Regenerate response"
                                >
                                  <FiRefreshCw size={12} />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}

                {showQuickActions && (
                  <motion.div
                    className="copilot-quick-grid"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, delay: 0.14 }}
                  >
                    {quickActions.map((act, idx) => {
                      const Icon = act.icon;
                      return (
                        <motion.button
                          key={act.label}
                          type="button"
                          className="copilot-quick-card"
                          onClick={() => sendMessage(act.prompt)}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.18, delay: 0.14 + idx * 0.03 }}
                          whileHover={{ y: -2 }}
                          whileTap={{ scale: 0.98 }}
                        >
                          <span className="quick-icon-wrap">
                            <Icon size={14} className="quick-icon" />
                          </span>
                          <span>{act.label}</span>
                        </motion.button>
                      );
                    })}
                  </motion.div>
                )}

                {errorMsg && (
                  <motion.div
                    className="copilot-error-banner"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <FiAlertCircle size={14} />
                    <span>{errorMsg}</span>
                    <button type="button" onClick={handleRegenerate}>Retry</button>
                  </motion.div>
                )}

                <div ref={messagesEndRef} />
              </div>
            </div>

            <footer className="chatbot-footer">
              {hasConversation && !streaming && (
                <div className="copilot-toolbar">
                  <button
                    type="button"
                    className="copilot-toolbar-btn"
                    onClick={handleCreateFromConversation}
                  >
                    <FiPlusCircle size={13} /> Create Ticket from Conversation
                  </button>
                </div>
              )}

              <div className="chatbot-input">
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                  placeholder={activeTicketId ? 'Ask about this ticket or troubleshooting...' : 'Ask Copilot, troubleshoot, or describe a ticket...'}
                  rows={1}
                  maxLength={2000}
                />

                {streaming ? (
                  <button
                    type="button"
                    onClick={stopGeneration}
                    className="chatbot-send stop"
                    title="Stop generating"
                    aria-label="Stop generating"
                  >
                    <FiSquare size={14} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => sendMessage()}
                    disabled={!input.trim()}
                    className={`chatbot-send${sendBurst ? ' is-sending' : ''}`}
                    title="Send message"
                    aria-label="Send message"
                  >
                    <FiSend size={15} />
                  </button>
                )}
              </div>
            </footer>
          </motion.aside>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
};

export default AIChatbot;
