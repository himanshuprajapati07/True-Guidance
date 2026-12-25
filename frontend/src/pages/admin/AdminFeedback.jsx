import React, { useState, useEffect } from 'react';
import {
  MessageSquareHeart,
  Star,
  CheckCircle2,
  Clock,
  Filter,
  Eye,
  Loader2,
  AlertCircle,
  X,
} from 'lucide-react';
import { feedbackService } from '../../services/api';

export const AdminFeedback = () => {
  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [actionAlert, setActionAlert] = useState(null);
  const [updatingIds, setUpdatingIds] = useState(new Set());

  const fetchFeedback = async () => {
    setLoading(true);
    try {
      const res = await feedbackService.getAdminFeedback({
        status: statusFilter !== 'all' ? statusFilter : undefined,
        category: categoryFilter !== 'all' ? categoryFilter : undefined,
      });
      setFeedbacks(res.data.feedbacks || []);
    } catch (err) {
      console.error('Failed to load feedback:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeedback();
  }, [statusFilter, categoryFilter]);

  const handleUpdateStatus = async (id, status) => {
    if (updatingIds.has(id)) return;

    setUpdatingIds((prev) => new Set(prev).add(id));
    const previousFeedbacks = [...feedbacks];

    // Optimistically update status in local state immediately
    setFeedbacks((prev) =>
      prev.map((fb) => (fb._id === id ? { ...fb, status } : fb))
    );

    try {
      await feedbackService.updateFeedbackStatus(id, status);
      setActionAlert({
        type: 'success',
        message: `Feedback marked as ${status.replace('_', ' ')}.`,
      });
    } catch (err) {
      console.error('Failed to update feedback:', err);
      // Rollback on error
      setFeedbacks(previousFeedbacks);
      setActionAlert({
        type: 'error',
        message: err.response?.data?.message || 'Failed to update feedback status.',
      });
    } finally {
      setUpdatingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-black text-slate-800 tracking-tight">Feedback Triage</h1>
        <p className="text-xs text-slate-500 mt-1">
          Review institutional evaluations and suggestions from university members
        </p>
      </div>

      {actionAlert && (
        <div
          className={`p-4 rounded-2xl text-xs font-semibold flex items-center justify-between border ${
            actionAlert.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {actionAlert.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600" />
            )}
            <span>{actionAlert.message}</span>
          </div>
          <button
            onClick={() => setActionAlert(null)}
            className="text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter Chips */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3">
        <Filter className="w-4 h-4 text-slate-400" />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white"
        >
          <option value="all">All Statuses</option>
          <option value="submitted">Submitted</option>
          <option value="in_progress">In Progress</option>
          <option value="reviewed">Reviewed</option>
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white"
        >
          <option value="all">All Categories</option>
          <option value="course">Course</option>
          <option value="faculty">Faculty</option>
          <option value="infrastructure">Infrastructure</option>
          <option value="administration">Administration</option>
          <option value="other">Other</option>
        </select>
      </div>

      {/* Feedback Feed */}
      <div className="space-y-4">
        {loading ? (
          <div className="py-20 text-center text-xs text-slate-400">Loading submissions...</div>
        ) : feedbacks.length === 0 ? (
          <div className="py-20 bg-white rounded-3xl border border-slate-200 text-center text-slate-400 text-xs">
            No feedback found under this filter.
          </div>
        ) : (
          feedbacks.map((fb) => {
            const isUpdating = updatingIds.has(fb._id);

            return (
              <div
                key={fb._id}
                className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2.5 mb-1.5">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700">
                      {fb.category}
                    </span>
                    <div className="flex items-center text-amber-500">
                      {[...Array(fb.rating || 5)].map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-amber-400" />
                      ))}
                    </div>
                    <span className="text-[10px] text-slate-400">
                      {fb.createdAt ? new Date(fb.createdAt).toLocaleDateString() : ''}
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-slate-900 mb-1">{fb.subject}</h4>
                  <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line mb-3">
                    "{fb.message}"
                  </p>

                  <div className="text-[11px] text-slate-400 flex items-center gap-2">
                    <span>Submitted by:</span>
                    <span className="font-semibold text-slate-700">
                      {fb.user?.name || 'Anonymous'} ({fb.user?.role || 'user'})
                    </span>
                    {fb.user?.department && (
                      <>
                        <span>•</span>
                        <span>{fb.user.department}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Status Action Buttons */}
                <div className="flex items-center gap-2 flex-shrink-0 self-start md:self-auto">
                  <span
                    className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase ${
                      fb.status === 'reviewed'
                        ? 'bg-emerald-100 text-emerald-800'
                        : fb.status === 'in_progress'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {fb.status}
                  </span>

                  {fb.status !== 'reviewed' && (
                    <button
                      disabled={isUpdating}
                      onClick={() => handleUpdateStatus(fb._id, 'reviewed')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs font-bold transition-colors shadow-xs flex items-center gap-1.5"
                    >
                      {isUpdating ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Updating...</span>
                        </>
                      ) : (
                        <span>Mark Reviewed</span>
                      )}
                    </button>
                  )}

                  {fb.status === 'submitted' && (
                    <button
                      disabled={isUpdating}
                      onClick={() => handleUpdateStatus(fb._id, 'in_progress')}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:bg-slate-50 text-slate-700 text-xs font-bold transition-colors flex items-center gap-1.5"
                    >
                      <span>In Progress</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default AdminFeedback;
