import { useState, useRef, useEffect } from 'react';
import api from '../utils/api';
import { FiMessageCircle, FiX, FiSend, FiCpu, FiLoader, FiMinimize2 } from 'react-icons/fi';
import './AIChatbot.css';

const AIChatbot = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'assistant', content: 'Hi! I\'m the SupportX AI Assistant. How can I help you today?' }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  const sendMessage = async () => {
    if (!input.trim() || loading) return;
    const userMsg = { role: 'user', content: input.trim() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await api.post('/ai/chat', {
        message: userMsg.content,
        conversationHistory: messages.slice(-6),
      });
      setMessages(prev => [...prev, { role: 'assistant', content: res.data.reply }]);
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, I encountered an error. Please try again.' }]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  return (
    <>
      {!isOpen && (
        <button className="chatbot-fab" onClick={() => setIsOpen(true)} title="AI Assistant">
          <FiCpu size={22} />
          <span className="chatbot-fab-pulse" />
        </button>
      )}
      {isOpen && (
        <div className="chatbot-window">
          <div className="chatbot-header">
            <div className="chatbot-header-info">
              <FiCpu size={18} />
              <span>SupportX AI Assistant</span>
            </div>
            <div className="chatbot-header-actions">
              <button onClick={() => setMessages([{ role: 'assistant', content: 'Chat cleared. How can I help?' }])} title="Clear chat">
                <FiMinimize2 size={14} />
              </button>
              <button onClick={() => setIsOpen(false)} title="Close"><FiX size={16} /></button>
            </div>
          </div>
          <div className="chatbot-messages">
            {messages.map((msg, i) => (
              <div key={i} className={`chatbot-msg ${msg.role}`}>
                {msg.role === 'assistant' && <FiCpu className="chatbot-avatar" size={14} />}
                <div className="chatbot-msg-content">{msg.content}</div>
              </div>
            ))}
            {loading && (
              <div className="chatbot-msg assistant">
                <FiCpu className="chatbot-avatar" size={14} />
                <div className="chatbot-msg-content typing">
                  <span className="dot" /><span className="dot" /><span className="dot" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
          <div className="chatbot-input">
            <textarea ref={inputRef} value={input} onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown} placeholder="Ask me anything..." rows={1} disabled={loading} />
            <button onClick={sendMessage} disabled={!input.trim() || loading} className="chatbot-send">
              {loading ? <FiLoader className="spin" size={16} /> : <FiSend size={16} />}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default AIChatbot;
