import React, { useState } from 'react';
import { FiCpu, FiCheck, FiCheckCircle } from 'react-icons/fi';
import api from '../utils/api';
import { toast } from 'react-toastify';
import './AISuggestionPanel.css';

const AISuggestionPanel = ({ title, description, onAccept }) => {
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState(null);
  const [error, setError] = useState(null);
  const [acceptedFields, setAcceptedFields] = useState({
    department: false,
    category: false,
    priority: false
  });

  const getSuggestions = async () => {
    if (!title?.trim() && !description?.trim()) {
      toast.warning('Please enter a title or description first');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await api.post('/tickets/ai-categorize', { title, description });
      setSuggestions(response.data.suggestions || response.data);
      setAcceptedFields({ department: false, category: false, priority: false });
    } catch (err) {
      console.error('AI categorization error:', err);
      setError('Failed to generate suggestions. Please try again.');
      toast.error('AI suggestion failed');
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = (field, value) => {
    onAccept(field, value);
    setAcceptedFields(prev => ({ ...prev, [field]: true }));
  };

  const handleAcceptAll = () => {
    if (!suggestions) return;
    if (suggestions.department) handleAccept('department', typeof suggestions.department === 'object' ? suggestions.department.value : suggestions.department);
    if (suggestions.category) handleAccept('category', typeof suggestions.category === 'object' ? suggestions.category.value : suggestions.category);
    if (suggestions.priority) handleAccept('priority', typeof suggestions.priority === 'object' ? suggestions.priority.value : suggestions.priority);
  };

  return (
    <div className="ai-suggestion-panel">
      <div className="ai-panel-header">
        <h4><FiCpu className="ai-icon" /> AI-Generated Suggestions</h4>
        {!suggestions && !loading && (
          <button type="button" className="btn-ai" onClick={getSuggestions}>
            Get AI Suggestions
          </button>
        )}
      </div>

      {loading && (
        <div className="ai-loading">
          <FiCpu className="ai-spinner" />
          <p>Analyzing ticket details...</p>
        </div>
      )}

      {error && (
        <div className="ai-error">
          <p>{error}</p>
          <button type="button" className="btn-retry" onClick={getSuggestions}>Retry</button>
        </div>
      )}

      {suggestions && !loading && (
        <div className="ai-results">
          <div className="ai-suggestions-list">
            {['department', 'category', 'priority'].map(field => {
              if (!suggestions[field]) return null;
              const value = typeof suggestions[field] === 'object' ? suggestions[field].value : suggestions[field];
              const confidence = typeof suggestions[field] === 'object' ? suggestions[field].confidence : null;
              
              return (
                <div className="ai-suggestion-item" key={field}>
                  <div className="ai-suggestion-info">
                    <span className="ai-field-name">{field}:</span>
                    <span className="ai-field-value">{value}</span>
                    {confidence && <span className="ai-confidence">{confidence}% confidence</span>}
                  </div>
                  <button 
                    type="button" 
                    className={`btn-accept ${acceptedFields[field] ? 'accepted' : ''}`}
                    onClick={() => handleAccept(field, value)}
                    disabled={acceptedFields[field]}
                  >
                    {acceptedFields[field] ? <><FiCheckCircle /> Accepted</> : <><FiCheck /> Accept</>}
                  </button>
                </div>
              );
            })}
          </div>
          <div className="ai-actions">
            <button type="button" className="btn-accept-all" onClick={handleAcceptAll}>
              Accept All
            </button>
            <button type="button" className="btn-regenerate" onClick={getSuggestions}>
              Regenerate
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AISuggestionPanel;
