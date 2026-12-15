import { useState, useEffect, useMemo } from 'react';
import { Navigate, Link } from 'react-router-dom';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import TicketCard from '../../components/TicketCard';
import Loader from '../../components/Loader';
import {
  FiInbox,
  FiClock,
  FiLoader,
  FiCheckCircle,
  FiAlertTriangle,
  FiSearch,
  FiPlusCircle,
  FiSend,
} from 'react-icons/fi';
import './MyTickets.css';

const PRIORITY_WEIGHTS = { Critical: 4, High: 3, Medium: 2, Low: 1 };

const MyTickets = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('assigned'); // assigned | raised
  const [tickets, setTickets] = useState([]);
  const [raisedTickets, setRaisedTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('newest'); // newest, oldest, priority, dueDate

  useEffect(() => {
    const fetchTickets = async () => {
      try {
        const [assignedRes, raisedRes] = await Promise.all([
          api.get('/tickets/my'),
          api.get('/tickets/raised'),
        ]);
        setTickets(Array.isArray(assignedRes.data) ? assignedRes.data : []);
        setRaisedTickets(Array.isArray(raisedRes.data) ? raisedRes.data : []);
      } catch (err) {
        setError(err.response?.data?.message || 'Could not load your tickets');
      } finally {
        setLoading(false);
      }
    };
    fetchTickets();
  }, []);

  // Admins don't get tickets auto-assigned to them
  if (user?.role === 'admin') return <Navigate to="/all-tickets" replace />;

  const currentTickets = activeTab === 'assigned' ? tickets : raisedTickets;

  // Metric KPI calculation
  const { openCount, inProgressCount, resolvedCount, closedCount, overdueCount } = useMemo(() => {
    const now = new Date();
    let op = 0;
    let inp = 0;
    let res = 0;
    let cls = 0;
    let od = 0;

    currentTickets.forEach((t) => {
      if (t.status === 'Open') op++;
      if (t.status === 'In Progress') inp++;
      if (t.status === 'Resolved') res++;
      if (t.status === 'Closed') cls++;

      if (['Open', 'In Progress'].includes(t.status) && t.dueDate && new Date(t.dueDate) < now) {
        od++;
      }
    });

    return {
      openCount: op,
      inProgressCount: inp,
      resolvedCount: res,
      closedCount: cls,
      overdueCount: od,
    };
  }, [currentTickets]);

  // Filtered & Sorted Tickets
  const filteredTickets = useMemo(() => {
    const now = new Date();

    let list = currentTickets.filter((t) => {
      // Status filter
      if (statusFilter === 'Overdue') {
        const isOverdue = ['Open', 'In Progress'].includes(t.status) && t.dueDate && new Date(t.dueDate) < now;
        if (!isOverdue) return false;
      } else if (statusFilter !== 'All' && t.status !== statusFilter) {
        return false;
      }

      // Priority filter
      if (priorityFilter !== 'All' && t.priority !== priorityFilter) {
        return false;
      }

      // Search filter
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchTitle = (t.title || '').toLowerCase().includes(q);
        const matchDesc = (t.description || '').toLowerCase().includes(q);
        const matchCat = (t.category || '').toLowerCase().includes(q);
        return matchTitle || matchDesc || matchCat;
      }

      return true;
    });

    // Sorting
    list.sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.createdAt) - new Date(b.createdAt);
      }
      if (sortBy === 'priority') {
        return (PRIORITY_WEIGHTS[b.priority] || 0) - (PRIORITY_WEIGHTS[a.priority] || 0);
      }
      if (sortBy === 'dueDate') {
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(a.dueDate) - new Date(b.dueDate);
      }
      // default: newest
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

    return list;
  }, [currentTickets, statusFilter, priorityFilter, search, sortBy]);

  if (loading) return <Loader />;

  return (
    <div className="my-tickets-page">
      <div className="my-tickets-header">
        <div>
          <h1>{activeTab === 'assigned' ? 'My Assigned Tickets' : 'Tickets Raised by Me'}</h1>
          <p style={{ color: 'var(--color-text-muted)', marginTop: 4 }}>
            {activeTab === 'assigned'
              ? 'Manage, resolve, and update tickets dispatched to your queue'
              : 'Track support requests you submitted to other teams'}
          </p>
        </div>
        <Link to="/create-ticket" className="btn btn-primary my-tickets-raise-btn">
          <FiPlusCircle size={15} /> Raise Ticket
        </Link>
      </div>

      <div className="my-tickets-tabs">
        <button
          type="button"
          className={`my-tickets-tab${activeTab === 'assigned' ? ' active' : ''}`}
          onClick={() => { setActiveTab('assigned'); setStatusFilter('All'); }}
        >
          <FiInbox size={15} /> Assigned to Me ({tickets.length})
        </button>
        <button
          type="button"
          className={`my-tickets-tab${activeTab === 'raised' ? ' active' : ''}`}
          onClick={() => { setActiveTab('raised'); setStatusFilter('All'); }}
        >
          <FiSend size={15} /> Raised by Me ({raisedTickets.length})
        </button>
      </div>

      {error && <p className="error-text">{error}</p>}

      {/* KPI Counters Strip */}
      <div className="my-tickets-kpi-grid">
        <div
          className={`card my-tickets-kpi ${statusFilter === 'All' ? 'active' : ''}`}
          onClick={() => setStatusFilter('All')}
        >
          <div className="kpi-icon-pill" style={{ background: 'rgba(59, 130, 246, 0.12)', color: '#3b82f6' }}>
            <FiInbox size={18} />
          </div>
          <div>
            <span className="kpi-label">{activeTab === 'assigned' ? 'Total Assigned' : 'Total Raised'}</span>
            <h3 className="kpi-val">{currentTickets.length}</h3>
          </div>
        </div>

        <div
          className={`card my-tickets-kpi ${statusFilter === 'Open' ? 'active' : ''}`}
          onClick={() => setStatusFilter('Open')}
        >
          <div className="kpi-icon-pill" style={{ background: 'rgba(245, 158, 11, 0.12)', color: '#f59e0b' }}>
            <FiClock size={18} />
          </div>
          <div>
            <span className="kpi-label">Open</span>
            <h3 className="kpi-val">{openCount}</h3>
          </div>
        </div>

        <div
          className={`card my-tickets-kpi ${statusFilter === 'In Progress' ? 'active' : ''}`}
          onClick={() => setStatusFilter('In Progress')}
        >
          <div className="kpi-icon-pill" style={{ background: 'rgba(99, 102, 241, 0.12)', color: '#6366f1' }}>
            <FiLoader size={18} />
          </div>
          <div>
            <span className="kpi-label">In Progress</span>
            <h3 className="kpi-val">{inProgressCount}</h3>
          </div>
        </div>

        <div
          className={`card my-tickets-kpi ${statusFilter === 'Resolved' ? 'active' : ''}`}
          onClick={() => setStatusFilter('Resolved')}
        >
          <div className="kpi-icon-pill" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#10b981' }}>
            <FiCheckCircle size={18} />
          </div>
          <div>
            <span className="kpi-label">Resolved</span>
            <h3 className="kpi-val">{resolvedCount}</h3>
          </div>
        </div>

        <div
          className={`card my-tickets-kpi ${statusFilter === 'Overdue' ? 'active' : ''}`}
          onClick={() => setStatusFilter('Overdue')}
        >
          <div className="kpi-icon-pill" style={{ background: 'rgba(239, 68, 68, 0.12)', color: '#ef4444' }}>
            <FiAlertTriangle size={18} />
          </div>
          <div>
            <span className="kpi-label">Overdue</span>
            <h3 className="kpi-val" style={{ color: overdueCount > 0 ? '#ef4444' : 'inherit' }}>{overdueCount}</h3>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="card my-tickets-filter-card">
        <div className="my-tickets-search-wrap">
          <FiSearch size={15} className="search-icon" />
          <input
            type="text"
            placeholder="Search tickets by title, description, or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="my-tickets-search-input"
          />
        </div>

        <div className="my-tickets-controls-row">
          <div className="filter-select-group">
            <label htmlFor="priority-filter">Priority:</label>
            <select
              id="priority-filter"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="my-tickets-select"
            >
              <option value="All">All Priorities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <div className="filter-select-group">
            <label htmlFor="sort-filter">Sort by:</label>
            <select
              id="sort-filter"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="my-tickets-select"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="priority">Highest Priority</option>
              <option value="dueDate">Due Date (Earliest)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Ticket List */}
      <div className="my-tickets-list-space">
        {filteredTickets.length === 0 ? (
          <div className="card empty-tickets-card">
            <FiInbox size={36} color="var(--color-text-muted)" />
            <h4>No tickets match your filter</h4>
            <p>Try clearing your search or switching to "All" status filter.</p>
          </div>
        ) : (
          filteredTickets.map((ticket) => (
            <TicketCard key={ticket._id} ticket={ticket} />
          ))
        )}
      </div>
    </div>
  );
};

export default MyTickets;
