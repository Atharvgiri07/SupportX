import { useState, useEffect, useMemo } from 'react';
import api from '../../utils/api';
import Loader from '../../components/Loader';
import { toast } from 'react-toastify';
import {
  FiSearch,
  FiActivity,
  FiShield,
  FiCheckCircle,
  FiLock,
  FiPlusCircle,
  FiMessageSquare,
  FiTrash2,
  FiRefreshCw,
  FiDownload,
  FiUser,
  FiClock,
  FiGlobe,
} from 'react-icons/fi';
import './ActivityLogs.css';

const ACTION_CONFIG = {
  login: { color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.12)', icon: FiUser, label: 'Authentication' },
  '2fa': { color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.12)', icon: FiShield, label: 'Security' },
  created: { color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)', icon: FiPlusCircle, label: 'Creation' },
  resolved: { color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.12)', icon: FiCheckCircle, label: 'Resolution' },
  closed: { color: '#64748b', bg: 'rgba(100, 116, 139, 0.12)', icon: FiLock, label: 'Closed' },
  comment: { color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.12)', icon: FiMessageSquare, label: 'Comment' },
  deleted: { color: '#ef4444', bg: 'rgba(239, 68, 68, 0.12)', icon: FiTrash2, label: 'Deletion' },
};

const getActionMeta = (action = '') => {
  const lower = action.toLowerCase();
  for (const [key, meta] of Object.entries(ACTION_CONFIG)) {
    if (lower.includes(key)) return meta;
  }
  return { color: 'var(--color-primary)', bg: 'var(--color-primary-tint)', icon: FiActivity, label: 'System' };
};

const formatTimeAgo = (dateString) => {
  if (!dateString) return '';
  const seconds = Math.floor((new Date() - new Date(dateString)) / 1000);
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateString).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
};

const CATEGORIES = ['All', 'Authentication', 'Tickets', 'Comments', 'Security', 'Deletions'];

const ActivityLogs = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedRole, setSelectedRole] = useState('All');
  const [lastRefreshed, setLastRefreshed] = useState(new Date());

  const fetchLogs = async () => {
    try {
      const { data } = await api.get('/activity-logs');
      const list = Array.isArray(data) ? data : [];
      setLogs(list);
      setLastRefreshed(new Date());
    } catch (err) {
      console.error('Failed to load activity logs:', err);
      toast.error('Failed to load activity logs');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchLogs();
  };

  const handleExportCSV = () => {
    if (filteredLogs.length === 0) return toast.warning('No activity logs to export');
    const headers = 'Action,User,Role,Details,IP Address,Timestamp\n';
    const rows = filteredLogs.map((l) => {
      const act = `"${(l.action || '').replace(/"/g, '""')}"`;
      const usr = `"${(l.user?.name || 'System').replace(/"/g, '""')}"`;
      const rol = `"${(l.user?.role || 'system').replace(/"/g, '""')}"`;
      const det = `"${(l.details || '').replace(/"/g, '""')}"`;
      const ip = `"${(l.ipAddress || '127.0.0.1').replace(/"/g, '""')}"`;
      const time = `"${new Date(l.createdAt).toLocaleString()}"`;
      return `${act},${usr},${rol},${det},${ip},${time}`;
    }).join('\n');

    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SupportX_Activity_Audit_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Audit log dataset exported to CSV!');
  };

  // Metrics Summary
  const { totalCount, authCount, ticketCount, securityCount } = useMemo(() => {
    let auth = 0;
    let ticket = 0;
    let security = 0;

    logs.forEach((l) => {
      const a = (l.action || '').toLowerCase();
      if (a.includes('login') || a.includes('logout') || a.includes('auth')) auth++;
      if (a.includes('ticket') || a.includes('resolved') || a.includes('status')) ticket++;
      if (a.includes('2fa') || a.includes('password') || a.includes('security')) security++;
    });

    return {
      totalCount: logs.length,
      authCount: auth,
      ticketCount: ticket,
      securityCount: security,
    };
  }, [logs]);

  // Dynamic Filtering
  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      // 1. Category Filter
      const actLower = (log.action || '').toLowerCase();
      let matchCat = true;
      if (selectedCategory === 'Authentication') {
        matchCat = actLower.includes('login') || actLower.includes('auth');
      } else if (selectedCategory === 'Tickets') {
        matchCat = actLower.includes('ticket') || actLower.includes('resolved') || actLower.includes('status');
      } else if (selectedCategory === 'Comments') {
        matchCat = actLower.includes('comment');
      } else if (selectedCategory === 'Security') {
        matchCat = actLower.includes('2fa') || actLower.includes('password');
      } else if (selectedCategory === 'Deletions') {
        matchCat = actLower.includes('delete') || actLower.includes('deleted');
      }

      // 2. Role Filter
      let matchRole = true;
      if (selectedRole !== 'All') {
        matchRole = log.user?.role?.toLowerCase() === selectedRole.toLowerCase();
      }

      // 3. Search Query
      let matchSearch = true;
      if (search.trim()) {
        const q = search.toLowerCase();
        matchSearch =
          (log.action || '').toLowerCase().includes(q) ||
          (log.user?.name || '').toLowerCase().includes(q) ||
          (log.user?.email || '').toLowerCase().includes(q) ||
          (log.details || '').toLowerCase().includes(q) ||
          (log.ipAddress || '').toLowerCase().includes(q);
      }

      return matchCat && matchRole && matchSearch;
    });
  }, [logs, selectedCategory, selectedRole, search]);

  if (loading) return <Loader />;

  return (
    <div className="activity-page-root">
      {/* ── Header ── */}
      <div className="activity-header">
        <div>
          <h1>System Activity & Audit Logs</h1>
          <p style={{ color: 'var(--color-text-muted)', marginTop: 4 }}>
            Immutable real-time audit trail of user logins, ticket modifications, and security events
          </p>
        </div>

        <div className="activity-header-actions">
          <button
            className="btn btn-secondary btn-sm"
            onClick={handleExportCSV}
            title="Download CSV Log"
          >
            <FiDownload size={14} />
            <span>Export CSV</span>
          </button>
          <button
            className="btn btn-secondary btn-sm"
            onClick={handleRefresh}
            disabled={refreshing}
            title="Refresh Logs"
          >
            <FiRefreshCw size={14} className={refreshing ? 'spinner-rotate' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* ── KPI Stat Summary Cards ── */}
      <div className="activity-kpi-grid">
        <div className="card activity-kpi-card">
          <div className="activity-kpi-icon" style={{ background: 'rgba(59, 130, 246, 0.12)', color: '#3b82f6' }}>
            <FiActivity size={18} />
          </div>
          <div>
            <span className="activity-kpi-label">Total Events Logged</span>
            <h3 className="activity-kpi-value">{totalCount}</h3>
          </div>
        </div>

        <div className="card activity-kpi-card">
          <div className="activity-kpi-icon" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#10b981' }}>
            <FiCheckCircle size={18} />
          </div>
          <div>
            <span className="activity-kpi-label">Ticket Operations</span>
            <h3 className="activity-kpi-value">{ticketCount}</h3>
          </div>
        </div>

        <div className="card activity-kpi-card">
          <div className="activity-kpi-icon" style={{ background: 'rgba(139, 92, 246, 0.12)', color: '#8b5cf6' }}>
            <FiShield size={18} />
          </div>
          <div>
            <span className="activity-kpi-label">Security & Auth</span>
            <h3 className="activity-kpi-value">{authCount + securityCount}</h3>
          </div>
        </div>
      </div>

      {/* ── Filter & Search Command Bar ── */}
      <div className="card activity-filter-card">
        <div className="activity-filter-row">
          <div className="activity-search-wrap">
            <FiSearch size={16} className="activity-search-icon" />
            <input
              type="text"
              placeholder="Search by user, action, details, or IP..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="activity-search-input"
            />
          </div>

          <div className="activity-filter-controls">
            <div className="filter-select-group">
              <label htmlFor="role-select">Role:</label>
              <select
                id="role-select"
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                className="activity-select"
              >
                <option value="All">All Roles</option>
                <option value="admin">Admins</option>
                <option value="employee">Employees</option>
              </select>
            </div>
          </div>
        </div>

        {/* Category Pills Strip */}
        <div className="activity-category-pills">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              className={`cat-pill-btn ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
          <span className="logs-count-hint">Showing {filteredLogs.length} events</span>
        </div>
      </div>

      {/* ── Activity Timeline ── */}
      <div className="card activity-timeline-card">
        {filteredLogs.length === 0 ? (
          <div className="activity-empty-state">
            <FiActivity size={36} color="var(--color-text-muted)" />
            <h4>No activity logs match your filter</h4>
            <p>Try broadening your search term or selecting "All" categories.</p>
          </div>
        ) : (
          <div className="activity-items-list">
            {filteredLogs.map((log) => {
              const meta = getActionMeta(log.action);
              const Icon = meta.icon;
              const role = log.user?.role || 'system';

              return (
                <div key={log._id} className="activity-item-row">
                  <div
                    className="activity-action-badge"
                    style={{ background: meta.bg, color: meta.color }}
                    title={meta.label}
                  >
                    <Icon size={16} />
                  </div>

                  <div className="activity-item-main">
                    <div className="activity-item-top">
                      <div className="activity-user-group">
                        <span className="activity-username">{log.user?.name || 'System Automated'}</span>
                        <span className={`role-badge ${role}`}>{role}</span>
                        {log.ipAddress && (
                          <span className="ip-badge" title="Origin IP Address">
                            <FiGlobe size={10} /> {log.ipAddress}
                          </span>
                        )}
                      </div>
                      <span className="activity-timestamp-tag" title={new Date(log.createdAt).toLocaleString()}>
                        <FiClock size={11} /> {formatTimeAgo(log.createdAt)}
                      </span>
                    </div>

                    <div className="activity-action-line">
                      <strong style={{ color: meta.color }}>{log.action}</strong>
                      {log.details && <span className="activity-details-text"> — {log.details}</span>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default ActivityLogs;
