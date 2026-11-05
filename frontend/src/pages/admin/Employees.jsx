import { useState, useEffect, useMemo } from 'react';
import { toast } from 'react-toastify';
import api from '../../utils/api';
import Loader from '../../components/Loader';
import {
  FiUsers,
  FiUserPlus,
  FiSearch,
  FiCheckCircle,
  FiAlertCircle,
  FiTrash2,
  FiClock,
  FiLock,
  FiPhone,
  FiX,
  FiStar,
} from 'react-icons/fi';
import './Employees.css';

const Employees = () => {
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');

  // Add Employee Modal Form State
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newDepartment, setNewDepartment] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [creating, setCreating] = useState(false);

  const fetchAll = async () => {
    try {
      const [empRes, deptRes] = await Promise.all([
        api.get('/performance/all'),
        api.get('/departments'),
      ]);
      setEmployees(Array.isArray(empRes.data) ? empRes.data : []);
      setDepartments(Array.isArray(deptRes.data) ? deptRes.data : []);
    } catch (err) {
      toast.error('Could not load employee data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleDepartmentChange = async (employeeId, departmentId) => {
    setSavingId(employeeId);
    try {
      await api.put(`/auth/employees/${employeeId}/department`, { department: departmentId || null });
      toast.success('Department updated successfully');
      await fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update department');
    } finally {
      setSavingId(null);
    }
  };

  const handleToggleStatus = async (employeeId, currentStatus) => {
    try {
      const { data } = await api.put(`/auth/employees/${employeeId}/toggle-status`);
      toast.success(data.message || 'Status updated');
      setEmployees((prev) =>
        prev.map((e) => (e._id === employeeId ? { ...e, isActive: !currentStatus } : e))
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to toggle status');
    }
  };

  const handleDelete = async (employeeId, employeeName) => {
    if (!window.confirm(`Are you sure you want to remove ${employeeName} from the employee roster?`)) return;
    try {
      await api.delete(`/auth/employees/${employeeId}`);
      toast.success('Employee deleted');
      setEmployees((prev) => prev.filter((e) => e._id !== employeeId));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not delete employee');
    }
  };

  const handleCreateEmployee = async (e) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim() || !newPassword) {
      return toast.warning('Name, email, and password are required');
    }

    setCreating(true);
    try {
      await api.post('/auth/register', {
        name: newName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        department: newDepartment || undefined,
        phone: newPhone.trim(),
      });
      toast.success('New employee registered successfully!');
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewDepartment('');
      setNewPhone('');
      setShowAddModal(false);
      await fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to register employee');
    } finally {
      setCreating(false);
    }
  };

  // Summary Metrics
  const { totalCount, activeCount, inactiveCount, unassignedCount } = useMemo(() => {
    let active = 0;
    let inactive = 0;
    let unassigned = 0;

    employees.forEach((e) => {
      if (e.isActive) active++;
      else inactive++;

      if (!e.department) unassigned++;
    });

    return {
      totalCount: employees.length,
      activeCount: active,
      inactiveCount: inactive,
      unassignedCount: unassigned,
    };
  }, [employees]);

  // Dynamic Filtering
  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      // Department Filter
      if (selectedDept === 'Unassigned' && emp.department) return false;
      if (selectedDept !== 'All' && selectedDept !== 'Unassigned' && emp.department?._id !== selectedDept && emp.department?.name !== selectedDept) {
        return false;
      }

      // Status Filter
      if (selectedStatus === 'Active' && !emp.isActive) return false;
      if (selectedStatus === 'Inactive' && emp.isActive) return false;

      // Search
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchName = (emp.name || '').toLowerCase().includes(q);
        const matchEmail = (emp.email || '').toLowerCase().includes(q);
        const matchPhone = (emp.phone || '').toLowerCase().includes(q);
        const matchDept = (emp.department?.name || '').toLowerCase().includes(q);
        return matchName || matchEmail || matchPhone || matchDept;
      }

      return true;
    });
  }, [employees, selectedDept, selectedStatus, search]);

  if (loading) return <Loader />;

  return (
    <div className="employees-page-root">
      {/* ── Page Header ── */}
      <div className="employees-header">
        <div>
          <h1>Workforce Roster & Employees</h1>
          <p style={{ color: 'var(--color-text-muted)', marginTop: 4 }}>
            Manage staff accounts, assign support departments, and monitor real-time queue capacity
          </p>
        </div>

        <button className="btn btn-primary" onClick={() => setShowAddModal(true)}>
          <FiUserPlus size={16} /> <span>Add New Employee</span>
        </button>
      </div>

      {/* ── Summary KPI Cards ── */}
      <div className="employees-kpi-grid">
        <div
          className={`card employees-kpi-card ${selectedStatus === 'All' && selectedDept === 'All' ? 'active' : ''}`}
          onClick={() => { setSelectedStatus('All'); setSelectedDept('All'); }}
        >
          <div className="kpi-icon-pill" style={{ background: 'rgba(59, 130, 246, 0.12)', color: '#3b82f6' }}>
            <FiUsers size={18} />
          </div>
          <div>
            <span className="kpi-label">Total Roster</span>
            <h3 className="kpi-val">{totalCount}</h3>
          </div>
        </div>

        <div
          className={`card employees-kpi-card ${selectedStatus === 'Active' ? 'active' : ''}`}
          onClick={() => setSelectedStatus('Active')}
        >
          <div className="kpi-icon-pill" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#10b981' }}>
            <FiCheckCircle size={18} />
          </div>
          <div>
            <span className="kpi-label">Active Staff</span>
            <h3 className="kpi-val">{activeCount}</h3>
          </div>
        </div>

        <div
          className={`card employees-kpi-card ${selectedStatus === 'Inactive' ? 'active' : ''}`}
          onClick={() => setSelectedStatus('Inactive')}
        >
          <div className="kpi-icon-pill" style={{ background: 'rgba(148, 163, 184, 0.15)', color: '#64748b' }}>
            <FiLock size={18} />
          </div>
          <div>
            <span className="kpi-label">Deactivated</span>
            <h3 className="kpi-val">{inactiveCount}</h3>
          </div>
        </div>

        <div
          className={`card employees-kpi-card ${selectedDept === 'Unassigned' ? 'active' : ''}`}
          onClick={() => setSelectedDept('Unassigned')}
        >
          <div className="kpi-icon-pill" style={{ background: 'rgba(245, 158, 11, 0.12)', color: '#f59e0b' }}>
            <FiAlertCircle size={18} />
          </div>
          <div>
            <span className="kpi-label">Unassigned Dept</span>
            <h3 className="kpi-val" style={{ color: unassignedCount > 0 ? '#f59e0b' : 'inherit' }}>{unassignedCount}</h3>
          </div>
        </div>
      </div>

      {/* ── Filter & Search Command Bar ── */}
      <div className="card employees-filter-card">
        <div className="employees-search-wrap">
          <FiSearch size={15} className="search-icon" />
          <input
            type="text"
            placeholder="Search employee by name, email, phone, or dept..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="employees-search-input"
          />
        </div>

        <div className="employees-controls-row">
          <div className="filter-select-group">
            <label htmlFor="dept-filter">Department:</label>
            <select
              id="dept-filter"
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="employees-select"
            >
              <option value="All">All Departments</option>
              <option value="Unassigned">⚠️ Unassigned Only</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>{d.name}</option>
              ))}
            </select>
          </div>

          <div className="filter-select-group">
            <label htmlFor="status-filter">Status:</label>
            <select
              id="status-filter"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="employees-select"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>
      </div>

      {/* ── Main Employees Table Card ── */}
      <div className="card employees-table-card">
        <div className="table-responsive">
          <table className="employees-modern-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Department Assignment</th>
                <th>Active Queue</th>
                <th>Resolved</th>
                <th>Score</th>
                <th>Account Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredEmployees.map((emp) => {
                const initial = emp.name ? emp.name.charAt(0).toUpperCase() : 'U';

                return (
                  <tr key={emp._id} className={!emp.isActive ? 'is-inactive-row' : ''}>
                    <td>
                      <div className="emp-user-cell">
                        <div className="emp-avatar-box">
                          {emp.avatar ? (
                            <img src={emp.avatar} alt={emp.name} className="emp-avatar-img" />
                          ) : (
                            <span>{initial}</span>
                          )}
                        </div>
                        <div className="emp-details">
                          <span className="emp-name">{emp.name}</span>
                          <span className="emp-email">{emp.email}</span>
                          {emp.phone && <span className="emp-phone"><FiPhone size={10} /> {emp.phone}</span>}
                        </div>
                      </div>
                    </td>

                    <td>
                      <select
                        className="employees-dept-select"
                        value={emp.department?._id || ''}
                        disabled={savingId === emp._id}
                        onChange={(e) => handleDepartmentChange(emp._id, e.target.value)}
                      >
                        <option value="">⚠️ Unassigned</option>
                        {departments.map((dept) => (
                          <option key={dept._id} value={dept._id}>
                            {dept.name}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td>
                      <span className="emp-workload-chip">
                        <FiClock size={12} /> {emp.currentOpen || 0} Open
                      </span>
                    </td>

                    <td>
                      <span className="emp-resolved-text">
                        <FiCheckCircle size={12} color="#10b981" /> {emp.totalResolved || 0}
                      </span>
                    </td>

                    <td>
                      <span className="emp-score-badge">
                        <FiStar size={12} /> {emp.performanceScore || 0} pts
                      </span>
                    </td>

                    <td>
                      <button
                        className={`status-toggle-pill ${emp.isActive ? 'active' : 'inactive'}`}
                        onClick={() => handleToggleStatus(emp._id, emp.isActive)}
                        title="Click to toggle active status"
                      >
                        <span className="toggle-dot" />
                        {emp.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>

                    <td style={{ textAlign: 'right' }}>
                      <button
                        className="emp-delete-action-btn"
                        onClick={() => handleDelete(emp._id, emp.name)}
                        title="Remove Employee from Roster"
                      >
                        <FiTrash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filteredEmployees.length === 0 && (
          <div className="empty-employees-state">
            <FiUsers size={36} color="var(--color-text-muted)" />
            <h4>No employees found</h4>
            <p>Try clearing your search or switching to "All" departments filter.</p>
          </div>
        )}
      </div>

      {/* ── Add Employee Modal ── */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div className="card add-employee-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-row">
              <div className="modal-title-left">
                <FiUserPlus size={20} color="var(--color-primary)" />
                <h3>Onboard New Employee</h3>
              </div>
              <button className="modal-close-btn" onClick={() => setShowAddModal(false)}>
                <FiX size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateEmployee} style={{ marginTop: 16 }}>
              <div className="field">
                <label>Full Name</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Sarah Jenkins"
                  required
                  autoFocus
                />
              </div>

              <div className="field">
                <label>Email Address</label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="sarah@supportx.com"
                  required
                />
              </div>

              <div className="field">
                <label>Temporary Password</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 8 chars (e.g. Pass@123)"
                  minLength={8}
                  required
                />
                <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '4px', display: 'block' }}>
                  Must include uppercase, lowercase, number & special character
                </span>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label>Department</label>
                  <select value={newDepartment} onChange={(e) => setNewDepartment(e.target.value)}>
                    <option value="">Unassigned</option>
                    {departments.map((d) => (
                      <option key={d._id} value={d._id}>{d.name}</option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label>Phone Number (Optional)</label>
                  <input
                    type="text"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowAddModal(false)}
                  disabled={creating}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={creating}
                >
                  {creating ? 'Creating Account...' : 'Register Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Employees;
