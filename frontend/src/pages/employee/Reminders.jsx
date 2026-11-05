import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';
import Loader from '../../components/Loader';
import { toast } from 'react-toastify';
import {
  FiPlus,
  FiTrash2,
  FiCheckCircle,
  FiClock,
  FiAlertTriangle,
  FiExternalLink,
  FiSearch,
  FiCalendar,
  FiCheck,
  FiBell,
} from 'react-icons/fi';
import './Reminders.css';

const formatDueDate = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const now = new Date();
  const diffMs = d - now;
  const isPast = diffMs < 0;
  const diffMins = Math.abs(Math.round(diffMs / 60000));
  const diffHours = Math.abs(Math.round(diffMs / 3600000));
  const diffDays = Math.abs(Math.round(diffMs / 86400000));

  let relative = '';
  if (diffMins < 60) {
    relative = isPast ? `${diffMins}m overdue` : `Due in ${diffMins}m`;
  } else if (diffHours < 24) {
    relative = isPast ? `${diffHours}h overdue` : `Due in ${diffHours}h`;
  } else {
    relative = isPast ? `${diffDays}d overdue` : `Due in ${diffDays}d`;
  }

  return {
    formatted: d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' at ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    relative,
    isOverdue: isPast,
  };
};

const Reminders = () => {
  const navigate = useNavigate();
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState('all'); // all, upcoming, overdue, completed

  const fetchReminders = async () => {
    try {
      const { data } = await api.get('/reminders');
      setReminders(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch reminders:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReminders();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!title.trim() || !reminderDate) return toast.warning('Title and date are required');
    try {
      await api.post('/reminders', { title: title.trim(), reminderDate, notes: notes.trim(), priority });
      toast.success('Task reminder scheduled!');
      setTitle('');
      setReminderDate('');
      setNotes('');
      setPriority('Medium');
      setShowForm(false);
      fetchReminders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create reminder');
    }
  };

  const handleToggle = async (id) => {
    try {
      await api.put(`/reminders/${id}/complete`);
      fetchReminders();
    } catch (err) {
      toast.error('Failed to update reminder');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/reminders/${id}`);
      toast.success('Reminder removed');
      fetchReminders();
    } catch (err) {
      toast.error('Failed to delete reminder');
    }
  };

  // Quick Preset Handlers
  const setPresetTime = (hoursFromNow, targetHour = null) => {
    const d = new Date();
    if (targetHour !== null) {
      d.setDate(d.getDate() + (hoursFromNow / 24));
      d.setHours(targetHour, 0, 0, 0);
    } else {
      d.setHours(d.getHours() + hoursFromNow);
    }

    const isoString = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    setReminderDate(isoString);
  };

  // KPI Metrics
  const { upcomingCount, overdueCount, completedCount } = useMemo(() => {
    const now = new Date();
    let up = 0;
    let od = 0;
    let comp = 0;

    reminders.forEach((r) => {
      if (r.isCompleted) {
        comp++;
      } else if (new Date(r.reminderDate) < now) {
        od++;
      } else {
        up++;
      }
    });

    return { upcomingCount: up, overdueCount: od, completedCount: comp };
  }, [reminders]);

  // Filtered List
  const filteredReminders = useMemo(() => {
    const now = new Date();
    return reminders.filter((r) => {
      const isPast = new Date(r.reminderDate) < now && !r.isCompleted;

      if (filterTab === 'upcoming' && (r.isCompleted || isPast)) return false;
      if (filterTab === 'overdue' && (!isPast || r.isCompleted)) return false;
      if (filterTab === 'completed' && !r.isCompleted) return false;

      if (search.trim()) {
        const q = search.toLowerCase();
        const matchTitle = (r.title || '').toLowerCase().includes(q);
        const matchNotes = (r.notes || '').toLowerCase().includes(q);
        const matchTicket = typeof r.ticket === 'object' && (r.ticket?.title || '').toLowerCase().includes(q);
        return matchTitle || matchNotes || matchTicket;
      }
      return true;
    });
  }, [reminders, filterTab, search]);

  if (loading) return <Loader />;

  return (
    <div className="reminders-page">
      {/* ── Page Header ── */}
      <div className="reminders-header">
        <div>
          <h1>Task Reminders & Follow-ups</h1>
          <p style={{ color: 'var(--color-text-muted)', marginTop: 4 }}>
            Set SLA deadline alerts, follow-up notifications, and task reminders
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          <FiPlus size={16} /> {showForm ? 'Close Form' : 'New Reminder'}
        </button>
      </div>

      {/* ── KPI Summary Cards ── */}
      <div className="reminders-kpi-grid">
        <div
          className={`card reminder-kpi-card ${filterTab === 'upcoming' ? 'active' : ''}`}
          onClick={() => setFilterTab('upcoming')}
        >
          <div className="kpi-icon-pill" style={{ background: 'rgba(59, 130, 246, 0.12)', color: '#3b82f6' }}>
            <FiClock size={18} />
          </div>
          <div>
            <span className="kpi-label">Upcoming</span>
            <h3 className="kpi-val">{upcomingCount}</h3>
          </div>
        </div>

        <div
          className={`card reminder-kpi-card ${filterTab === 'overdue' ? 'active' : ''}`}
          onClick={() => setFilterTab('overdue')}
        >
          <div className="kpi-icon-pill" style={{ background: 'rgba(239, 68, 68, 0.12)', color: '#ef4444' }}>
            <FiAlertTriangle size={18} />
          </div>
          <div>
            <span className="kpi-label">Overdue</span>
            <h3 className="kpi-val" style={{ color: overdueCount > 0 ? '#ef4444' : 'inherit' }}>{overdueCount}</h3>
          </div>
        </div>

        <div
          className={`card reminder-kpi-card ${filterTab === 'completed' ? 'active' : ''}`}
          onClick={() => setFilterTab('completed')}
        >
          <div className="kpi-icon-pill" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#10b981' }}>
            <FiCheckCircle size={18} />
          </div>
          <div>
            <span className="kpi-label">Completed</span>
            <h3 className="kpi-val">{completedCount}</h3>
          </div>
        </div>

        <div
          className={`card reminder-kpi-card ${filterTab === 'all' ? 'active' : ''}`}
          onClick={() => setFilterTab('all')}
        >
          <div className="kpi-icon-pill" style={{ background: 'rgba(139, 92, 246, 0.12)', color: '#8b5cf6' }}>
            <FiBell size={18} />
          </div>
          <div>
            <span className="kpi-label">Total Reminders</span>
            <h3 className="kpi-val">{reminders.length}</h3>
          </div>
        </div>
      </div>

      {/* ── New Reminder Form Card ── */}
      {showForm && (
        <div className="card reminder-form-card">
          <h3>Create Task Reminder</h3>
          <form onSubmit={handleCreate} style={{ marginTop: 14 }}>
            <div className="field">
              <label>Reminder Title / Action Item</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Check database server replication lag"
                required
                autoFocus
              />
            </div>

            <div className="form-row-2">
              <div className="field">
                <label>Reminder Date & Time</label>
                <input
                  type="datetime-local"
                  value={reminderDate}
                  onChange={(e) => setReminderDate(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label>Priority Tag</label>
                <select value={priority} onChange={(e) => setPriority(e.target.value)}>
                  <option value="Low">Low Priority</option>
                  <option value="Medium">Medium Priority</option>
                  <option value="High">High Priority</option>
                  <option value="Critical">Critical Priority</option>
                </select>
              </div>
            </div>

            {/* Quick Preset Buttons */}
            <div className="preset-chips-row">
              <span className="preset-label">Quick Presets:</span>
              <button type="button" className="preset-chip" onClick={() => setPresetTime(1)}>
                +1 Hour
              </button>
              <button type="button" className="preset-chip" onClick={() => setPresetTime(3)}>
                +3 Hours
              </button>
              <button type="button" className="preset-chip" onClick={() => setPresetTime(24, 9)}>
                Tomorrow 9:00 AM
              </button>
              <button type="button" className="preset-chip" onClick={() => setPresetTime(72, 9)}>
                In 3 Days
              </button>
            </div>

            <div className="field" style={{ marginTop: 12 }}>
              <label>Notes / Context (Optional)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add runbook links, ticket IDs, or context..."
              />
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button className="btn btn-primary" type="submit">
                Save Reminder
              </button>
              <button className="btn btn-secondary" type="button" onClick={() => setShowForm(false)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Filter & Search Bar ── */}
      <div className="card reminders-filter-card">
        <div className="reminders-search-wrap">
          <FiSearch size={15} className="search-icon" />
          <input
            type="text"
            placeholder="Search reminders by task name, notes, or ticket..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="reminders-search-input"
          />
        </div>

        <div className="reminders-tab-pills">
          <button
            className={`pill-btn ${filterTab === 'all' ? 'active' : ''}`}
            onClick={() => setFilterTab('all')}
          >
            All ({reminders.length})
          </button>
          <button
            className={`pill-btn ${filterTab === 'upcoming' ? 'active' : ''}`}
            onClick={() => setFilterTab('upcoming')}
          >
            Upcoming ({upcomingCount})
          </button>
          <button
            className={`pill-btn ${filterTab === 'overdue' ? 'active' : ''}`}
            onClick={() => setFilterTab('overdue')}
          >
            Overdue ({overdueCount})
          </button>
          <button
            className={`pill-btn ${filterTab === 'completed' ? 'active' : ''}`}
            onClick={() => setFilterTab('completed')}
          >
            Completed ({completedCount})
          </button>
        </div>
      </div>

      {/* ── Reminders List ── */}
      <div className="reminders-list-space">
        {filteredReminders.length === 0 ? (
          <div className="card empty-reminders-card">
            <FiClock size={36} color="var(--color-text-muted)" />
            <h4>No reminders found</h4>
            <p>You have no reminders under this filter. Click "+ New Reminder" to schedule one.</p>
          </div>
        ) : (
          filteredReminders.map((r) => {
            const timeInfo = formatDueDate(r.reminderDate);
            const isDone = r.isCompleted;

            return (
              <div
                key={r._id}
                className={`card reminder-item-card ${isDone ? 'is-done' : ''} ${timeInfo.isOverdue && !isDone ? 'is-overdue' : ''}`}
              >
                <button
                  className={`reminder-check-btn ${isDone ? 'checked' : ''}`}
                  onClick={() => handleToggle(r._id)}
                  title={isDone ? 'Mark Incomplete' : 'Mark Complete'}
                >
                  <FiCheck size={16} />
                </button>

                <div className="reminder-body">
                  <div className="reminder-title-row">
                    <span className="reminder-task-title">{r.title}</span>
                    {r.priority && (
                      <span className={`priority-tag ${r.priority.toLowerCase()}`}>
                        {r.priority}
                      </span>
                    )}
                  </div>

                  <div className="reminder-meta-row">
                    <span className="reminder-date-pill">
                      <FiCalendar size={12} />
                      {timeInfo.formatted}
                    </span>

                    {!isDone && (
                      <span className={`reminder-relative-pill ${timeInfo.isOverdue ? 'overdue' : 'upcoming'}`}>
                        {timeInfo.isOverdue && <FiAlertTriangle size={11} />}
                        {timeInfo.relative}
                      </span>
                    )}

                    {r.ticket && (
                      <button
                        type="button"
                        className="reminder-ticket-btn"
                        onClick={() => navigate(`/tickets/${typeof r.ticket === 'object' ? r.ticket._id : r.ticket}`)}
                      >
                        <FiExternalLink size={12} />
                        <span>{typeof r.ticket === 'object' ? r.ticket.title : 'Linked Ticket'}</span>
                      </button>
                    )}
                  </div>

                  {r.notes && <p className="reminder-notes-text">{r.notes}</p>}
                </div>

                <button
                  className="reminder-delete-btn"
                  onClick={() => handleDelete(r._id)}
                  title="Delete Reminder"
                >
                  <FiTrash2 size={15} />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default Reminders;
