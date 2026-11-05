import React, { useState } from 'react';
import { FiCpu, FiTrendingUp, FiAlertCircle, FiPlusCircle, FiMinusCircle, FiZap, FiChevronDown, FiChevronUp } from 'react-icons/fi';
import './AIInsightCard.css';

const InsightSection = ({ title, icon, items, type }) => {
  const [isOpen, setIsOpen] = useState(true);

  if (!items || items.length === 0) return null;

  return (
    <div className={`insight-section type-${type}`}>
      <div className="insight-section-header" onClick={() => setIsOpen(!isOpen)}>
        <div className="insight-section-title">
          {icon} <h5>{title}</h5>
        </div>
        {isOpen ? <FiChevronUp /> : <FiChevronDown />}
      </div>
      {isOpen && (
        <ul className="insight-list">
          {items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
};

const AIInsightCard = ({ departmentName, insights, loading, error }) => {
  if (loading) {
    return (
      <div className="ai-insight-card loading">
        <FiCpu className="spinner" />
        <p>Analyzing performance data for {departmentName}...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="ai-insight-card error">
        <FiAlertCircle className="error-icon" />
        <p>{error}</p>
      </div>
    );
  }

  if (!insights) return null;

  return (
    <div className="ai-insight-card">
      <div className="insight-card-header">
        <h4><FiCpu className="ai-icon" /> AI Performance Insights: {departmentName}</h4>
        <span className="badge-ai">AI Generated</span>
      </div>
      
      <div className="insight-card-body">
        <InsightSection 
          title="Strengths" 
          icon={<FiPlusCircle />} 
          items={insights.strengths} 
          type="success" 
        />
        <InsightSection 
          title="Weaknesses" 
          icon={<FiMinusCircle />} 
          items={insights.weaknesses} 
          type="danger" 
        />
        <InsightSection 
          title="Trends" 
          icon={<FiTrendingUp />} 
          items={insights.trends} 
          type="primary" 
        />
        <InsightSection 
          title="Risks" 
          icon={<FiAlertCircle />} 
          items={insights.risks} 
          type="warning" 
        />
        <InsightSection 
          title="Recommendations" 
          icon={<FiZap />} 
          items={insights.recommendations} 
          type="purple" 
        />
      </div>
    </div>
  );
};

export default AIInsightCard;
