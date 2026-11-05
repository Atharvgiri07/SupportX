import './TypingIndicator.css';

const TypingIndicator = ({ userName }) => {
  if (!userName) return null;
  return (
    <div className="typing-indicator">
      <span className="typing-dots">
        <span className="typing-dot" />
        <span className="typing-dot" />
        <span className="typing-dot" />
      </span>
      <span className="typing-text">{userName} is typing...</span>
    </div>
  );
};

export default TypingIndicator;
