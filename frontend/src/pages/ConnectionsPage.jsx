import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UserCheck,
  Search,
  UserPlus,
  UserX,
  MessageSquare,
  Check,
  X,
  Clock,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { connectionService, userService } from '../services/api';

export const ConnectionsPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('find'); // 'find', 'my_connections', 'requests', 'sent'
  const [allUsers, setAllUsers] = useState([]);
  const [connectionsData, setConnectionsData] = useState({
    myConnections: [],
    incomingRequests: [],
    sentRequests: [],
    counts: { connections: 0, incoming: 0, sent: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const fetchConnections = async () => {
    try {
      const res = await connectionService.getConnections();
      setConnectionsData(res.data);
    } catch (err) {
      console.error('Error fetching connections:', err);
    }
  };

  const fetchUsersDirectory = async () => {
    try {
      const res = await userService.getUsers({ search: searchQuery || undefined });
      setAllUsers(res.data.users || []);
    } catch (err) {
      console.error('Error fetching users:', err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    await Promise.all([fetchConnections(), fetchUsersDirectory()]);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [searchQuery]);

  const handleConnect = async (targetUserId) => {
    try {
      const res = await connectionService.requestConnection(targetUserId);
      setActionMessage(res.data.message || 'Connection request sent.');
      fetchConnections();
    } catch (err) {
      setActionMessage(err.response?.data?.message || 'Failed to send request.');
    }
  };

  const handleAccept = async (connectionId) => {
    try {
      await connectionService.acceptConnection(connectionId);
      setActionMessage('Connection accepted! You can now chat in real-time.');
      fetchConnections();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDecline = async (connectionId) => {
    try {
      await connectionService.declineConnection(connectionId);
      setActionMessage('Connection declined.');
      fetchConnections();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDisconnect = async (connectionId) => {
    try {
      await connectionService.removeConnection(connectionId);
      setActionMessage('Connection removed.');
      fetchConnections();
    } catch (err) {
      console.error(err);
    }
  };

  // Build sets for quick button state detection in Directory
  const connectedUserIds = new Set(connectionsData.myConnections.map((c) => c.user._id));
  const pendingIncomingRequesterIds = new Set(
    connectionsData.incomingRequests.map((r) => r.requester._id)
  );
  const pendingSentRecipientIds = new Set(
    connectionsData.sentRequests.map((r) => r.recipient._id)
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div>
        <h1 className="text-2xl font-bold text-navy-800 tracking-tight">University Network</h1>
        <p className="text-xs text-slate-500 mt-1">
          Connect with GLS students, professors, and alumni to unlock direct messaging and networking
        </p>
      </div>

      {actionMessage && (
        <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-xs font-medium flex items-center justify-between">
          <span>{actionMessage}</span>
          <button onClick={() => setActionMessage('')} className="text-sky-600 font-bold">
            Dismiss
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto">
        {[
          { id: 'find', label: 'Find People' },
          {
            id: 'my_connections',
            label: `My Connections (${connectionsData.counts.connections || 0})`,
          },
          {
            id: 'requests',
            label: `Requests (${connectionsData.counts.incoming || 0})`,
            badge: connectionsData.counts.incoming > 0,
          },
          {
            id: 'sent',
            label: `Sent (${connectionsData.counts.sent || 0})`,
          },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === tab.id
                ? 'bg-navy-800 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span>{tab.label}</span>
            {tab.badge && (
              <span className="w-2 h-2 rounded-full bg-rose-500 inline-block"></span>
            )}
          </button>
        ))}
      </div>

      {/* TAB 1: Find People */}
      {activeTab === 'find' && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Search by name, department, or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs rounded-xl bg-white border border-slate-200 focus:outline-none focus:ring-2 focus:ring-navy-800/20 shadow-xs"
            />
          </div>

          {loading ? (
            <div className="py-20 text-center text-xs text-slate-400">Loading directory...</div>
          ) : allUsers.length === 0 ? (
            <div className="py-20 bg-white rounded-3xl border border-slate-200 text-center text-slate-400 text-xs">
              No matching members found.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {allUsers.map((u) => {
                const isConnected = connectedUserIds.has(u._id);
                const isIncoming = pendingIncomingRequesterIds.has(u._id);
                const isSent = pendingSentRecipientIds.has(u._id);

                return (
                  <div
                    key={u._id}
                    className="bg-white p-5 rounded-2xl border border-slate-100 card-shadow flex flex-col justify-between"
                  >
                    <div className="flex items-start gap-3.5 mb-3">
                      <div className="w-12 h-12 rounded-2xl bg-navy-800 text-white flex items-center justify-center font-bold text-base overflow-hidden flex-shrink-0">
                        {u.avatarUrl ? (
                          <img src={u.avatarUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          u.name?.[0] || 'U'
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-navy-800 truncate">{u.name}</h3>
                        <div className="text-xs text-slate-500 capitalize">
                          {u.role} • {u.department}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">{u.email}</div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                      {isConnected ? (
                        <div className="w-full flex items-center gap-2">
                          <button
                            onClick={() => navigate('/chat', { state: { startChatWith: u._id } })}
                            className="flex-1 py-2 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-xs"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>Message</span>
                          </button>
                          <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-1.5 rounded-xl border border-emerald-100 flex items-center gap-1">
                            <Check className="w-3 h-3" /> Connected
                          </span>
                        </div>
                      ) : isIncoming ? (
                        <button
                          onClick={() => setActiveTab('requests')}
                          className="w-full py-2 rounded-xl bg-sky-50 text-sky-700 text-xs font-bold border border-sky-200"
                        >
                          Respond to Request
                        </button>
                      ) : isSent ? (
                        <button
                          disabled
                          className="w-full py-2 rounded-xl bg-slate-50 text-slate-400 text-xs font-bold border border-slate-200 cursor-not-allowed flex items-center justify-center gap-1.5"
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>Request Pending</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => handleConnect(u._id)}
                          className="w-full py-2 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-xs"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Connect</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: My Connections */}
      {activeTab === 'my_connections' && (
        <div>
          {connectionsData.myConnections.length === 0 ? (
            <div className="py-20 bg-white rounded-3xl border border-slate-200 text-center text-slate-400 text-xs">
              <Users className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p className="font-bold text-navy-800 text-sm">No connections yet</p>
              <p className="mt-1">Head to "Find People" to build your academic circle.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {connectionsData.myConnections.map((c) => (
                <div
                  key={c.connectionId}
                  className="bg-white p-5 rounded-2xl border border-slate-100 card-shadow flex flex-col justify-between"
                >
                  <div className="flex items-start gap-3.5 mb-4">
                    <div className="w-12 h-12 rounded-2xl bg-navy-800 text-white flex items-center justify-center font-bold text-base overflow-hidden flex-shrink-0">
                      {c.user.avatarUrl ? (
                        <img src={c.user.avatarUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        c.user.name?.[0] || 'U'
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-navy-800 truncate">{c.user.name}</h3>
                      <div className="text-xs text-slate-500 capitalize">
                        {c.user.role} • {c.user.department}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-1 font-medium">
                        Connected since {new Date(c.connectedSince).toLocaleDateString()}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                    <button
                      onClick={() => navigate('/chat', { state: { startChatWith: c.user._id } })}
                      className="flex-1 py-2 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-xs"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Message</span>
                    </button>
                    <button
                      onClick={() => handleDisconnect(c.connectionId)}
                      className="p-2 rounded-xl border border-slate-200 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      title="Disconnect"
                    >
                      <UserX className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Requests (Incoming) */}
      {activeTab === 'requests' && (
        <div>
          {connectionsData.incomingRequests.length === 0 ? (
            <div className="py-20 bg-white rounded-3xl border border-slate-200 text-center text-slate-400 text-xs">
              No pending connection requests.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {connectionsData.incomingRequests.map((req) => (
                <div
                  key={req._id}
                  className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-navy-800 text-white flex items-center justify-center font-bold text-sm">
                      {req.requester?.name?.[0] || 'U'}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-navy-800">{req.requester?.name}</h4>
                      <div className="text-[11px] text-slate-500 capitalize">
                        {req.requester?.role} • {req.requester?.department}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleAccept(req._id)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 shadow-xs"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Accept</span>
                    </button>
                    <button
                      onClick={() => handleDecline(req._id)}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Sent (Outgoing) */}
      {activeTab === 'sent' && (
        <div className="divide-y divide-slate-100 bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-xs">
          {connectionsData.sentRequests.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">No outgoing requests sent.</div>
          ) : (
            connectionsData.sentRequests.map((req) => (
              <div key={req._id} className="p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-xs">
                    {req.recipient?.name?.[0] || 'U'}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-800">{req.recipient?.name}</div>
                    <div className="text-[11px] text-slate-400 capitalize">
                      {req.recipient?.role} • {req.recipient?.department}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-amber-600 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-100">
                  Pending Recipient Action
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default ConnectionsPage;
