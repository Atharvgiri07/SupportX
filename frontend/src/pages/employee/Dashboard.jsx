import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import useCountUp from '../../utils/useCountUp';
import StatusBadge from '../../components/StatusBadge';
import {
  FiInbox,
  FiClock,
  FiCheckCircle,
  FiLock,
  FiAlertTriangle,
  FiAward,
  FiBarChart2,
  FiLoader,
  FiMessageSquare,
  FiBell,
  FiArrowRight,
  FiTrendingUp,
} from 'react-icons/fi';
import {
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import './Dashboard.css';

const STAT_CONFIG = [
  { key: 'totalTickets', label: 'Total Assigned', icon: FiInbox, color: '#3b82f6', tint: 'rgba(59, 130, 246, 0.13)' },
  { key: 'openTickets', label: 'Open', icon: FiClock, color: '#f59e0b', tint: 'rgba(245, 158, 11, 0.13)' },
  { key: 'inProgressTickets', label: 'In Progress', icon: FiLoader, color: '#6366f1', tint: 'rgba(99, 102, 241, 0.13)' },
  { key: 'resolvedTickets', label: 'Resolved', icon: FiCheckCircle, color: '#10b981', tint: 'rgba(16, 185, 129, 0.13)' },
  { key: 'closedTickets', label: 'Closed', icon: FiLock, color: '#64748b', tint: 'rgba(100, 116, 139, 0.13)' },
  { key: 'overdueTickets', label: 'Overdue', icon: FiAlertTriangle, color: '#ef4444', tint: 'rgba(239, 68, 68, 0.13)' },
];

const STATUS_COLORS = {
  Open: '#f59e0b',
  'In Progress': '#6366f1',
  Resolved: '#10b981',
  Closed: '#64748b',
};

const StatCard = ({ label, value, icon: Icon, color, tint }) => {
  const animated = useCountUp(typeof value === 'number' ? value : 0);
  return (
    <div className="card emp-dash-stat">
      <div className="emp-dash-stat-top">
        <p className="emp-dash-stat-label">{label}</p>
        {Icon && (
          <span className="icon-box" style={{ background: tint }} aria-hidden="true">
            <Icon size={18} color={color} />
          </span>
        )}
      </div>
      <h2 className="emp-dash-stat-value" style={{ color: color || 'var(--color-text)' }}>
        {animated}
      </h2>
    </div>
  );
};

const EmpDashboardSkeleton = () => (
  <div>
    <div className="page-header">
      <div className="skeleton" style={{ width: 200, height: 28 }} />
      <div className="skeleton" style={{ width: 280, height: 14, marginTop: 10 }} />
    </div>
    <div className="emp-dash-stats">
      {STAT_CONFIG.map((s) => (
        <div key={s.key} className="card emp-dash-stat">
          <div className="emp-dash-stat-top">
            <div className="skeleton" style={{ width: 80, height: 12 }} />
            <div className="skeleton icon-box" style={{ background: 'var(--color-border)' }} />
          </div>
          <div className="skeleton" style={{ width: 50, height: 26, marginTop: 10 }} />
        </div>
      ))}
    </div>
  </div>
);

const EmployeeDashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [myTickets, setMyTickets] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [statsRes, ticketsRes] = await Promise.all([
          api.get('/dashboard/my-stats'),
          api.get('/tickets/my'),
        ]);
        setStats(statsRes.data);
        setMyTickets(Array.isArray(ticketsRes.data) ? ticketsRes.data : []);
      } catch (err) {
        console.error('Failed to load my dashboard stats:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) return <EmpDashboardSkeleton />;

  const hasData = (stats?.totalTickets ?? 0) > 0;
  const urgentTickets = myTickets.filter(
    (t) => (t.priority === 'Critical' || t.priority === 'High') && t.status !== 'Resolved' && t.status !== 'Closed'
  );

  return (
    <div className="emp-dashboard-root">
      <div className="page-header">
        <h1>My Dashboard</h1>
        <p>Your personal ticket queue, resolution performance, and quick workflow links</p>
      </div>

      {/* Performance highlight */}
      <div className="card emp-dash-perf">
        <div className="emp-perf-left">
          <div className="emp-perf-icon-box">
            <FiAward size={24} color="#eab308" />
          </div>
          <div>
            <h3>Welcome back, {user?.name || 'Engineer'}!</h3>
            <p>
              <strong>{stats?.performanceScore ?? 0}</strong> points earned &bull;{' '}
              <strong>{stats?.totalResolved ?? 0}</strong> tickets resolved &bull;{' '}
              Department: <strong>{user?.department?.name || 'General Support'}</strong>
            </p>
          </div>
        </div>

        <div className="emp-quick-nav-pills">
          <Link to="/tickets" className="quick-nav-btn">
            <FiInbox size={14} /> My Queue ({myTickets.filter(t => !['Resolved', 'Closed'].includes(t.status)).length})
          </Link>
          <Link to="/reminders" className="quick-nav-btn">
            <FiBell size={14} /> Reminders
          </Link>
          <Link to="/leaderboard" className="quick-nav-btn">
            <FiTrendingUp size={14} /> Standings
          </Link>
          <Link to="/chat" className="quick-nav-btn">
            <FiMessageSquare size={14} /> Chat
          </Link>
        </div>
      </div>

      {/* Urgent Ticket Alerts */}
      {urgentTickets.length > 0 && (
        <div className="card emp-urgent-card">
          <div className="emp-urgent-header">
            <FiAlertTriangle size={18} color="var(--color-danger)" />
            <h4>High & Critical Priority Escalations ({urgentTickets.length})</h4>
          </div>
          <div className="emp-urgent-list">
            {urgentTickets.map((t) => (
              <Link key={t._id} to={`/tickets/${t._id}`} className="emp-urgent-row">
                <span className="urgent-title">{t.title}</span>
                <div className="urgent-right">
                  <span className={`urgent-priority-chip ${t.priority.toLowerCase()}`}>{t.priority}</span>
                  <StatusBadge status={t.status} />
                  <FiArrowRight size={14} />
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* KPI Stats Grid */}
      <div className="emp-dash-stats">
        {STAT_CONFIG.map(({ key, label, icon, color, tint }) => (
          <StatCard key={key} label={label} value={stats?.[key] ?? 0} icon={icon} color={color} tint={tint} />
        ))}
      </div>

      {/* Analytics Charts */}
      <div className="emp-dash-charts">
        {/* Status distribution */}
        <div className="card emp-dash-chart">
          <h3 style={{ marginBottom: 16 }}>My Tickets by Status</h3>
          {hasData && (stats?.byStatus || []).length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={stats.byStatus}
                  dataKey="count"
                  nameKey="_id"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label={(entry) => `${entry._id} (${entry.count})`}
                >
                  {stats.byStatus.map((entry) => (
                    <Cell key={entry._id} fill={STATUS_COLORS[entry._id] || '#94a3b8'} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty-state" style={{ padding: '48px 20px' }}>
              <FiBarChart2 size={28} />
              <p className="empty-state-title">No tickets assigned</p>
              <p className="empty-state-desc">Your stats will appear once tickets are assigned to you.</p>
            </div>
          )}
        </div>

        {/* Monthly trend */}
        <div className="card emp-dash-chart">
          <h3 style={{ marginBottom: 16 }}>My Monthly Productivity Trend</h3>
          {(stats?.monthlyTrend || []).length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={stats.monthlyTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="created" stroke="#3b82f6" fill="rgba(59, 130, 246, 0.15)" name="Tickets Assigned" />
                <Area type="monotone" dataKey="resolved" stroke="#10b981" fill="rgba(16, 185, 129, 0.15)" name="Tickets Resolved" />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty-state" style={{ padding: '48px 20px' }}>
              <FiBarChart2 size={28} />
              <p className="empty-state-title">No trend data</p>
              <p className="empty-state-desc">Trend will appear as tickets accumulate over months.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EmployeeDashboard;
