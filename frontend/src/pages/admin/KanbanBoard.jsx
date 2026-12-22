import { useState, useEffect, useCallback } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import api from '../../utils/api';
import { toast } from 'react-toastify';
import { FiFilter, FiRefreshCw, FiClock, FiUser, FiAlertTriangle, FiChevronDown } from 'react-icons/fi';
import { formatTicketKey } from '../../utils/ticketFormat';
import './KanbanBoard.css';

const COLUMNS = [
  { id: 'Open', title: 'Open', color: '#3b82f6' },
  { id: 'In Progress', title: 'In Progress', color: '#f59e0b' },
  { id: 'Resolved', title: 'Resolved', color: '#10b981' },
  { id: 'Closed', title: 'Closed', color: '#6b7280' },
];

const PRIORITY_COLORS = { Critical: '#ef4444', High: '#f97316', Medium: '#f59e0b', Low: '#22c55e' };

const KanbanBoard = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { socket } = useSocket();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterDept, setFilterDept] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [departments, setDepartments] = useState([]);
  const [showFilters, setShowFilters] = useState(false);

  const fetchTickets = useCallback(async () => {
    try {
      const endpoint = isAdmin ? '/tickets' : '/tickets/my';
      const res = await api.get(endpoint);
      setTickets(Array.isArray(res.data) ? res.data : []);
    } catch { toast.error('Failed to load tickets'); }
    finally { setLoading(false); }
  }, [isAdmin]);

  useEffect(() => {
    fetchTickets();
    api.get('/departments').then(r => setDepartments(r.data)).catch(() => {});
  }, [fetchTickets]);

  useEffect(() => {
    if (!socket) return;
    const handler = (data) => setTickets(prev => prev.map(t => t._id === data.ticket._id ? { ...t, ...data.ticket } : t));
    socket.on('ticket_status_changed', handler);
    return () => socket.off('ticket_status_changed', handler);
  }, [socket]);

  const getColumnTickets = (status) => tickets.filter(t => {
    if (t.status !== status) return false;
    if (filterDept && t.department?._id !== filterDept) return false;
    if (filterPriority && t.priority !== filterPriority) return false;
    return true;
  });

  const handleDragEnd = async (result) => {
    const { destination, source, draggableId } = result;
    if (!destination || destination.droppableId === source.droppableId) return;
    const newStatus = destination.droppableId;
    setTickets(prev => prev.map(t => t._id === draggableId ? { ...t, status: newStatus } : t));
    try {
      await api.patch(`/tickets/${draggableId}/quick-status`, { status: newStatus });
      toast.success(`Moved to ${newStatus}`);
    } catch (err) {
      setTickets(prev => prev.map(t => t._id === draggableId ? { ...t, status: source.droppableId } : t));
      toast.error(err.response?.data?.message || 'Failed to update');
    }
  };

  const getSLAStatus = (t) => {
    if (!t.dueDate || t.status === 'Resolved' || t.status === 'Closed') return null;
    const h = (new Date(t.dueDate) - new Date()) / 3600000;
    if (h < 0) return 'overdue';
    if (h < 4) return 'critical';
    if (h < 12) return 'warning';
    return 'ok';
  };

  if (loading) return <div className="kanban-loading"><FiRefreshCw className="spin" size={24} /><p>Loading Kanban board...</p></div>;

  return (
    <div className="kanban-page">
      <div className="kanban-header">
        <h1>{isAdmin ? 'Kanban Board' : 'My Ticket Board'}</h1>
        <div className="kanban-actions">
          <button className="kanban-filter-btn" onClick={() => setShowFilters(!showFilters)}>
            <FiFilter size={16} /> Filters <FiChevronDown size={14} className={showFilters ? 'rotated' : ''} />
          </button>
          <button className="kanban-refresh-btn" onClick={fetchTickets}><FiRefreshCw size={16} /></button>
        </div>
      </div>
      {showFilters && (
        <div className="kanban-filters">
          <select value={filterDept} onChange={e => setFilterDept(e.target.value)}>
            <option value="">All Departments</option>
            {departments.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
          </select>
          <select value={filterPriority} onChange={e => setFilterPriority(e.target.value)}>
            <option value="">All Priorities</option>
            {['Critical','High','Medium','Low'].map(p => <option key={p} value={p}>{p}</option>)}
          </select>
          {(filterDept || filterPriority) && <button className="kanban-clear-btn" onClick={() => { setFilterDept(''); setFilterPriority(''); }}>Clear</button>}
        </div>
      )}
      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="kanban-board">
          {COLUMNS.map(col => {
            const colTickets = getColumnTickets(col.id);
            return (
              <div className="kanban-column" key={col.id}>
                <div className="kanban-column-header" style={{ borderTopColor: col.color }}>
                  <h3>{col.title}</h3>
                  <span className="kanban-count">{colTickets.length}</span>
                </div>
                <Droppable droppableId={col.id}>
                  {(provided, snapshot) => (
                    <div className={`kanban-column-body ${snapshot.isDraggingOver ? 'drag-over' : ''}`} ref={provided.innerRef} {...provided.droppableProps}>
                      {colTickets.map((ticket, index) => {
                        const sla = getSLAStatus(ticket);
                        return (
                          <Draggable key={ticket._id} draggableId={ticket._id} index={index}>
                            {(provided, snapshot) => (
                              <div className={`kanban-card ${snapshot.isDragging ? 'dragging' : ''} ${sla === 'overdue' ? 'sla-overdue' : ''}`}
                                ref={provided.innerRef} {...provided.draggableProps} {...provided.dragHandleProps}
                                onClick={() => window.open(`/tickets/${ticket._id}`, '_blank')}>
                                <div className="kanban-card-header">
                                  <span className="kanban-priority-dot" style={{ background: PRIORITY_COLORS[ticket.priority] }} />
                                  <span className="kanban-card-id">{formatTicketKey(ticket)}</span>
                                  {sla === 'overdue' && <FiAlertTriangle className="sla-icon overdue" size={14} />}
                                  {sla === 'critical' && <FiClock className="sla-icon critical" size={14} />}
                                  {sla === 'warning' && <FiClock className="sla-icon warning" size={14} />}
                                </div>
                                <h4 className="kanban-card-title">{ticket.title}</h4>
                                <div className="kanban-card-meta">
                                  <span className="kanban-card-dept">{ticket.department?.name || 'N/A'}</span>
                                  <span className="kanban-card-category">{ticket.category}</span>
                                </div>
                                {ticket.tags?.length > 0 && (
                                  <div className="kanban-card-tags">
                                    {ticket.tags.slice(0, 3).map(tag => <span key={tag} className="kanban-tag">{tag}</span>)}
                                    {ticket.tags.length > 3 && <span className="kanban-tag-more">+{ticket.tags.length - 3}</span>}
                                  </div>
                                )}
                                <div className="kanban-card-footer">
                                  <span className="kanban-assignee"><FiUser size={12} />{ticket.assignedTo?.name || 'Unassigned'}</span>
                                  <span className={`kanban-priority-badge ${ticket.priority.toLowerCase()}`}>{ticket.priority}</span>
                                </div>
                              </div>
                            )}
                          </Draggable>
                        );
                      })}
                      {provided.placeholder}
                      {colTickets.length === 0 && <div className="kanban-empty">No tickets</div>}
                    </div>
                  )}
                </Droppable>
              </div>
            );
          })}
        </div>
      </DragDropContext>
    </div>
  );
};

export default KanbanBoard;
