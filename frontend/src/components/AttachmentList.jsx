import { useState, useEffect } from 'react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-toastify';
import { FiFile, FiImage, FiDownload, FiTrash2, FiPaperclip } from 'react-icons/fi';
import './AttachmentList.css';

const AttachmentList = ({ ticketId, refreshTrigger }) => {
  const { user } = useAuth();
  const [attachments, setAttachments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ticketId) return;
    api.get(`/tickets/${ticketId}/attachments`).then(r => setAttachments(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, [ticketId, refreshTrigger]);

  const handleDelete = async (id) => {
    if (!confirm('Delete this attachment?')) return;
    try { await api.delete(`/attachments/${id}`); setAttachments(prev => prev.filter(a => a._id !== id)); toast.success('Deleted'); }
    catch { toast.error('Failed to delete'); }
  };

  const handleDownload = async (id, name) => {
    try {
      const res = await api.get(`/attachments/${id}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      window.URL.revokeObjectURL(url);
    } catch { toast.error('Download failed'); }
  };

  const formatSize = (b) => b < 1024 ? b + ' B' : b < 1048576 ? (b/1024).toFixed(1) + ' KB' : (b/1048576).toFixed(1) + ' MB';

  if (loading || !attachments.length) return null;

  return (
    <div className="attachment-list">
      <h4 className="attachment-title"><FiPaperclip size={16} /> Attachments ({attachments.length})</h4>
      <div className="attachment-grid">
        {attachments.map(att => (
          <div key={att._id} className="attachment-item">
            <div className="attachment-icon">{att.mimetype?.startsWith('image/') ? <FiImage size={20} /> : <FiFile size={20} />}</div>
            <div className="attachment-info">
              <span className="attachment-name">{att.originalName}</span>
              <span className="attachment-meta">{formatSize(att.size)} • {att.uploadedBy?.name} • {new Date(att.createdAt).toLocaleDateString()}</span>
            </div>
            <div className="attachment-actions">
              <button onClick={() => handleDownload(att._id, att.originalName)} title="Download"><FiDownload size={14} /></button>
              {(att.uploadedBy?._id === user?._id || user?.role === 'admin') && (
                <button onClick={() => handleDelete(att._id)} title="Delete" className="delete-btn"><FiTrash2 size={14} /></button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AttachmentList;
