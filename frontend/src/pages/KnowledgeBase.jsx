import { useState, useEffect } from 'react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-toastify';
import { FiBook, FiPlus, FiSearch, FiEye, FiThumbsUp, FiThumbsDown, FiEdit2, FiTrash2, FiX } from 'react-icons/fi';
import './KnowledgeBase.css';

const KnowledgeBase = () => {
  const { user } = useAuth();
  const [articles, setArticles] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', content: '', category: '', tags: '' });
  const [editId, setEditId] = useState(null);
  const isAdmin = user?.role === 'admin';

  const fetchArticles = async () => {
    try {
      const params = {};
      if (search) params.search = search;
      if (filterCat) params.category = filterCat;
      const res = await api.get('/articles', { params });
      setArticles(res.data);
    } catch { toast.error('Failed to load articles'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchArticles(); }, [search, filterCat]);
  useEffect(() => { api.get('/articles/categories').then(r => setCategories(r.data)).catch(() => {}); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form, tags: form.tags.split(',').map(t => t.trim()).filter(Boolean) };
      if (editId) { await api.put(`/articles/${editId}`, payload); toast.success('Article updated'); }
      else { await api.post('/articles', payload); toast.success('Article created'); }
      setShowForm(false); setForm({ title: '', content: '', category: '', tags: '' }); setEditId(null);
      fetchArticles();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this article?')) return;
    try { await api.delete(`/articles/${id}`); toast.success('Deleted'); setSelectedArticle(null); fetchArticles(); }
    catch { toast.error('Failed to delete'); }
  };

  const handleVote = async (id, helpful) => {
    try { await api.post(`/articles/${id}/vote`, { helpful }); toast.success(helpful ? 'Glad it helped!' : 'Thanks for feedback'); fetchArticles(); }
    catch { /* silent */ }
  };

  const startEdit = (article) => {
    setForm({ title: article.title, content: article.content, category: article.category, tags: (article.tags || []).join(', ') });
    setEditId(article._id); setShowForm(true); setSelectedArticle(null);
  };

  if (selectedArticle) {
    return (
      <div className="kb-page">
        <button className="kb-back-btn" onClick={() => setSelectedArticle(null)}>← Back to Articles</button>
        <div className="kb-article-detail">
          <div className="kb-article-header">
            <h1>{selectedArticle.title}</h1>
            <div className="kb-article-meta">
              <span className="kb-cat-badge">{selectedArticle.category}</span>
              <span><FiEye size={14} /> {selectedArticle.viewCount} views</span>
              <span>By {selectedArticle.author?.name || 'Admin'}</span>
            </div>
          </div>
          <div className="kb-article-body">{selectedArticle.content}</div>
          {selectedArticle.tags?.length > 0 && (
            <div className="kb-article-tags">{selectedArticle.tags.map(t => <span key={t} className="kb-tag">{t}</span>)}</div>
          )}
          <div className="kb-article-actions">
            <span className="kb-helpful-text">Was this helpful?</span>
            <button className="kb-vote-btn helpful" onClick={() => handleVote(selectedArticle._id, true)}>
              <FiThumbsUp size={16} /> Yes ({selectedArticle.helpfulCount || 0})
            </button>
            <button className="kb-vote-btn" onClick={() => handleVote(selectedArticle._id, false)}>
              <FiThumbsDown size={16} /> No ({selectedArticle.notHelpfulCount || 0})
            </button>
            {isAdmin && (
              <>
                <button className="kb-edit-btn" onClick={() => startEdit(selectedArticle)}><FiEdit2 size={14} /> Edit</button>
                <button className="kb-delete-btn" onClick={() => handleDelete(selectedArticle._id)}><FiTrash2 size={14} /> Delete</button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="kb-page">
      <div className="kb-header">
        <h1><FiBook size={24} /> Knowledge Base</h1>
        {isAdmin && <button className="kb-create-btn" onClick={() => { setShowForm(!showForm); setEditId(null); setForm({ title: '', content: '', category: '', tags: '' }); }}>
          {showForm ? <><FiX size={16} /> Cancel</> : <><FiPlus size={16} /> New Article</>}
        </button>}
      </div>

      {showForm && (
        <form className="kb-form" onSubmit={handleSubmit}>
          <input placeholder="Article Title" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required />
          <div className="kb-form-row">
            <input placeholder="Category" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} required />
            <input placeholder="Tags (comma separated)" value={form.tags} onChange={e => setForm({ ...form, tags: e.target.value })} />
          </div>
          <textarea placeholder="Article content..." value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} rows={8} required />
          <button type="submit" className="kb-submit-btn">{editId ? 'Update' : 'Publish'} Article</button>
        </form>
      )}

      <div className="kb-controls">
        <div className="kb-search">
          <FiSearch size={16} />
          <input placeholder="Search articles..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select value={filterCat} onChange={e => setFilterCat(e.target.value)}>
          <option value="">All Categories</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {loading ? <p className="kb-loading">Loading...</p> : articles.length === 0 ? <p className="kb-empty">No articles found</p> : (
        <div className="kb-grid">
          {articles.map(a => (
            <div key={a._id} className="kb-card" onClick={() => { api.get(`/articles/${a._id}`).then(r => setSelectedArticle(r.data)); }}>
              <span className="kb-cat-badge">{a.category}</span>
              <h3>{a.title}</h3>
              <p>{a.content.substring(0, 120)}...</p>
              <div className="kb-card-footer">
                <span><FiEye size={12} /> {a.viewCount}</span>
                <span><FiThumbsUp size={12} /> {a.helpfulCount || 0}</span>
                <span>{a.author?.name}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default KnowledgeBase;
