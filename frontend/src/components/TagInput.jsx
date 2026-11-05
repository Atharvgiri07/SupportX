import { useState, useRef } from 'react';
import { FiX, FiTag } from 'react-icons/fi';
import './TagInput.css';

const TagInput = ({ tags = [], onChange, suggestions = [], placeholder = 'Add tags...' }) => {
  const [input, setInput] = useState('');
  const [showSugg, setShowSugg] = useState(false);
  const inputRef = useRef(null);

  const filtered = suggestions.filter(s => s.toLowerCase().includes(input.toLowerCase()) && !tags.includes(s.toLowerCase()));

  const addTag = (tag) => {
    const clean = tag.trim().toLowerCase();
    if (clean && !tags.includes(clean)) onChange([...tags, clean]);
    setInput(''); setShowSugg(false); inputRef.current?.focus();
  };

  const removeTag = (i) => onChange(tags.filter((_, idx) => idx !== i));

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); if (input.trim()) addTag(input); }
    else if (e.key === 'Backspace' && !input && tags.length) removeTag(tags.length - 1);
  };

  return (
    <div className="tag-input-wrapper">
      <FiTag className="tag-input-icon" size={14} />
      <div className="tag-input-container">
        {tags.map((tag, i) => (
          <span key={tag} className="tag-pill">{tag}<button onClick={() => removeTag(i)}><FiX size={12} /></button></span>
        ))}
        <input ref={inputRef} value={input} onChange={e => { setInput(e.target.value); setShowSugg(true); }}
          onKeyDown={handleKeyDown} onFocus={() => setShowSugg(true)} onBlur={() => setTimeout(() => setShowSugg(false), 150)}
          placeholder={tags.length === 0 ? placeholder : ''} className="tag-text-input" />
      </div>
      {showSugg && input && filtered.length > 0 && (
        <div className="tag-suggestions">
          {filtered.slice(0, 6).map(s => <button key={s} className="tag-suggestion-item" onMouseDown={() => addTag(s)}>{s}</button>)}
        </div>
      )}
    </div>
  );
};

export default TagInput;
