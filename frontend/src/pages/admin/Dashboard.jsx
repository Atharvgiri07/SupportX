import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';
import StatusBadge from '../../components/StatusBadge';
import useCountUp from '../../utils/useCountUp';
import {
  FiAlertTriangle,
  FiInbox,
  FiClock,
  FiCheckCircle,
  FiUsers,
  FiFolder,
  FiAward,
  FiBarChart2,
  FiLock,
  FiLoader,
  FiFilter,
} from 'react-icons/fi';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  Legend,
} from 'recharts';
import './Dashboard.css';

const STAT_CONFIG = [
  { key: 'totalTickets', label: 'Total Tickets', icon: FiInbox, color: '#3b82f6', tint: 'rgba(59, 130, 246, 0.13)' },
  { key: 'openTickets', label: 'Open', icon: FiClock, color: '#f59e0b', tint: 'rgba(245, 158, 11, 0.13)' },
  { key: 'inProgressTickets', label: 'In Progress', icon: FiLoader, color: '#6366f1', tint: 'rgba(99, 102, 241, 0.13)' },
  { key: 'resolvedTickets', label: 'Resolved', icon: FiCheckCircle, color: '#10b981', tint: 'rgba(16, 185, 129, 0.13)' },
  { key: 'closedTickets', label: 'Closed', icon: FiLock, color: '#64748b', tint: 'rgba(100, 116, 139, 0.13)' },
  { key: 'overdueTickets', label: 'Overdue', icon: FiAlertTriangle, color: '#ef4444', tint: 'rgba(239, 68, 68, 0.13)' },
  { key: 'totalEmployees', label: 'Employees', icon: FiUsers, color: '#8b5cf6', tint: 'rgba(139, 92, 246, 0.13)' },
  { key: 'totalDepartments', label: 'Departments', icon: FiFolder, color: '#ec4899', tint: 'rgba(236, 72, 153, 0.13)' },
];

const PRIORITY_COLORS = {
  Low: '#94a3b8',
  Medium: '#3b82f6',
  High: '#f97316',
  Critical: '#ef4444',
};

const STATUS_COLORS = {
  Open: '#f59e0b',
  'In Progress': '#6366f1',
  Resolved: '#10b981',
  Closed: '#64748b',
};

const StatCard = ({ label, value, icon: Icon, color, tint }) => {
  const animated = useCountUp(typeof value === 'number' ? value : 0);
  return (
    <div className="card dashboard-stat">
      <div className="dashboard-stat-top">
        <p className="dashboard-stat-label">{label}</p>
        {Icon && (
          <span className="icon-box" style={{ background: tint }} aria-hidden="true">
            <Icon size={18} color={color} />
          </span>
        )}
      </div>
      <h2 className="dashboard-stat-value" style={{ color: color || 'var(--color-text)' }}>
        {animated}
      </h2>
    </div>
  );
};

const ChartEmptyState = () => (
  <div className="empty-state" style={{ padding: '48px 20px' }}>
    <FiBarChart2 size={28} />
    <p className="empty-state-title">No data yet</p>
    <p className="empty-state-desc">Chart will populate once tickets come in.</p>
  </div>
);

const DashboardSkeleton = () => (
  <div>
    <div className="page-header">
      <div className="skeleton" style={{ width: 220, height: 28 }} />
      <div className="skeleton" style={{ width: 320, height: 14, marginTop: 10 }} />
    </div>
    <div className="dashboard-stats">
      {STAT_CONFIG.map((s) => (
        <div key={s.key} className="card dashboard-stat">
          <div className="dashboard-stat-top">
            <div className="skeleton" style={{ width: 90, height: 12 }} />
            <div className="skeleton icon-box" style={{ background: 'var(--color-border)' }} />
          </div>
          <div className="skeleton" style={{ width: 60, height: 26, marginTop: 10 }} />
        </div>
      ))}
    </div>
    <div className="dashboard-charts">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className={`card dashboard-chart${i >= 2 ? ' dashboard-chart-wide' : ''}`}>
          <div className="skeleton" style={{ width: 140, height: 16, marginBottom: 16 }} />
          <div className="skeleton" style={{ width: '100%', height: 220 }} />
        </div>
      ))}
    </div>
  </div>
);

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [chartData, setChartData] = useState(null);
  const [urgentTickets, setUrgentTickets] = useState([]);
  const [topPerformers, setTopPerformers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [selectedDept, setSelectedDept] = useState('');
  const [loading, setLoading] = useState(true);
  const [chartLoading, setChartLoading] = useState(false);

  // Initial load — departments + global data
  useEffect(() => {
    const load = async () => {
      try {
        const [statsRes, chartRes, ticketsRes, performanceRes, deptRes] = await Promise.all([
          api.get('/dashboard/stats'),
          api.get('/dashboard/chart-data'),
          api.get('/tickets'),
          api.get('/performance/all'),
          api.get('/departments'),
        ]);
        setStats(statsRes.data);
        setChartData(chartRes.data);
        setDepartments(Array.isArray(deptRes.data) ? deptRes.data : []);

        const tList = Array.isArray(ticketsRes.data) ? ticketsRes.data : [];
        setUrgentTickets(
          tList.filter(
            (t) => t.priority === 'Critical' && t.status !== 'Resolved' && t.status !== 'Closed'
          )
        );

        const perfList = Array.isArray(performanceRes.data) ? performanceRes.data : [];
        setTopPerformers(perfList.slice(0, 5));
      } catch (err) {
        console.error('Failed to load dashboard data:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  // Re-fetch when department selection changes
  useEffect(() => {
    if (loading) return; // Skip on initial load
    const fetchFiltered = async () => {
      setChartLoading(true);
      try {
        const query = selectedDept ? `?department=${selectedDept}` : '';
        const [statsRes, chartRes] = await Promise.all([
          api.get(`/dashboard/stats${query}`),
          api.get(`/dashboard/chart-data${query}`),
        ]);
        setStats(statsRes.data);
        setChartData(chartRes.data);
      } catch (err) {
        console.error('Failed to load filtered data:', err);
      } finally {
        setChartLoading(false);
      }
    };
    fetchFiltered();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDept]);

  if (loading) return <DashboardSkeleton />;

  const hasTicketData = (stats?.totalTickets ?? 0) > 0;
  const selectedDeptName = selectedDept
    ? departments.find((d) => d._id === selectedDept)?.name || 'Department'
    : 'All Departments';

  return (
    <div>
      <div className="page-header">
        <h1>Admin Dashboard</h1>
        <p>Real-time analytics, SLA tracking, and ticket metrics</p>
      </div>

      {/* Department Filter */}
      <div className="dashboard-dept-filter">
        <FiFilter size={16} />
        <select
          value={selectedDept}
          onChange={(e) => setSelectedDept(e.target.value)}
          className="dashboard-dept-select"
        >
          <option value="">All Departments</option>
          {departments.map((dept) => (
            <option key={dept._id} value={dept._id}>
              {dept.name}
            </option>
          ))}
        </select>
        {chartLoading && <span className="dashboard-filter-loading">Updating...</span>}
      </div>

      {urgentTickets.length > 0 && !selectedDept && (
        <div className="card dashboard-urgent">
          <div className="dashboard-urgent-header">
            <FiAlertTriangle size={18} color="var(--color-danger)" />
            <h3>Urgent & Critical Tickets ({urgentTickets.length})</h3>
          </div>
          {urgentTickets.map((t) => (
            <Link key={t._id} to={`/tickets/${t._id}`} className="dashboard-urgent-item">
              <span style={{ fontWeight: 600 }}>{t.title}</span>
              <span className="dashboard-urgent-right">
                <StatusBadge status={t.status} />
                <span className="dashboard-urgent-assignee">{t.assignedTo?.name || 'Unassigned'}</span>
              </span>
            </Link>
          ))}
        </div>
      )}

      <div className="dashboard-stats">
        {STAT_CONFIG.map(({ key, label, icon, color, tint }) => (
          <StatCard key={key} label={label} value={stats?.[key] ?? 0} icon={icon} color={color} tint={tint} />
        ))}
      </div>

      <div className="dashboard-charts">
        {/* Tickets by Status */}
        <div className="card dashboard-chart">
          <h3 style={{ marginBottom: 16 }}>Tickets by Status — {selectedDeptName}</h3>
          {hasTicketData ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={chartData?.byStatus || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="_id" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} name="Tickets">
                  {(chartData?.byStatus || []).map((entry) => (
                    <Cell key={entry._id} fill={STATUS_COLORS[entry._id] || 'var(--color-primary)'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <ChartEmptyState />
          )}
        </div>

        {/* Tickets by Priority */}
        <div className="card dashboard-chart">
          <h3 style={{ marginBottom: 16 }}>Tickets by Priority</h3>
          {hasTicketData ? (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={chartData?.byPriority || []}
                  dataKey="count"
                  nameKey="_id"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label={(entry) => `${entry._id} (${entry.count})`}
                >
                  {(chartData?.byPriority || []).map((entry) => (
                    <Cell key={entry._id} fill={PRIORITY_COLORS[entry._id] || '#94a3b8'} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <ChartEmptyState />
          )}
        </div>

        {/* Tickets by Department */}
        {!selectedDept && (
          <div className="card dashboard-chart dashboard-chart-wide">
            <h3 style={{ marginBottom: 16 }}>Tickets by Department</h3>
            {hasTicketData ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={chartData?.byDepartment || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="department" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#8b5cf6" radius={[6, 6, 0, 0]} name="Tickets" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ChartEmptyState />
            )}
          </div>
        )}

        {/* Monthly Trend */}
        <div className="card dashboard-chart dashboard-chart-wide">
          <h3 style={{ marginBottom: 16 }}>Monthly Ticket Trend — {selectedDeptName}</h3>
          {(chartData?.monthlyTrend || []).length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={chartData.monthlyTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="created"
                  stroke="#3b82f6"
                  fill="rgba(59, 130, 246, 0.15)"
                  name="Created"
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  stroke="#10b981"
                  fill="rgba(16, 185, 129, 0.15)"
                  name="Resolved"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <ChartEmptyState />
          )}
        </div>
      </div>

      {topPerformers.length > 0 && !selectedDept && (
        <div className="card dashboard-performers">
          <h3 style={{ marginBottom: 16 }}>
            <FiAward size={18} color="#eab308" style={{ verticalAlign: -3, marginRight: 6 }} />
            Top Employee Performers
          </h3>
          <div className="dashboard-performers-grid">
            {topPerformers.map((emp, index) => (
              <div key={emp._id} className="dashboard-performer">
                <span className="dashboard-performer-rank">#{index + 1}</span>
                <div>
                  <p className="dashboard-performer-name">{emp.name}</p>
                  <p className="dashboard-performer-dept">{emp.department?.name || 'Unassigned'}</p>
                  <p className="dashboard-performer-score">
                    {emp.performanceScore} pts &bull; {emp.totalResolved} resolved
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
