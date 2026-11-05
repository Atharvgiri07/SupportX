import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import StatusBadge from '../../components/StatusBadge';
import PriorityBadge from '../../components/PriorityBadge';
import StarRating from '../../components/StarRating';
import Loader from '../../components/Loader';
import TicketTimeline from '../../components/TicketTimeline';
import AISummaryPanel from '../../components/AISummaryPanel';
import { FiCheckCircle, FiArrowLeft, FiSend, FiLock, FiPlay, FiTrash2 } from 'react-icons/fi';
import './TicketDetail.css';

const TicketDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [isResolutionComment, setIsResolutionComment] = useState(false);
  const [posting, setPosting] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [closing, setClosing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [startingWork, setStartingWork] = useState(false);

  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);

  const fetchTicket = async () => {
    try {
      const { data } = await api.get(`/tickets/${id}`);
      setTicket(data);
      if (data.customerRating) {
        setRating(data.customerRating);
      }
      if (data.customerFeedback) {
        setFeedback(data.customerFeedback);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not load ticket');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTicket();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPosting(true);
    try {
      await api.post(`/tickets/${id}/comments`, { text: commentText, isResolution: isResolutionComment });
      setCommentText('');
      setIsResolutionComment(false);
      await fetchTicket();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not add comment');
    } finally {
      setPosting(false);
    }
  };

  const handleResolve = async () => {
    setResolving(true);
    try {
      const { data } = await api.put(`/tickets/${id}/resolve`);
      toast.success(`Resolved — ${data.pointsAwarded || 0} points awarded`);
      if (data.newBadges?.length) {
        data.newBadges.forEach((badge) => toast.success(`🏅 Badge earned: ${badge.name}`));
      }
      await fetchTicket();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not resolve ticket');
    } finally {
      setResolving(false);
    }
  };

  const handleStartWork = async () => {
    setStartingWork(true);
    try {
      await api.put(`/tickets/${id}/status`, { status: 'In Progress' });
      toast.success('Ticket moved to In Progress');
      await fetchTicket();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update status');
    } finally {
      setStartingWork(false);
    }
  };

  const handleClose = async () => {
    setClosing(true);
    try {
      await api.put(`/tickets/${id}/status`, { status: 'Closed' });
      toast.success('Ticket closed');
      await fetchTicket();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not close ticket');
    } finally {
      setClosing(false);
    }
  };

  const handleDeleteTicket = async () => {
    if (!window.confirm(`Permanently delete ticket "${ticket.title}"?`)) return;
    setDeleting(true);
    try {
      await api.delete(`/tickets/${id}`);
      toast.success('Ticket deleted successfully');
      navigate(isAdmin ? '/all-tickets' : '/tickets');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not delete ticket');
    } finally {
      setDeleting(false);
    }
  };

  const handleRateSubmit = async (selectedRating) => {
    const val = selectedRating || rating;
    if (!val) return toast.warning('Please select a star rating first');
    setSubmittingRating(true);
    try {
      await api.put(`/tickets/${id}/rate`, { rating: val, feedback });
      toast.success('Rating and feedback saved!');
      await fetchTicket();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save rating');
    } finally {
      setSubmittingRating(false);
    }
  };

  if (loading) return <Loader />;
  if (!ticket) return <p className="error-text" style={{ padding: 32 }}>Ticket not found.</p>;

  const isResolved = ticket.status === 'Resolved' || ticket.status === 'Closed';

  return (
    <div className="ticket-detail">
      <button className="btn btn-secondary btn-sm ticket-detail-back" onClick={() => navigate(-1)}>
        <FiArrowLeft size={16} /> Back
      </button>

      <div className="card ticket-detail-header">
        <div className="ticket-detail-top">
          <h1>{ticket.title}</h1>
          <div className="ticket-card-badges">
            <PriorityBadge priority={ticket.priority} />
            <StatusBadge status={ticket.status} />
          </div>
        </div>
        <p className="ticket-detail-desc">{ticket.description}</p>
        <div className="ticket-detail-meta">
          <span><strong>Category:</strong> {ticket.category || 'General'}</span>
          <span><strong>Department:</strong> {ticket.department?.name || 'Unassigned'}</span>
          <span><strong>Assigned To:</strong> {ticket.assignedTo?.name || 'Unassigned'}</span>
          <span><strong>Created:</strong> {new Date(ticket.createdAt).toLocaleString()}</span>
          {ticket.dueDate && (
            <div className="detail-field">
              <span className="detail-label">Due Date</span>
              <span style={{
                color: (ticket.status !== 'Resolved' && ticket.status !== 'Closed' && new Date(ticket.dueDate) < new Date())
                  ? '#ef4444' : 'var(--color-text)',
                fontWeight: (ticket.status !== 'Resolved' && ticket.status !== 'Closed' && new Date(ticket.dueDate) < new Date())
                  ? 700 : 400,
              }}>
                {new Date(ticket.dueDate).toLocaleString()}
                {ticket.status !== 'Resolved' && ticket.status !== 'Closed' && new Date(ticket.dueDate) < new Date() && ' ⚠️ OVERDUE'}
              </span>
            </div>
          )}
        </div>

        <div className="ticket-detail-actions" style={{ marginTop: 16, display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
          {ticket.status === 'Open' && (
            <button
              className="btn btn-primary"
              onClick={handleStartWork}
              disabled={startingWork}
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <FiPlay size={15} /> {startingWork ? 'Starting…' : 'Start Working'}
            </button>
          )}

          {ticket.status === 'In Progress' && (
            <button
              className="btn btn-primary"
              onClick={handleResolve}
              disabled={resolving}
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <FiCheckCircle size={16} /> {resolving ? 'Resolving…' : 'Mark as Resolved'}
            </button>
          )}

          {isAdmin && ticket.status === 'Resolved' && (
            <button
              className="btn btn-secondary"
              onClick={handleClose}
              disabled={closing}
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <FiLock size={15} /> {closing ? 'Closing…' : 'Close Ticket'}
            </button>
          )}

          {isAdmin && (
            <button
              className="btn btn-secondary"
              onClick={handleDeleteTicket}
              disabled={deleting}
              style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 'auto', color: 'var(--color-danger)' }}
              title="Delete this ticket"
            >
              <FiTrash2 size={15} /> {deleting ? 'Deleting…' : 'Delete Ticket'}
            </button>
          )}
        </div>

        {ticket.status === 'Resolved' && (
          <div className="ticket-resolution-banner" style={{ marginTop: 16, padding: '12px 16px', background: 'var(--color-primary-tint)', borderRadius: 8 }}>
            <p style={{ color: 'var(--color-success)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
              <FiCheckCircle size={18} /> Ticket Resolved — {ticket.pointsAwarded || 0} points awarded
            </p>
          </div>
        )}

        {ticket.status === 'Closed' && (
          <div className="ticket-closed-banner" style={{ marginTop: 16, padding: '12px 16px', background: 'rgba(100, 116, 139, 0.12)', borderRadius: 8 }}>
            <p style={{ color: 'var(--color-text-muted)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
              <FiLock size={18} /> Ticket is Closed
            </p>
          </div>
        )}

        {isResolved && (
          <div className="ticket-detail-rating-card" style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--color-border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <h4 style={{ margin: 0 }}>⭐ Resolution Rating & Feedback</h4>
              {isAdmin && (
                <span style={{ fontSize: 12, color: 'var(--color-primary)', background: 'var(--color-primary-tint)', padding: '2px 8px', borderRadius: 12, fontWeight: 600 }}>
                  Admin Evaluation
                </span>
              )}
            </div>

            {ticket.customerRating ? (
              <div style={{ marginTop: 8 }}>
                <StarRating value={ticket.customerRating} readOnly />
                {ticket.customerFeedback && (
                  <p style={{ marginTop: 8, fontStyle: 'italic', color: 'var(--color-text-muted)', fontSize: 14 }}>
                    "{ticket.customerFeedback}"
                  </p>
                )}
                {isAdmin && (
                  <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
                    <input
                      type="text"
                      placeholder="Update administrative feedback..."
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      style={{
                        flex: 1,
                        padding: '8px 12px',
                        borderRadius: 8,
                        border: '1px solid var(--color-border)',
                        background: 'var(--color-surface)',
                        color: 'var(--color-text)',
                        fontSize: 14,
                        outline: 'none',
                      }}
                    />
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleRateSubmit(rating || ticket.customerRating)}
                      disabled={submittingRating}
                    >
                      {submittingRating ? 'Saving…' : 'Update Feedback'}
                    </button>
                  </div>
                )}
              </div>
            ) : isAdmin ? (
              <div style={{ marginTop: 12 }}>
                <p style={{ fontSize: 13, color: 'var(--color-text-muted)', marginBottom: 8 }}>
                  Provide an administrative performance score and feedback on this resolution:
                </p>
                <StarRating value={rating} onChange={(val) => { setRating(val); }} readOnly={submittingRating} />
                <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    placeholder="Evaluation feedback comment for employee..."
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: '1px solid var(--color-border)',
                      background: 'var(--color-surface)',
                      color: 'var(--color-text)',
                      fontSize: 14,
                      outline: 'none',
                    }}
                  />
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => handleRateSubmit(rating)}
                    disabled={submittingRating || rating === 0}
                  >
                    {submittingRating ? 'Saving…' : 'Save Feedback'}
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ marginTop: 8, padding: '12px 16px', background: 'var(--color-bg)', borderRadius: 8, border: '1px dashed var(--color-border)' }}>
                <p style={{ margin: 0, color: 'var(--color-text-muted)', fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>ℹ️</span> <strong>Evaluation:</strong> Pending administrator / manager evaluation and feedback.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      <AISummaryPanel ticketId={id} />

      <div className="card ticket-detail-comments">
        <h3 style={{ marginBottom: 16 }}>Comments ({ticket.comments?.length || 0})</h3>

        {ticket.comments?.length === 0 && (
          <p style={{ color: 'var(--color-text-muted)', fontSize: 14 }}>No comments yet.</p>
        )}

        {ticket.comments?.map((comment) => (
          <div key={comment._id} className={`comment${comment.isResolution ? ' comment-resolution' : ''}`}>
            <div className="comment-author">
              <span>{comment.user?.name || 'User'}</span>
              {comment.isResolution && (
                <span className="comment-resolution-tag">
                  <FiCheckCircle size={12} /> Resolution
                </span>
              )}
            </div>
            <p className="comment-text">{comment.text}</p>
          </div>
        ))}

        <form onSubmit={handleAddComment} style={{ marginTop: 20 }}>
          <div className="field">
            <label htmlFor="comment">Add a comment</label>
            <input
              id="comment"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Type your comment or update notes..."
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
            <label className="comment-resolution-checkbox" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
              <input
                type="checkbox"
                checked={isResolutionComment}
                onChange={(e) => setIsResolutionComment(e.target.checked)}
              />
              Mark as official resolution note
            </label>
            <button type="submit" className="btn btn-primary" disabled={posting || !commentText.trim()}>
              <FiSend size={15} /> {posting ? 'Posting…' : 'Add Comment'}
            </button>
          </div>
        </form>
      </div>

      <TicketTimeline ticketId={id} />
    </div>
  );
};

export default TicketDetail;
