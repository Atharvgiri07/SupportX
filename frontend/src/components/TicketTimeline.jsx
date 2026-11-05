import React, { useState, useEffect } from 'react';
import { 
  FiPlusCircle, FiUserCheck, FiRefreshCw, FiAlertTriangle, 
  FiMessageSquare, FiCheckCircle, FiLock, FiStar, FiUsers, FiClock
} from 'react-icons/fi';
import api from '../utils/api';
import { toast } from 'react-toastify';
import './TicketTimeline.css';

const getActionIcon = (action) => {
  switch (action) {
    case 'created': return <FiPlusCircle className="timeline-icon created" />;
    case 'assigned': return <FiUserCheck className="timeline-icon assigned" />;
    case 'status_changed': return <FiRefreshCw className="timeline-icon status-changed" />;
    case 'priority_changed': return <FiAlertTriangle className="timeline-icon priority-changed" />;
    case 'comment_added': return <FiMessageSquare className="timeline-icon comment-added" />;
    case 'resolved': return <FiCheckCircle className="timeline-icon resolved" />;
    case 'closed': return <FiLock className="timeline-icon closed" />;
    case 'rated': return <FiStar className="timeline-icon rated" />;
    case 'reopened': return <FiRefreshCw className="timeline-icon reopened" />;
    case 'reassigned': return <FiUsers className="timeline-icon reassigned" />;
    default: return <FiClock className="timeline-icon default" />;
  }
};

const TicketTimeline = ({ ticketId }) => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const response = await api.get(`/tickets/${ticketId}/history`);
        setHistory(response.data.history || response.data);
      } catch (error) {
        toast.error('Failed to load ticket history');
        console.error('History fetch error:', error);
      } finally {
        setLoading(false);
      }
    };

    if (ticketId) {
      fetchHistory();
    }
  }, [ticketId]);

  if (loading) {
    return <div className="timeline-loading">Loading timeline...</div>;
  }

  if (!history || history.length === 0) {
    return <div className="timeline-empty">No activity history available.</div>;
  }

  return (
    <div className="ticket-timeline">
      <h3 className="timeline-title">Activity History</h3>
      <div className="timeline-container">
        {history.map((event, index) => (
          <div className="timeline-item" key={event._id || index} style={{ animationDelay: `${index * 0.1}s` }}>
            <div className="timeline-icon-wrapper">
              {getActionIcon(event.action)}
            </div>
            <div className="timeline-content">
              <div className="timeline-header">
                <span className="timeline-action">{(event.action || '').replace(/_/g, ' ')}</span>
                <span className="timeline-time">{new Date(event.timestamp || event.createdAt).toLocaleString()}</span>
              </div>
              <div className="timeline-user">
                by {event.user?.name || event.userName || 'System'}
              </div>
              {event.description && (
                <div className="timeline-desc">{event.description}</div>
              )}
              {(event.oldValue || event.newValue) && (
                <div className="timeline-changes">
                  {event.oldValue && <span className="old-val">{String(event.oldValue)}</span>}
                  {event.oldValue && event.newValue && <span className="val-sep">→</span>}
                  {event.newValue && <span className="new-val">{String(event.newValue)}</span>}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default TicketTimeline;
