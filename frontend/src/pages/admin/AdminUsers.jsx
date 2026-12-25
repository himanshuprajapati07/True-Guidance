import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  UserCheck,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Clock,
  Filter,
  MessageSquare,
  GraduationCap,
} from 'lucide-react';
import { adminService } from '../../services/api';
import Modal from '../../components/Modal';

export const AdminUsers = () => {
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('all');
  const [missingGraduationOnly, setMissingGraduationOnly] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [sweepModalOpen, setSweepModalOpen] = useState(false);
  const [sweepPreview, setSweepPreview] = useState(null);
  const [sweepLoading, setSweepLoading] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await adminService.getUsers({
        search: search || undefined,
        role: role !== 'all' ? role : undefined,
        status: status !== 'all' ? status : undefined,
        missingGraduation: missingGraduationOnly ? 'true' : undefined,
      });
      setUsers(res.data.users || []);
    } catch (err) {
      console.error('Failed to load users:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [role, status, missingGraduationOnly]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchUsers();
  };

  const handleStatusChange = async (userId, newStatus) => {
    try {
      await adminService.updateUserStatus(userId, newStatus);
      setFeedback(`User status updated to ${newStatus}`);
      fetchUsers();
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Failed to update user status.');
    }
  };

  const handleRoleChange = async (userId, newRole) => {
    try {
      await adminService.updateUserRole(userId, newRole);
      setFeedback(`User role updated to ${newRole}`);
      fetchUsers();
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Failed to update user role.');
    }
  };

  const handleOpenGraduationCheck = async () => {
    setSweepLoading(true);
    setSweepPreview(null);
    setSweepModalOpen(true);
    try {
      const res = await adminService.runGraduationSweep(true);
      setSweepPreview(res.data);
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Failed to preview graduation sweep.');
      setSweepModalOpen(false);
    } finally {
      setSweepLoading(false);
    }
  };

  const handleConfirmGraduationSweep = async () => {
    setSweepLoading(true);
    try {
      const res = await adminService.runGraduationSweep(false);
      setFeedback(`Graduation check complete: ${res.data.converted} student(s) converted to alumni.`);
      setSweepModalOpen(false);
      fetchUsers();
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Failed to run graduation sweep.');
    } finally {
      setSweepLoading(false);
    }
  };

  const getStatusBadge = (userStatus) => {
    switch (userStatus) {
      case 'active':
      case 'approved':
        return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">Approved</span>;
      case 'pending':
        return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">Pending</span>;
      case 'rejected':
        return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">Rejected</span>;
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800">{userStatus}</span>;
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-800 tracking-tight">User Management</h1>
          <p className="text-xs text-slate-500 mt-1">
            Full directory of all registered students, faculty, and alumni across GLS University
          </p>
        </div>

        <button
          onClick={handleOpenGraduationCheck}
          className="px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-xs font-bold flex items-center gap-2 shadow-xs transition-colors self-start sm:self-auto"
        >
          <GraduationCap className="w-4 h-4 text-sky-300" />
          <span>Run graduation check</span>
        </button>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-sky-50 text-sky-800 text-xs font-semibold flex items-center justify-between">
          <span>{feedback}</span>
          <button onClick={() => setFeedback('')} className="text-sky-600 font-bold">
            Dismiss
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row gap-3">
        <form onSubmit={handleSearchSubmit} className="flex-1 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search by name, email, or department..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-24 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-navy-800/20"
          />
          <button
            type="submit"
            className="absolute right-1.5 top-1 px-3 py-1.5 rounded-lg bg-navy-800 text-white text-xs font-semibold"
          >
            Search
          </button>
        </form>

        <div className="flex items-center gap-2">
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
          >
            <option value="all">All Roles</option>
            <option value="student">Students</option>
            <option value="faculty">Faculty</option>
            <option value="alumni">Alumni</option>
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
          >
            <option value="all">All Statuses</option>
            <option value="active">Approved / Active</option>
            <option value="pending">Pending</option>
            <option value="rejected">Rejected</option>
          </select>

          <label className="flex items-center gap-1.5 text-xs text-slate-600 px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
            <input
              type="checkbox"
              checked={missingGraduationOnly}
              onChange={(e) => setMissingGraduationOnly(e.target.checked)}
              className="rounded"
            />
            <span>No Passing Year</span>
          </label>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="py-3.5 px-6">Member</th>
                <th className="py-3.5 px-6">Role</th>
                <th className="py-3.5 px-6">Department</th>
                <th className="py-3.5 px-6">Status</th>
                <th className="py-3.5 px-6">Registered</th>
                <th className="py-3.5 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-slate-400">
                    Loading users...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-slate-400">
                    No users matching criteria.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u._id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-navy-800 text-white flex items-center justify-center font-bold text-xs">
                          {u.name?.[0] || 'U'}
                        </div>
                        <div>
                          <div className="font-bold text-slate-800">{u.name}</div>
                          <div className="text-[11px] text-slate-400 font-mono">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-6 capitalize font-semibold text-slate-700">{u.role}</td>
                    <td className="py-3.5 px-6 text-slate-600">{u.department}</td>
                    <td className="py-3.5 px-6">{getStatusBadge(u.status)}</td>
                    <td className="py-3.5 px-6 text-slate-400">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => navigate(`/admin/chat?userId=${u._id}`, { state: { startChatWith: u._id, targetUser: u } })}
                          className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100 font-semibold text-[11px] flex items-center gap-1 transition-colors"
                          title={`Message ${u.name}`}
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Chat</span>
                        </button>

                        {u.role === 'student' && (
                          <button
                            onClick={() => handleRoleChange(u._id, 'alumni')}
                            className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-semibold text-[11px]"
                            title="Convert student to alumni"
                          >
                            To Alumni
                          </button>
                        )}
                        {u.role === 'alumni' && (
                          <button
                            onClick={() => handleRoleChange(u._id, 'student')}
                            className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 font-semibold text-[11px]"
                            title="Revert alumni to student"
                          >
                            To Student
                          </button>
                        )}

                        {u.status !== 'active' && u.status !== 'approved' && (
                          <button
                            onClick={() => handleStatusChange(u._id, 'approved')}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold text-[11px]"
                            title="Approve / Activate account"
                          >
                            Approve
                          </button>
                        )}
                        {u.status !== 'rejected' && (
                          <button
                            onClick={() => handleStatusChange(u._id, 'rejected')}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 font-semibold text-[11px]"
                            title="Reject/Suspend account"
                          >
                            Reject
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Graduation Check Confirmation Modal */}
      <Modal
        isOpen={sweepModalOpen}
        onClose={() => !sweepLoading && setSweepModalOpen(false)}
        title="Auto-Graduation Sweep Preview"
      >
        {sweepLoading && !sweepPreview ? (
          <div className="py-6 text-center text-xs text-slate-500">Checking eligible students...</div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed">
              Students whose expected passing month has already passed will be converted from{' '}
              <span className="font-bold text-navy-800">Student</span> to{' '}
              <span className="font-bold text-sky-700">Alumni</span> and notified automatically.
            </p>
            <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 text-center">
              <div className="text-2xl font-black text-navy-800">{sweepPreview?.converted ?? 0}</div>
              <div className="text-xs font-semibold text-sky-700">Eligible students to convert</div>
            </div>

            {sweepPreview?.candidates?.length > 0 && (
              <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-xl px-3">
                {sweepPreview.candidates.map((c) => (
                  <div key={c._id} className="py-2 text-xs flex justify-between">
                    <span className="font-semibold text-slate-800">{c.name}</span>
                    <span className="text-slate-400">
                      {c.graduationMonth}/{c.graduationYear}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={sweepLoading}
                onClick={() => setSweepModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sweepLoading || (sweepPreview?.converted ?? 0) === 0}
                onClick={handleConfirmGraduationSweep}
                className="px-4 py-2 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-xs font-bold disabled:opacity-40"
              >
                {sweepLoading ? 'Running...' : 'Confirm & Convert'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AdminUsers;
