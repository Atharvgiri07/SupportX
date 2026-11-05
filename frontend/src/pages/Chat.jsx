import { useState, useEffect, useRef, useMemo } from 'react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import Loader from '../components/Loader';
import TypingIndicator from '../components/TypingIndicator';
import { toast } from 'react-toastify';
import {
  FiSend,
  FiHash,
  FiMessageSquare,
  FiPlus,
  FiSearch,
  FiShield,
  FiUserCheck,
  FiTrash2,
  FiCopy,
  FiGlobe,
  FiFolder,
  FiX,
} from 'react-icons/fi';
import './Chat.css';

const formatTime = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  if (isToday) return 'Today at ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return (
    d.toLocaleDateString([], { month: 'short', day: 'numeric' }) +
    ' at ' +
    d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );
};

const EMOJI_PRESETS = ['👍', '🙌', '🔥', '✅', '❤️', '🎉', '🚀', '👀', '💯'];

/**
 * Formats message text to turn URLs and ticket references into clickable links
 */
const formatMessageBody = (text) => {
  if (!text) return '';
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);

  return parts.map((part, index) => {
    if (part.match(urlRegex)) {
      return (
        <a
          key={index}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="chat-link"
        >
          {part}
        </a>
      );
    }
    return part;
  });
};

const Chat = () => {
  const { user } = useAuth();
  const { socket, isConnected, onlineUsers } = useSocket();
  const [rooms, setRooms] = useState([]);
  const [activeRoom, setActiveRoom] = useState('global-lounge');
  const [newRoomName, setNewRoomName] = useState('');
  const [showAddRoom, setShowAddRoom] = useState(false);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [typingUser, setTypingUser] = useState(null);
  const [copiedMsgId, setCopiedMsgId] = useState(null);

  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const inputRef = useRef(null);

  // Fetch all rooms (standardized with global-lounge & department channels)
  const fetchRooms = async () => {
    try {
      const { data } = await api.get('/chat/rooms');
      const roomList = Array.isArray(data) ? data : [];
      setRooms(roomList);
    } catch (err) {
      console.error('Failed to fetch rooms:', err);
    }
  };

  // Fetch messages for the active room
  const fetchMessages = async (room) => {
    setLoading(true);
    try {
      const { data } = await api.get(`/chat/${room}`);
      setMessages(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch messages:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRooms();
  }, []);

  // Socket.IO Room Integration
  useEffect(() => {
    if (socket && isConnected) {
      socket.emit('join_room', activeRoom);

      const handleNewMessage = (msg) => {
        const msgRoom = msg.chatRoom || msg.room;
        const normalizedMsgRoom = msgRoom === 'global' ? 'global-lounge' : msgRoom;
        const normalizedActiveRoom = activeRoom === 'global' ? 'global-lounge' : activeRoom;

        if (normalizedMsgRoom === normalizedActiveRoom) {
          setMessages((prev) => {
            if (prev.some((m) => m._id === msg._id)) return prev;
            return [...prev, msg];
          });
        }
      };

      const handleMessageDeleted = ({ messageId, room }) => {
        const normalizedRoom = room === 'global' ? 'global-lounge' : room;
        const normalizedActiveRoom = activeRoom === 'global' ? 'global-lounge' : activeRoom;
        if (normalizedRoom === normalizedActiveRoom) {
          setMessages((prev) => prev.filter((m) => m._id !== messageId));
        }
      };

      const handleUserTyping = ({ room, userName }) => {
        const normalizedRoom = room === 'global' ? 'global-lounge' : room;
        const normalizedActiveRoom = activeRoom === 'global' ? 'global-lounge' : activeRoom;
        if (normalizedRoom === normalizedActiveRoom && userName !== user?.name) {
          setTypingUser(userName);
        }
      };

      const handleUserStopTyping = ({ room, userName }) => {
        const normalizedRoom = room === 'global' ? 'global-lounge' : room;
        const normalizedActiveRoom = activeRoom === 'global' ? 'global-lounge' : activeRoom;
        if (normalizedRoom === normalizedActiveRoom && userName !== user?.name) {
          setTypingUser(null);
        }
      };

      socket.on('new_message', handleNewMessage);
      socket.on('message_deleted', handleMessageDeleted);
      socket.on('user_typing', handleUserTyping);
      socket.on('user_stop_typing', handleUserStopTyping);

      return () => {
        socket.off('new_message', handleNewMessage);
        socket.off('message_deleted', handleMessageDeleted);
        socket.off('user_typing', handleUserTyping);
        socket.off('user_stop_typing', handleUserStopTyping);
        socket.emit('leave_room', activeRoom);
      };
    }
  }, [socket, isConnected, activeRoom, user?.name]);

  useEffect(() => {
    fetchMessages(activeRoom);
    setTypingUser(null);
  }, [activeRoom]);

  // Auto-scroll to bottom on new message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typingUser]);

  const handleTextChange = (e) => {
    setText(e.target.value);

    if (socket && isConnected) {
      socket.emit('typing', { room: activeRoom, userName: user?.name });

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('stop_typing', { room: activeRoom });
      }, 2000);
    }
  };

  const handleSend = async (e) => {
    e?.preventDefault();
    if (!text.trim() || sending) return;

    const sentText = text.trim();
    setText('');
    setSending(true);

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    if (socket && isConnected) {
      socket.emit('stop_typing', { room: activeRoom });
    }

    try {
      if (socket && isConnected) {
        socket.emit('send_message', { room: activeRoom, text: sentText });
      } else {
        const { data: fallbackMsg } = await api.post(`/chat/${activeRoom}`, { text: sentText });
        setMessages((prev) => {
          if (prev.some((m) => m._id === fallbackMsg._id)) return prev;
          return [...prev, fallbackMsg];
        });
      }
      fetchRooms();
    } catch (err) {
      console.error('Failed to send message:', err);
      toast.error('Failed to send message');
      setText(sentText);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const handleEmojiClick = (emoji) => {
    setText((prev) => (prev ? `${prev} ${emoji}` : emoji));
    inputRef.current?.focus();
  };

  const handleCreateRoom = (e) => {
    e.preventDefault();
    const formatted = newRoomName.trim().toLowerCase().replace(/\s+/g, '-');
    if (!formatted) return;
    setActiveRoom(formatted);
    setNewRoomName('');
    setShowAddRoom(false);

    if (!rooms.find((r) => r.room === formatted)) {
      setRooms((prev) => [
        ...prev,
        { room: formatted, name: formatted, topic: `Channel #${formatted}`, messageCount: 0 },
      ]);
    }
  };

  const handleDeleteMessage = async (msgId) => {
    if (!window.confirm('Delete this message?')) return;
    try {
      await api.delete(`/chat/message/${msgId}`);
      setMessages((prev) => prev.filter((m) => m._id !== msgId));
      toast.success('Message deleted');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not delete message');
    }
  };

  const handleCopyMessage = (msgId, content) => {
    navigator.clipboard.writeText(content);
    setCopiedMsgId(msgId);
    toast.info('Message copied to clipboard');
    setTimeout(() => setCopiedMsgId(null), 2000);
  };

  const switchRoom = (room) => {
    if (room === activeRoom) return;
    setActiveRoom(room);
    setMessages([]);
    setSearchQuery('');
  };

  // Group rooms into: System/Primary, Department Channels, and Custom Channels
  const { primaryRooms, departmentRooms, customRooms } = useMemo(() => {
    const primary = [];
    const dept = [];
    const custom = [];

    rooms.forEach((r) => {
      if (r.isDefault || r.room === 'global-lounge' || r.room === 'global') {
        if (!primary.some((p) => p.room === 'global-lounge')) {
          primary.push({ ...r, room: 'global-lounge', name: 'global-lounge' });
        }
      } else if (r.isDepartment) {
        dept.push(r);
      } else {
        custom.push(r);
      }
    });

    if (primary.length === 0) {
      primary.push({
        room: 'global-lounge',
        name: 'global-lounge',
        topic: 'Company-wide general discussions',
        messageCount: 0,
      });
    }

    return { primaryRooms: primary, departmentRooms: dept, customRooms: custom };
  }, [rooms]);

  const filteredMessages = searchQuery.trim()
    ? messages.filter(
        (m) =>
          m.text?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          m.sender?.name?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : messages;

  const currentRoomObj = rooms.find((r) => r.room === activeRoom) || {
    name: activeRoom,
    topic: activeRoom === 'global-lounge' ? 'Company-wide general discussions & announcements' : `Discussion channel for #${activeRoom}`,
  };

  return (
    <div className="chat-page-root">
      {/* ── Left Sidebar Channels ── */}
      <div className="chat-sidebar-pane">
        <div className="chat-sidebar-header">
          <div className="sidebar-brand-row">
            <div className="chat-hub-icon">
              <FiMessageSquare size={16} color="#ffffff" />
            </div>
            <div>
              <h3 className="sidebar-title">SupportX Chat</h3>
              <span className="sidebar-sub-presence">
                <span className={`connection-status ${isConnected ? 'online' : 'offline'}`} />
                {isConnected ? `${onlineUsers.length} Online` : 'Disconnected'}
              </span>
            </div>
          </div>
          <button
            onClick={() => setShowAddRoom(!showAddRoom)}
            className={`create-channel-btn ${showAddRoom ? 'active' : ''}`}
            title="Create New Channel"
          >
            {showAddRoom ? <FiX size={15} /> : <FiPlus size={15} />}
          </button>
        </div>

        {showAddRoom && (
          <form onSubmit={handleCreateRoom} className="create-room-form">
            <div className="input-with-icon-wrapper">
              <FiHash size={14} className="input-left-icon" />
              <input
                type="text"
                placeholder="new-channel-name"
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                className="create-room-input"
                autoFocus
              />
            </div>
            <button type="submit" className="create-room-submit-btn" disabled={!newRoomName.trim()}>
              Create
            </button>
          </form>
        )}

        <div className="channels-list">
          {/* Main Lounge */}
          <div className="channel-group-label">
            <FiGlobe size={12} />
            <span>COMMUNITY</span>
          </div>
          {primaryRooms.map((r) => (
            <div
              key={r.room}
              className={`channel-item-row global-lounge-row ${activeRoom === r.room ? 'active' : ''}`}
              onClick={() => switchRoom(r.room)}
            >
              <div className="channel-icon-pill">#</div>
              <span className="channel-name">{r.name}</span>
              <span className="global-pulse-dot" title="Active Global Hub" />
            </div>
          ))}

          {/* Department Channels */}
          {departmentRooms.length > 0 && (
            <>
              <div className="channel-group-label" style={{ marginTop: 14 }}>
                <FiFolder size={12} />
                <span>DEPARTMENTS</span>
              </div>
              {departmentRooms.map((r) => (
                <div
                  key={r.room}
                  className={`channel-item-row ${activeRoom === r.room ? 'active' : ''}`}
                  onClick={() => switchRoom(r.room)}
                >
                  <span className="hash-icon">#</span>
                  <span className="channel-name">{r.name}</span>
                  {r.messageCount > 0 && <span className="msg-count-badge">{r.messageCount}</span>}
                </div>
              ))}
            </>
          )}

          {/* Custom Channels */}
          {customRooms.length > 0 && (
            <>
              <div className="channel-group-label" style={{ marginTop: 14 }}>
                <FiHash size={12} />
                <span>CHANNELS</span>
              </div>
              {customRooms.map((r) => (
                <div
                  key={r.room}
                  className={`channel-item-row ${activeRoom === r.room ? 'active' : ''}`}
                  onClick={() => switchRoom(r.room)}
                >
                  <span className="hash-icon">#</span>
                  <span className="channel-name">{r.name}</span>
                  {r.messageCount > 0 && <span className="msg-count-badge">{r.messageCount}</span>}
                </div>
              ))}
            </>
          )}
        </div>
      </div>

      {/* ── Main Chat Area ── */}
      <div className="chat-main-pane">
        {/* Top Header Bar */}
        <div className="chat-header-bar">
          <div className="header-channel-info">
            <div className="header-channel-title">
              <span className="header-hash-icon">#</span>
              <h2>{activeRoom === 'global' ? 'global-lounge' : activeRoom}</h2>
              {activeRoom === 'global-lounge' && (
                <span className="header-lounge-pill">
                  <FiGlobe size={12} /> Company Lounge
                </span>
              )}
              <span className="header-live-badge">
                <span className="pulse-dot" /> Live
              </span>
            </div>
            <p className="header-channel-desc">{currentRoomObj.topic || 'Team real-time chat & ticket discussions'}</p>
          </div>

          <div className="header-right-controls">
            <div className="header-search-wrapper">
              <FiSearch size={14} className="header-search-icon" />
              <input
                type="text"
                placeholder="Search messages..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="header-search-input"
              />
              {searchQuery && (
                <button className="clear-search-btn" onClick={() => setSearchQuery('')}>
                  <FiX size={12} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Messages Body */}
        <div className="chat-messages-container">
          {loading ? (
            <div className="chat-loader-center">
              <Loader />
            </div>
          ) : (
            <>
              {/* Channel Welcome Banner */}
              {activeRoom === 'global-lounge' && (
                <div className="channel-welcome-card">
                  <div className="welcome-icon-box">
                    <FiGlobe size={24} color="#8b5cf6" />
                  </div>
                  <div className="welcome-content">
                    <h3>Welcome to #global-Chats 👋</h3>
                    <p>
                      This is the company-wide central communication hub. Share cross-department updates, ask questions, and collaborate with all team members in real time.
                    </p>
                  </div>
                </div>
              )}

              {filteredMessages.length === 0 && (
                <div className="chat-empty-state">
                  <FiMessageSquare size={36} color="var(--color-text-muted)" />
                  <h4>No messages yet in #{activeRoom}</h4>
                  <p>Be the first to post a message or start a discussion!</p>
                </div>
              )}

              {filteredMessages.map((msg) => {
                const isMe = msg.sender?._id === user?._id;
                const role = msg.sender?.role || 'employee';
                const canDelete = isMe || user?.role === 'admin';

                return (
                  <div
                    key={msg._id}
                    className={`chat-message-row ${isMe ? 'is-outgoing' : 'is-incoming'}`}
                  >
                    <div className="chat-avatar-circle">
                      {msg.sender?.avatar ? (
                        <img src={msg.sender.avatar} alt={msg.sender.name} className="avatar-img" />
                      ) : (
                        <span>{msg.sender?.name?.charAt(0).toUpperCase() || '?'}</span>
                      )}
                    </div>

                    <div className="chat-message-bubble">
                      <div className="bubble-meta-row">
                        <div className="sender-name-group">
                          <span className="sender-name">{isMe ? 'You' : msg.sender?.name || 'Unknown'}</span>
                          <span className={`role-badge ${role}`}>
                            {role === 'admin' ? <FiShield size={10} /> : <FiUserCheck size={10} />}
                            {role}
                          </span>
                        </div>
                        <span className="bubble-timestamp">{formatTime(msg.createdAt)}</span>
                      </div>

                      <div className="bubble-content-text">{formatMessageBody(msg.text)}</div>

                      {/* Hover Action Bar */}
                      <div className="message-action-bar">
                        <button
                          className="msg-action-btn"
                          onClick={() => handleCopyMessage(msg._id, msg.text)}
                          title="Copy text"
                        >
                          <FiCopy size={12} />
                          {copiedMsgId === msg._id ? <span className="action-hint">Copied!</span> : null}
                        </button>
                        {canDelete && (
                          <button
                            className="msg-action-btn delete-btn"
                            onClick={() => handleDeleteMessage(msg._id)}
                            title="Delete message"
                          >
                            <FiTrash2 size={12} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              <TypingIndicator userName={typingUser} />

              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Input Dock */}
        <div className="chat-input-dock">
          {/* Quick Reaction Emoji Strip */}
          <div className="quick-emoji-bar">
            {EMOJI_PRESETS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                className="emoji-chip"
                onClick={() => handleEmojiClick(emoji)}
                title={`Add ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>

          <form className="chat-input-form" onSubmit={handleSend}>
            <input
              ref={inputRef}
              type="text"
              value={text}
              onChange={handleTextChange}
              placeholder={`Message #${activeRoom === 'global' ? 'global-lounge' : activeRoom}... (Enter to send)`}
              disabled={sending}
              className="chat-text-input"
              autoFocus
            />

            <button
              type="submit"
              className="chat-send-btn"
              disabled={!text.trim() || sending}
              title="Send message (Enter)"
            >
              <FiSend size={15} />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Chat;
