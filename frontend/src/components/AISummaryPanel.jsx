import React, { useState } from 'react';
import { FiCpu, FiCopy, FiRefreshCw, FiChevronDown, FiChevronUp } from 'react-icons/fi';
import api from '../utils/api';
import { toast } from 'react-toastify';
import './AISummaryPanel.css';

const AISummaryPanel = ({ ticketId }) => {
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState(null);
  const [isOpen, setIsOpen] = useState(false);

  const generateSummary = async () => {
    setLoading(true);
    setError(null);
    setIsOpen(true);
    try {
      const response = await api.post(`/tickets/${ticketId}/ai-summary`);
      setSummary(response.data.summary || response.data);
    } catch (err) {
      console.error('AI summary error:', err);
      setError('Failed to generate summary.');
      toast.error('Failed to generate AI summary');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (!summary) return;
    const textToCopy = `
Problem: ${summary.problem}
Actions Taken: ${summary.actionsTaken}
Current Status: ${summary.currentStatus}
Important Info: ${summary.importantInfo}
    `.trim();
    
    navigator.clipboard.writeText(textToCopy);
    toast.success('Summary copied to clipboard!');
  };

  return (
    <div className="ai-summary-panel">
      <div className="summary-header" onClick={() => summary && setIsOpen(!isOpen)}>
        <div className="summary-title">
          <FiCpu className="ai-icon" />
          <h4>AI-Generated Summary</h4>
          {summary && !loading && (
            <span className="summary-timestamp">
              Generated: {new Date(summary.generatedAt || Date.now()).toLocaleTimeString()}
            </span>
          )}
        </div>
        <div className="summary-header-actions">
          {!summary && !loading && (
            <button className="btn-generate-sm" onClick={(e) => { e.stopPropagation(); generateSummary(); }}>
              Generate
            </button>
          )}
          {summary && (
            isOpen ? <FiChevronUp className="toggle-icon" /> : <FiChevronDown className="toggle-icon" />
          )}
        </div>
      </div>

      {(isOpen || loading) && (
        <div className="summary-content-area">
          {loading && (
            <div className="summary-loading">
              <FiRefreshCw className="spinner-icon" />
              <span>Generating comprehensive summary...</span>
            </div>
          )}

          {error && (
            <div className="summary-error">
              {error}
              <button className="btn-text" onClick={generateSummary}>Try Again</button>
            </div>
          )}

          {summary && !loading && (
            <div className="summary-data">
              <div className="summary-section">
                <h5>Problem</h5>
                <p>{summary.problem}</p>
              </div>
              <div className="summary-section">
                <h5>Actions Taken</h5>
                <p>{summary.actionsTaken}</p>
              </div>
              <div className="summary-section">
                <h5>Current Status</h5>
                <p>{summary.currentStatus}</p>
              </div>
              {summary.importantInfo && (
                <div className="summary-section warning">
                  <h5>Important Info</h5>
                  <p>{summary.importantInfo}</p>
                </div>
              )}
              
              <div className="summary-actions">
                <button className="btn-outline" onClick={copyToClipboard}>
                  <FiCopy /> Copy Summary
                </button>
                <button className="btn-outline" onClick={generateSummary}>
                  <FiRefreshCw /> Regenerate
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AISummaryPanel;
