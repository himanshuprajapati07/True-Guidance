import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Search,
  Send,
  MessageSquare,
  Smile,
  CheckCheck,
  Circle,
  User,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { chatService, userService } from '../services/api';

export const ChatPage = () => {
  const { user } = useAuth();
  const { socket, connected, isUserOnline } = useSocket();
  const location = useLocation();

  const [conversations, setConversations] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [loadingConv, setLoadingConv] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sendError, setSendError] = useState('');
  const [sending, setSending] = useState(false);
  const selectedId = selectedUser?._id;
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;

  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  // Auto scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  // Load conversations and resolve initial target user
  const fetchConversations = async () => {
    try {
      const res = await chatService.getConversations();
      const list = res.data.conversations || [];
      setConversations(list);

      const queryParams = new URLSearchParams(location.search);
      const targetUserId = queryParams.get('userId') || location.state?.startChatWith;

      if (targetUserId) {
        const found = list.find((c) => c.user._id === targetUserId);
        if (found) {
          setSelectedUser(found.user);
        } else if (location.state?.targetUser) {
          setSelectedUser(location.state.targetUser);
          setConversations((prev) => [
            {
              user: location.state.targetUser,
              lastMessage: '',
              lastMessageTimestamp: null,
              unreadCount: 0,
            },
            ...prev,
          ]);
        } else {
          // Fetch target user from API directly (handles fresh admin-to-user chat)
          try {
            const userRes = await userService.getUserById(targetUserId);
            if (userRes.data?.user) {
              const u = userRes.data.user;
              setSelectedUser(u);
              setConversations((prev) => [
                {
                  user: u,
                  lastMessage: '',
                  lastMessageTimestamp: null,
                  unreadCount: 0,
                },
                ...prev.filter((c) => c.user._id !== u._id),
              ]);
            }
          } catch (fetchUserErr) {
            console.error('Error fetching target user details:', fetchUserErr);
          }
        }
      }
    } catch (err) {
      console.error('Error loading conversations:', err);
    } finally {
      setLoadingConv(false);
    }
  };

  useEffect(() => {
    fetchConversations();
  }, [location.search, location.state]);

  // Reload on conversation change; resync after reconnect. Poll only as a fallback.
  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    setMessages([]);
    setIsTyping(false);
    setSendError('');
    const fetchMessages = async (initial = false) => {
      if (initial) setLoadingMessages(true);
      try {
        const res = await chatService.getMessages(selectedId);
        if (cancelled) return;
        // Merge messages received while the history request was in flight.
        setMessages(prev => {
          const merged = new Map([...prev, ...(res.data.messages || [])].map(m => [m._id, m]));
          return [...merged.values()].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        });
        setConversations(prev => prev.map(c => c.user._id === selectedId ? { ...c, unreadCount: 0 } : c));
      } catch (err) {
        if (!cancelled && initial) setSendError(err.response?.data?.message || 'Could not load messages.');
      } finally {
        if (!cancelled) setLoadingMessages(false);
      }
    };
    fetchMessages(true);
    const timer = !connected ? setInterval(() => fetchMessages(), 4000) : null;
    return () => { cancelled = true; if (timer) clearInterval(timer); };
  }, [selectedId, connected]);

  // Maintain conversation previews even after a temporary network outage.
  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      try {
        const res = await chatService.getConversations();
        if (!cancelled) setConversations(res.data.conversations || []);
      } catch { /* preserve visible history during outages */ }
    };
    if (connected) refresh();
    const timer = !connected ? setInterval(refresh, 5000) : null;
    return () => { cancelled = true; if (timer) clearInterval(timer); };
  }, [connected]);

  // Real-time socket message and typing listeners
  useEffect(() => {
    if (!socket) return;

    const handleReceiveMessage = (msg) => {
      const currentId = (user?._id || user?.id || '').toString();
      const isCurrentThread =
        selectedUser &&
        (msg.sender?._id === selectedUser._id ||
          msg.recipient?._id === selectedUser._id ||
          msg.sender === selectedUser._id ||
          msg.recipient === selectedUser._id);

      if (isCurrentThread) {
        setMessages((prev) => {
          if (prev.some((m) => m._id === msg._id)) return prev;
          return [...prev, msg];
        });
      }

      // Update conversation list preview
      setConversations((prev) => {
        const otherUser =
          (msg.sender?._id || msg.sender).toString() === currentId
            ? msg.recipient
            : msg.sender;
        const otherUserId = (otherUser?._id || otherUser)?.toString();

        const existingIdx = prev.findIndex((c) => c.user._id?.toString() === otherUserId);

        if (existingIdx !== -1) {
          const updated = [...prev];
          const conv = { ...updated[existingIdx] };
          conv.lastMessage = msg.text;
          conv.lastMessageTimestamp = msg.createdAt;
          if (!isCurrentThread && (msg.sender?._id || msg.sender).toString() !== currentId) {
            conv.unreadCount = (conv.unreadCount || 0) + 1;
          }
          updated.splice(existingIdx, 1);
          return [conv, ...updated];
        } else if (otherUser && typeof otherUser === 'object' && otherUser.name) {
          // If brand-new contact, prepend to list
          const newConv = {
            user: otherUser,
            lastMessage: msg.text,
            lastMessageTimestamp: msg.createdAt,
            unreadCount: isCurrentThread || (msg.sender?._id || msg.sender).toString() === currentId ? 0 : 1,
          };
          return [newConv, ...prev];
        }
        return prev;
      });
    };

    const handleUserTyping = ({ senderId }) => {
      if (selectedUser && selectedUser._id === senderId) {
        setIsTyping(true);
      }
    };

    const handleUserStoppedTyping = ({ senderId }) => {
      if (selectedUser && selectedUser._id === senderId) {
        setIsTyping(false);
      }
    };

    socket.on('receive_message', handleReceiveMessage);
    socket.on('user_typing', handleUserTyping);
    socket.on('user_stopped_typing', handleUserStoppedTyping);

    return () => {
      socket.off('receive_message', handleReceiveMessage);
      socket.off('user_typing', handleUserTyping);
      socket.off('user_stopped_typing', handleUserStoppedTyping);
    };
  }, [socket, selectedUser, user]);

  // Handle typing input
  const handleInputChange = (e) => {
    setInputText(e.target.value);
    if (!socket?.connected || !selectedUser) return;

    socket.emit('typing_start', { recipientId: selectedUser._id });

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('typing_stop', { recipientId: selectedUser._id });
    }, 2000);
  };

  // Helper to append message safely and update conversation preview
  const applySentMessage = (msg) => {
    setMessages((prev) => {
      if (prev.some((m) => m._id === msg._id)) return prev;
      return [...prev, msg];
    });

    setConversations((prev) => {
      const existingIdx = prev.findIndex((c) => c.user._id === selectedUser._id);
      if (existingIdx !== -1) {
        const updated = [...prev];
        const conv = { ...updated[existingIdx] };
        conv.lastMessage = msg.text;
        conv.lastMessageTimestamp = msg.createdAt;
        updated.splice(existingIdx, 1);
        return [conv, ...updated];
      }
      return [
        {
          user: selectedUser,
          lastMessage: msg.text,
          lastMessageTimestamp: msg.createdAt,
          unreadCount: 0,
        },
        ...prev,
      ];
    });
  };

  // Use one reliable write path. The server broadcasts the saved message
  // immediately via Socket.IO, and the HTTP response confirms persistence.
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputText.trim() || !selectedUser || sending) return;

    const textToSend = inputText.trim();
    const targetId = selectedUser._id;
    setSending(true);
    setSendError('');
    setInputText('');
    if (socket?.connected) socket.emit('typing_stop', { recipientId: targetId });

    try {
      const res = await chatService.sendMessage(targetId, textToSend);
      if (res.data?.message && selectedIdRef.current === targetId) {
        applySentMessage(res.data.message);
      }
    } catch (err) {
      if (selectedIdRef.current === targetId) {
        setInputText(prev => prev || textToSend);
        setSendError(err.response?.data?.message || 'Message could not be confirmed. Check the conversation before retrying.');
      }
    } finally {
      setSending(false);
    }
  };

  // Filter conversations
  const filteredConversations = conversations.filter((c) =>
    c.user.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="h-full min-h-0 flex bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Left Conversations Sidebar */}
      <div className="w-80 sm:w-96 border-r border-slate-200 flex flex-col bg-slate-50/50">
        {/* Search header */}
        <div className="p-4 border-b border-slate-200 bg-white">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Search conversations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs rounded-xl bg-slate-100 border-none focus:outline-none focus:ring-2 focus:ring-navy-800/20"
            />
          </div>
        </div>

        {/* Conversation list */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {loadingConv ? (
            <div className="p-8 text-center text-xs text-slate-400">Loading contacts...</div>
          ) : filteredConversations.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p>No connections found.</p>
              <p className="mt-1 text-[11px]">
                Accept connection requests or mentorships to unlock chat.
              </p>
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const isOnline = isUserOnline(conv.user._id);
              const isSelected = selectedUser?._id === conv.user._id;

              return (
                <div
                  key={conv.user._id}
                  onClick={() => setSelectedUser(conv.user)}
                  className={`p-4 flex items-center gap-3.5 cursor-pointer transition-colors ${
                    isSelected ? 'bg-sky-50/80 border-l-4 border-sky-600' : 'hover:bg-white'
                  }`}
                >
                  <div className="relative flex-shrink-0">
                    <div className="w-11 h-11 rounded-full bg-navy-800 text-white flex items-center justify-center font-bold text-sm overflow-hidden">
                      {conv.user.avatarUrl ? (
                        <img
                          src={conv.user.avatarUrl}
                          alt={conv.user.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        conv.user.name?.[0]?.toUpperCase()
                      )}
                    </div>
                    {/* Real-time online/offline dot */}
                    <span
                      className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white ${
                        isOnline ? 'bg-emerald-500' : 'bg-slate-300'
                      }`}
                      title={isOnline ? 'Online' : 'Offline'}
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-slate-800 truncate">
                        {conv.user.name}
                      </h4>
                      {conv.lastMessageTimestamp && (
                        <span className="text-[10px] text-slate-400 flex-shrink-0 ml-1">
                          {new Date(conv.lastMessageTimestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between mt-1">
                      <p className="text-xs text-slate-500 truncate">
                        {conv.lastMessage || (
                          <span className="italic text-slate-400">No messages yet</span>
                        )}
                      </p>
                      {conv.unreadCount > 0 && (
                        <span className="ml-2 px-1.5 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-bold">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400 capitalize mt-0.5">
                      {conv.user.role} • {conv.user.department}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right Chat Thread Panel */}
      <div className="flex-1 flex flex-col bg-white">
        {selectedUser ? (
          <>
            {/* Thread Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-white">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="w-10 h-10 rounded-full bg-navy-800 text-white flex items-center justify-center font-bold text-sm overflow-hidden">
                    {selectedUser.avatarUrl ? (
                      <img
                        src={selectedUser.avatarUrl}
                        alt={selectedUser.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      selectedUser.name?.[0]?.toUpperCase()
                    )}
                  </div>
                  <span
                    className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${
                      isUserOnline(selectedUser._id)
                        ? 'bg-emerald-500'
                        : 'bg-slate-300'
                    }`}
                  />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-navy-800">{selectedUser.name}</h3>
                  <div className="text-[11px] text-slate-500 capitalize">
                    {selectedUser.role} • {selectedUser.department} •{' '}
                    <span className={isUserOnline(selectedUser._id) ? 'text-emerald-600 font-semibold' : 'text-slate-400'}>
                      {isUserOnline(selectedUser._id) ? 'Online' : 'Offline'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Messages Thread */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/40">
              {loadingMessages ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  Loading conversation history...
                </div>
              ) : messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-400">
                  <MessageSquare className="w-10 h-10 mb-2 opacity-20" />
                  <p className="font-semibold text-slate-600">Start the conversation</p>
                  <p className="text-[11px]">Send a message to begin collaborating.</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const currentUserId = (user?._id || user?.id || '').toString();
                  const senderId = (msg.sender?._id || msg.sender || '').toString();
                  const isMe = Boolean(currentUserId && senderId && currentUserId === senderId);

                  return (
                    <div
                      key={msg._id || Math.random()}
                      className={`flex items-end gap-2 ${isMe ? 'justify-end' : 'justify-start'}`}
                    >
                      {!isMe && (
                        <div className="w-7 h-7 rounded-full bg-slate-300 text-slate-700 flex items-center justify-center font-bold text-xs overflow-hidden flex-shrink-0">
                          {selectedUser.avatarUrl ? (
                            <img src={selectedUser.avatarUrl} alt="" className="w-full h-full object-cover" />
                          ) : (
                            selectedUser.name?.[0]?.toUpperCase()
                          )}
                        </div>
                      )}

                      <div
                        className={`max-w-md px-4 py-2.5 rounded-2xl text-xs leading-relaxed shadow-xs ${
                          isMe
                            ? 'bg-navy-800 text-white rounded-br-none'
                            : 'bg-white text-slate-800 border border-slate-200 rounded-bl-none'
                        }`}
                      >
                        <p>{msg.text}</p>
                        <div
                          className={`mt-1 text-[9px] flex items-center justify-end gap-1 ${
                            isMe ? 'text-sky-200/80' : 'text-slate-400'
                          }`}
                        >
                          <span>
                            {new Date(msg.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {isMe && <CheckCheck className="w-3 h-3" />}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {/* Typing indicator */}
              {isTyping && (
                <div className="flex items-center gap-2 text-slate-400 text-xs italic">
                  <div className="flex gap-1">
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce"></span>
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce delay-150"></span>
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce delay-300"></span>
                  </div>
                  <span>{selectedUser.name} is typing...</span>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {!connected && <p role="status" className="px-4 py-2 text-xs text-amber-700">Live connection unavailable — refreshing messages automatically.</p>}
            {sendError && <p role="alert" className="px-4 py-2 text-xs text-rose-600">{sendError}</p>}
            {/* Input bar */}
            <form onSubmit={handleSendMessage} className="p-4 bg-white border-t border-slate-200 flex items-center gap-3">
              <input
                type="text"
                placeholder="Type your message..."
                value={inputText}
                onChange={handleInputChange}
                className="flex-1 px-4 py-2.5 rounded-xl bg-slate-100 border-none text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
              />
              <button
                type="submit"
                disabled={!inputText.trim() || sending}
                className="p-2.5 rounded-xl bg-navy-800 text-white hover:bg-navy-900 disabled:opacity-40 transition-colors shadow-sm"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
            <div className="w-16 h-16 rounded-3xl bg-slate-100 flex items-center justify-center text-slate-400 mb-4">
              <MessageSquare className="w-8 h-8 text-navy-800/40" />
            </div>
            <h3 className="text-base font-bold text-navy-800">Select a conversation</h3>
            <p className="mt-1 text-xs text-slate-500 max-w-sm">
              Choose a connected peer, faculty mentor, or alumnus from the sidebar to start collaborating in real time.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatPage;
