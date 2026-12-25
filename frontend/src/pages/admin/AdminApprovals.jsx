import React, { useState, useEffect } from 'react';
import { CheckCircle2, XCircle, Building, Mail, Eye, X } from 'lucide-react';
import { adminService } from '../../services/api';
import Modal from '../../components/Modal';

export const AdminApprovals = () => {
  const [activeTab, setActiveTab] = useState('pending'); // 'pending', 'rejected'
  const [pendingUsers, setPendingUsers] = useState([]);
  const [rejectedUsers, setRejectedUsers] = useState([]);
  const [recentDecisions, setRecentDecisions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [previewImage, setPreviewImage] = useState(null);

  const fetchApprovals = async () => {
    setLoading(true);
    try {
      const [appRes, pendingRes, rejectedRes] = await Promise.all([
        adminService.getApprovals(),
        adminService.getPendingUsers(),
        adminService.getRejectedUsers(),
      ]);
      setPendingUsers(pendingRes.data.pendingUsers || appRes.data.pendingUsers || []);
      setRejectedUsers(rejectedRes.data.rejectedUsers || []);
      setRecentDecisions(appRes.data.recentDecisions || []);
    } catch (err) {
      console.error('Failed to load approvals:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApprovals();
  }, []);

  const handleApprove = async (id) => {
    try {
      const res = await adminService.approveUser(id);
      setFeedback(res.data.message || 'User approved successfully.');
      fetchApprovals();
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Failed to approve user.');
    }
  };

  const handleReject = async (id) => {
    try {
      const res = await adminService.rejectUser(id);
      setFeedback(res.data.message || 'Registration rejected.');
      fetchApprovals();
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Failed to reject user.');
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-black text-slate-800 tracking-tight">Registration Approvals</h1>
        <p className="text-xs text-slate-500 mt-1">
          Verify uploaded College ID cards and authorize platform access for Students, Faculty, and Alumni
        </p>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-sky-50 text-sky-800 text-xs font-semibold flex items-center justify-between">
          <span>{feedback}</span>
          <button onClick={() => setFeedback('')} className="text-sky-600 font-bold">
            Dismiss
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-3 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab('pending')}
          className={`pb-2 text-xs font-bold transition-all border-b-2 ${
            activeTab === 'pending'
              ? 'border-navy-800 text-navy-800'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          Pending Approvals ({pendingUsers.length})
        </button>
        <button
          onClick={() => setActiveTab('rejected')}
          className={`pb-2 text-xs font-bold transition-all border-b-2 ${
            activeTab === 'rejected'
              ? 'border-rose-600 text-rose-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          Rejected Registrations ({rejectedUsers.length})
        </button>
      </div>

      {activeTab === 'pending' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6">
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-800 tracking-tight">
                Pending Queue ({pendingUsers.length})
              </h3>
              <p className="text-xs text-slate-400">Review submitted College ID cards for verification</p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
              Action Required
            </span>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading queue...</div>
          ) : pendingUsers.length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2 opacity-70" />
              <h4 className="text-sm font-bold text-slate-700">All caught up!</h4>
              <p className="text-xs mt-1">No registration requests pending at this time.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingUsers.map((p) => (
                <div
                  key={p._id}
                  className="p-5 rounded-2xl border border-slate-200/80 bg-slate-50/50 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-navy-800 text-white flex items-center justify-center font-bold text-base">
                          {p.name?.[0] || 'U'}
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">{p.name}</h4>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-navy-800 text-white">
                            {p.role}
                          </span>
                        </div>
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {new Date(p.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-600 mb-4 bg-white p-3 rounded-xl border border-slate-100">
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-mono text-[11px]">{p.email}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Building className="w-3.5 h-3.5 text-slate-400" />
                        <span>{p.department}</span>
                      </div>
                    </div>

                    {/* ID Card Image Preview */}
                    <div className="mb-4">
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                        College ID Card
                      </label>
                      {p.collegeIdCardUrl ? (
                        <div
                          onClick={() => setPreviewImage(p.collegeIdCardUrl)}
                          className="group relative cursor-pointer overflow-hidden rounded-xl border border-slate-200 bg-slate-100 h-32 flex items-center justify-center"
                        >
                          <img
                            src={p.collegeIdCardUrl}
                            alt="College ID Card"
                            onError={(e) => {
                              e.target.style.display = 'none';
                              e.target.nextElementSibling.classList.remove('opacity-0', 'group-hover:opacity-100');
                              e.target.nextElementSibling.classList.add('bg-slate-200', 'text-slate-600');
                            }}
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                          />
                          <div className="absolute inset-0 bg-navy-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold gap-1">
                            <Eye className="w-4 h-4" />
                            <span>Click to View ID</span>
                          </div>
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-400 italic bg-white p-2 rounded-lg border border-slate-100">
                          No ID Card photo uploaded
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-200/60">
                    <button
                      onClick={() => handleApprove(p._id)}
                      className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Approve</span>
                    </button>
                    <button
                      onClick={() => handleReject(p._id)}
                      className="flex-1 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors border border-rose-200"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'rejected' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6">
          <h3 className="text-base font-bold text-slate-800 tracking-tight mb-4">
            Rejected Applications Audit Log ({rejectedUsers.length})
          </h3>
          {rejectedUsers.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">No rejected applications found.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {rejectedUsers.map((u) => (
                <div key={u._id} className="py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center font-bold text-xs">
                      {u.name?.[0] || 'U'}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-800">{u.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {u.email} • {u.role.toUpperCase()} ({u.department})
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-100 text-rose-800">
                      Rejected
                    </span>
                    <button
                      onClick={() => handleApprove(u._id)}
                      className="px-3 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold transition-colors"
                    >
                      Re-Approve
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Enlarged Image Modal */}
      {previewImage && (
        <Modal isOpen={!!previewImage} onClose={() => setPreviewImage(null)} title="College ID Card Verification" maxWidth="max-w-2xl">
          <div className="flex flex-col items-center">
            <img src={previewImage} alt="College ID Large" className="max-h-[70vh] object-contain rounded-xl border border-slate-200" />
            <button
              onClick={() => setPreviewImage(null)}
              className="mt-4 px-5 py-2 rounded-xl bg-slate-800 text-white font-bold text-xs hover:bg-slate-900 transition-colors"
            >
              Close Preview
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default AdminApprovals;
