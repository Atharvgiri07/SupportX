import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import {
  FiSearch,
  FiGrid,
  FiPlusCircle,
  FiList,
  FiLayout,
  FiCalendar,
  FiBook,
  FiMessageCircle,
  FiAward,
  FiUser,
  FiCpu,
  FiZap,
  FiTag,
  FiFolder,
  FiUsers,
  FiActivity,
  FiBarChart2,
  FiInbox,
  FiBell,
  FiCornerDownLeft,
} from 'react-icons/fi';
import './CommandPalette.css';

const CommandPalette = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [tickets, setTickets] = useState([]);
  const [articles, setArticles] = useState([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef(null);

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    const onCustomOpen = () => setOpen(true);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('open-command-palette', onCustomOpen);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('open-command-palette', onCustomOpen);
    };
  }, []);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setSelectedIdx(0);
      return;
    }
    setTimeout(() => inputRef.current?.focus(), 20);

    const q = query.trim();
    const timer = setTimeout(async () => {
      try {
        const [ticketRes, articleRes] = await Promise.allSettled([
          q
            ? api.get('/tickets/search', { params: { q, limit: 5 } })
            : api.get(isAdmin ? '/tickets' : '/tickets/my'),
          api.get('/articles', { params: q ? { search: q } : {} }),
        ]);

        if (ticketRes.status === 'fulfilled') {
          const data = ticketRes.value.data;
          const list = Array.isArray(data) ? data : data?.tickets || [];
          setTickets(list.slice(0, 5));
        }
        if (articleRes.status === 'fulfilled') {
          setArticles((Array.isArray(articleRes.value.data) ? articleRes.value.data : []).slice(0, 4));
        }
      } catch {
        // silent
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [open, query, isAdmin]);

  const pages = useMemo(() => {
    const shared = [
      { id: 'nav-dash', label: 'Dashboard', section: 'Navigation', to: '/dashboard', icon: FiGrid },
      { id: 'nav-create', label: isAdmin ? 'Create Support Ticket' : 'Raise Support Ticket', section: 'Actions', to: '/create-ticket', icon: FiPlusCircle },
      { id: 'nav-kanban', label: isAdmin ? 'Kanban Board' : 'My Ticket Board', section: 'Navigation', to: '/kanban', icon: FiLayout },
      { id: 'nav-calendar', label: 'SLA Calendar & Schedule', section: 'Navigation', to: '/calendar', icon: FiCalendar },
      { id: 'nav-kb', label: 'Knowledge Base', section: 'Navigation', to: '/knowledge-base', icon: FiBook },
      { id: 'nav-chat', label: 'Team Chat', section: 'Navigation', to: '/chat', icon: FiMessageCircle },
      { id: 'nav-leader', label: 'Leaderboard', section: 'Navigation', to: '/leaderboard', icon: FiAward },
      { id: 'nav-profile', label: 'My Profile & 2FA', section: 'Navigation', to: '/profile', icon: FiUser },
    ];

    const adminPages = [
      { id: 'nav-all', label: 'All Tickets', section: 'Admin', to: '/all-tickets', icon: FiList },
      { id: 'nav-depts', label: 'Departments', section: 'Admin', to: '/departments', icon: FiFolder },
      { id: 'nav-cats', label: 'Categories', section: 'Admin', to: '/categories', icon: FiTag },
      { id: 'nav-emps', label: 'Employees', section: 'Admin', to: '/employees', icon: FiUsers },
      { id: 'nav-ai', label: 'AI Reports', section: 'Admin', to: '/ai-reports', icon: FiCpu },
      { id: 'nav-logs', label: 'Activity Logs', section: 'Admin', to: '/activity-logs', icon: FiActivity },
      { id: 'nav-dept-analytics', label: 'Dept Analytics', section: 'Admin', to: '/department-analytics', icon: FiBarChart2 },
      { id: 'nav-canned', label: 'Quick Replies (Canned Responses)', section: 'Admin', to: '/canned-responses', icon: FiZap },
    ];

    const empPages = [
      { id: 'nav-mytickets', label: 'My Tickets', section: 'Workspace', to: '/tickets', icon: FiInbox },
      { id: 'nav-perf', label: 'My Performance', section: 'Workspace', to: '/performance', icon: FiBarChart2 },
      { id: 'nav-rem', label: 'Reminders', section: 'Workspace', to: '/reminders', icon: FiBell },
    ];

    return [...shared, ...(isAdmin ? adminPages : empPages)];
  }, [isAdmin]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedPages = pages
      .filter((p) => !q || p.label.toLowerCase().includes(q) || p.section.toLowerCase().includes(q))
      .slice(0, 6);

    const ticketItems = tickets
      .filter((t) => !q || t.title?.toLowerCase().includes(q) || t.category?.toLowerCase().includes(q) || t.tags?.some((tg) => tg.toLowerCase().includes(q)))
      .slice(0, 5)
      .map((t) => ({
        id: `t-${t._id}`,
        label: t.title,
        meta: `${t.status} • ${t.priority}`,
        section: 'Tickets',
        to: `/tickets/${t._id}`,
        icon: FiInbox,
      }));

    const articleItems = articles
      .filter((a) => !q || a.title?.toLowerCase().includes(q) || a.category?.toLowerCase().includes(q))
      .slice(0, 4)
      .map((a) => ({
        id: `a-${a._id}`,
        label: a.title,
        meta: a.category,
        section: 'Knowledge Base',
        to: '/knowledge-base',
        icon: FiBook,
      }));

    return [...matchedPages, ...ticketItems, ...articleItems];
  }, [query, pages, tickets, articles]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query, open]);

  const handleSelect = (item) => {
    if (!item) return;
    setOpen(false);
    navigate(item.to);
  };

  const handleInputKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx((prev) => (results.length ? (prev + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx((prev) => (results.length ? (prev - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter' && results[selectedIdx]) {
      e.preventDefault();
      handleSelect(results[selectedIdx]);
    }
  };

  if (!open) return null;

  return (
    <div className="cmd-backdrop" onClick={() => setOpen(false)}>
      <div className="cmd-dialog" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Quick command palette">
        <div className="cmd-input-row">
          <FiSearch size={18} className="cmd-search-icon" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Search pages, tickets, or knowledge base..."
            className="cmd-input"
          />
          <kbd className="cmd-esc">ESC</kbd>
        </div>

        <div className="cmd-results">
          {results.length === 0 ? (
            <div className="cmd-empty">No matching pages, tickets, or articles found.</div>
          ) : (
            results.map((item, idx) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`cmd-item${idx === selectedIdx ? ' active' : ''}`}
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={() => handleSelect(item)}
                >
                  <div className="cmd-item-left">
                    <Icon size={16} />
                    <span>{item.label}</span>
                  </div>
                  <div className="cmd-item-right">
                    <span className="cmd-badge">{item.meta || item.section}</span>
                    {idx === selectedIdx && <FiCornerDownLeft size={13} />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="cmd-footer">
          <span>↑↓ Navigate</span>
          <span>↵ Open</span>
          <span>Ctrl+K Toggle</span>
        </div>
      </div>
    </div>
  );
};

export default CommandPalette;
