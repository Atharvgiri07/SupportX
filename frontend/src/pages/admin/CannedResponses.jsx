import { useState, useEffect } from 'react';
import api from '../../utils/api';
import { toast } from 'react-toastify';
import { FiZap, FiPlus, FiEdit2, FiTrash2, FiX, FiCopy } from 'react-icons/fi';
import './CannedResponses.css';

const CannedResponses = () => {
  const [responses, setResponses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({ title: '', content: '', category: 'General', shortcut: '' });
  const [filterCat, setFilterCat] = useState('');

  const fetchResponses = async () => {
    try {
      const params = filterCat ? { category: filterCat } : {};
      const res = await api.get('/canned-responses', { params });
      setResponses(res.data);
    } catch { toast.error('Failed to load responses'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchResponses(); }, [filterCat]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editId) { await api.put(`/canned-responses/${editId}`, form); toast.success('Updated'); }
      else { await api.post('/canned-responses', form); toast.success('Created'); }
      setShowForm(false); setForm({ title: '', content: '', category: 'General', shortcut: '' }); setEditId(null);
      fetchResponses();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this response?')) return;
    try { await api.delete(`/canned-responses/${id}`); toast.success('Deleted'); fetchResponses(); }
    catch { toast.error('Failed'); }
  };

  const copyContent = (content) => {
    navigator.clipboard.writeText(content); toast.success('Copied to clipboard');
  };

  const startEdit = (r) => {
    setForm({ title: r.title, content: r.content, category: r.category, shortcut: r.shortcut || '' });
    setEditId(r._id); setShowForm(true);
  };

  const categories = [...new Set(responses.map(r => r.category))];

  return (
    <div className="cr-page">
      <div className="cr-header">
        <h1><FiZap size={24} /> Canned Responses</h1>
        <button className="cr-create-btn" onClick={() => { setShowForm(!showForm); setEditId(null); setForm({ title: '', content: '', category: 'General', shortcut: '' }); }}>
          {showForm ? <><FiX size={16} /> Cancel</> : <><FiPlus size={16} /> New Response</>}
        </button>
      </div>

      {showForm && (
        <form className="cr-form" onSubmit={handleSubmit}>
          <input placeholder="Response Title" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required />
          <div className="cr-form-row">
            <input placeholder="Category" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} />
            <input placeholder="Shortcut (optional)" value={form.shortcut} onChange={e => setForm({ ...form, shortcut: e.target.value })} />
          </div>
          <textarea placeholder="Response content..." value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} rows={5} required />
          <button type="submit" className="cr-submit-btn">{editId ? 'Update' : 'Create'} Response</button>
        </form>
      )}

      <div className="cr-controls">
        <select value={filterCat} onChange={e => setFilterCat(e.target.value)}>
          <option value="">All Categories</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <span className="cr-count">{responses.length} responses</span>
      </div>

      {loading ? <p className="cr-loading">Loading...</p> : responses.length === 0 ? <p className="cr-empty">No canned responses yet</p> : (
        <div className="cr-list">
          {responses.map(r => (
            <div key={r._id} className="cr-card">
              <div className="cr-card-header">
                <span className="cr-cat-badge">{r.category}</span>
                <h3>{r.title}</h3>
                {r.shortcut && <code className="cr-shortcut">/{r.shortcut}</code>}
              </div>
              <p className="cr-content">{r.content}</p>
              <div className="cr-card-footer">
                <span className="cr-author">By {r.createdBy?.name || 'Admin'}</span>
                <div className="cr-card-actions">
                  <button onClick={() => copyContent(r.content)} title="Copy"><FiCopy size={14} /></button>
                  <button onClick={() => startEdit(r)} title="Edit"><FiEdit2 size={14} /></button>
                  <button onClick={() => handleDelete(r._id)} title="Delete" className="delete-btn"><FiTrash2 size={14} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CannedResponses;
