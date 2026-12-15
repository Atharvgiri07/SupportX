import { useState, useEffect, useRef } from 'react';
import api from '../utils/api';
import { FiZap, FiChevronDown, FiSearch } from 'react-icons/fi';
import './CannedResponsePicker.css';

const CannedResponsePicker = ({ onSelect }) => {
  const [open, setOpen] = useState(false);
  const [responses, setResponses] = useState([]);
  const [query, setQuery] = useState('');
  const [loaded, setLoaded] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open || loaded) return;
    api
      .get('/canned-responses')
      .then((res) => {
        setResponses(Array.isArray(res.data) ? res.data : []);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, [open, loaded]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const filtered = responses.filter((r) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      r.title?.toLowerCase().includes(q) ||
      r.category?.toLowerCase().includes(q) ||
      r.shortcut?.toLowerCase().includes(q) ||
      r.content?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="cr-picker-wrap" ref={wrapRef}>
      <button
        type="button"
        className="cr-picker-btn"
        onClick={() => setOpen((prev) => !prev)}
        title="Insert a saved quick reply"
      >
        <FiZap size={14} />
        Quick Reply
        <FiChevronDown size={13} className={open ? 'rotated' : ''} />
      </button>

      {open && (
        <div className="cr-picker-menu">
          <div className="cr-picker-search">
            <FiSearch size={13} />
            <input
              type="text"
              placeholder="Search quick replies..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
          </div>
          <div className="cr-picker-list">
            {filtered.length === 0 ? (
              <p className="cr-picker-empty">No quick replies found</p>
            ) : (
              filtered.map((item) => (
                <button
                  type="button"
                  key={item._id}
                  className="cr-picker-item"
                  onClick={() => {
                    onSelect(item.content);
                    setOpen(false);
                    setQuery('');
                  }}
                >
                  <div className="cr-picker-item-top">
                    <strong>{item.title}</strong>
                    <span className="cr-picker-cat">{item.category}</span>
                  </div>
                  <p className="cr-picker-preview">{item.content}</p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CannedResponsePicker;
