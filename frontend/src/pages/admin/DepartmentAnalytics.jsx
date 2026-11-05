import React, { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer } from 'recharts';
import { FiUsers, FiClock, FiCheckCircle, FiActivity } from 'react-icons/fi';
import api from '../../utils/api';
import { toast } from 'react-toastify';
import AIInsightCard from '../../components/AIInsightCard';
import './DepartmentAnalytics.css';

const DepartmentAnalytics = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [summaryMetrics, setSummaryMetrics] = useState(null);
  
  const [selectedDept, setSelectedDept] = useState(null);
  const [aiInsights, setAiInsights] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState(null);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const response = await api.get('/department-analytics/department-performance');
      const rawData = response.data.departments || response.data || [];
      const deptData = Array.isArray(rawData)
        ? rawData.map((d) => ({
            ...d,
            department: d.department || d.name || 'Unknown',
            name: d.name || d.department || 'Unknown',
          }))
        : [];
      setData(deptData);
      
      // Calculate summaries
      if (deptData && deptData.length > 0) {
        const bestSLA = deptData.reduce((prev, curr) => (prev.slaCompliance > curr.slaCompliance) ? prev : curr);
        const mostTickets = deptData.reduce((prev, curr) => (prev.totalTickets > curr.totalTickets) ? prev : curr);
        setSummaryMetrics({
          totalDepartments: deptData.length,
          bestSLA: bestSLA.name || bestSLA.department || 'N/A',
          mostTickets: mostTickets.name || mostTickets.department || 'N/A',
        });
      }
    } catch (error) {
      console.error('Failed to fetch department analytics:', error);
      toast.error('Failed to load analytics data');
    } finally {
      setLoading(false);
    }
  };

  const requestAiInsights = async (deptName) => {
    if (selectedDept === deptName && aiInsights) return; // Already loaded
    
    setSelectedDept(deptName);
    setAiLoading(true);
    setAiError(null);
    
    const deptMetrics = data.find(d => (d.name === deptName || d.department === deptName));
    
    try {
      const response = await api.post('/department-analytics/department-insights', {
        departmentName: deptName,
        metrics: deptMetrics
      });
      setAiInsights(response.data.insights || response.data);
    } catch (error) {
      console.error('AI Insights failed:', error);
      setAiError('Failed to generate insights. The AI service might be unavailable.');
      toast.error('Failed to get AI insights');
    } finally {
      setAiLoading(false);
    }
  };

  if (loading) {
    return <div className="analytics-loading">Loading analytics data...</div>;
  }

  return (
    <div className="department-analytics-page">
      <div className="page-header">
        <h2>Department Performance Analytics</h2>
      </div>

      {summaryMetrics && (
        <div className="summary-cards">
          <div className="stat-card">
            <div className="stat-icon"><FiUsers /></div>
            <div className="stat-content">
              <h4>Total Departments</h4>
              <span className="stat-value">{summaryMetrics.totalDepartments}</span>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon success"><FiCheckCircle /></div>
            <div className="stat-content">
              <h4>Highest SLA Compliance</h4>
              <span className="stat-value">{summaryMetrics.bestSLA}</span>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon primary"><FiActivity /></div>
            <div className="stat-content">
              <h4>Most Active Department</h4>
              <span className="stat-value">{summaryMetrics.mostTickets}</span>
            </div>
          </div>
        </div>
      )}

      <div className="charts-grid">
        <div className="chart-card">
          <h3>Ticket Volume by Department</h3>
          <div className="chart-wrapper">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="name" stroke="var(--color-text-muted)" />
                <YAxis stroke="var(--color-text-muted)" />
                <RechartsTooltip contentStyle={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }} />
                <Legend />
                <Bar dataKey="totalTickets" name="Total Tickets" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="openTickets" name="Open Tickets" fill="var(--color-warning)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="chart-card">
          <h3>SLA Compliance (%)</h3>
          <div className="chart-wrapper">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="name" stroke="var(--color-text-muted)" />
                <YAxis stroke="var(--color-text-muted)" domain={[0, 100]} />
                <RechartsTooltip contentStyle={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }} />
                <Legend />
                <Bar dataKey="slaCompliance" name="SLA Compliance %" fill="var(--color-success)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="data-table-container">
        <h3>Detailed Metrics</h3>
        <p className="table-hint">Click on a department row to generate AI insights</p>
        <div className="table-responsive">
          <table className="analytics-table">
            <thead>
              <tr>
                <th>Department</th>
                <th>Total Tickets</th>
                <th>Open Tickets</th>
                <th>Resolved</th>
                <th>Avg Resolution (hrs)</th>
                <th>SLA Compliance</th>
              </tr>
            </thead>
            <tbody>
              {data.map((dept) => {
                const deptTitle = dept.name || dept.department;
                return (
                  <tr 
                    key={dept._id || deptTitle} 
                    onClick={() => requestAiInsights(deptTitle)}
                    className={selectedDept === deptTitle ? 'selected' : ''}
                  >
                    <td className="dept-name">{deptTitle}</td>
                    <td>{dept.totalTickets}</td>
                    <td>{dept.openTickets}</td>
                    <td>{dept.resolvedTickets !== undefined ? dept.resolvedTickets : (dept.totalTickets - dept.openTickets)}</td>
                    <td>{dept.avgResolutionHours !== undefined ? dept.avgResolutionHours : (dept.avgResolutionTime?.toFixed(1) || 'N/A')}</td>
                    <td>
                      <span className={`sla-badge ${dept.slaCompliance >= 90 ? 'good' : dept.slaCompliance >= 75 ? 'warn' : 'bad'}`}>
                        {dept.slaCompliance}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {selectedDept && (
        <div className="insights-section" id="ai-insights">
          <AIInsightCard 
            departmentName={selectedDept}
            insights={aiInsights}
            loading={aiLoading}
            error={aiError}
          />
        </div>
      )}
    </div>
  );
};

export default DepartmentAnalytics;
