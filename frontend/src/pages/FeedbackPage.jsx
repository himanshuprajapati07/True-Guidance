import React, { useState, useEffect } from 'react';
import {
  MessageSquareHeart,
  Star,
  Send,
  CheckCircle2,
  Clock,
  Sparkles,
  BarChart2,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { feedbackService } from '../services/api';

export const FeedbackPage = () => {
  const { user } = useAuth();

  const [category, setCategory] = useState('course');
  const [subject, setSubject] = useState('');
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formAlert, setFormAlert] = useState({ type: '', text: '' });

  const [feedbacks, setFeedbacks] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    reviewedCount: 0,
    inProgressCount: 0,
    submittedCount: 0,
  });
  const [loadingHistory, setLoadingHistory] = useState(true);

  const categories = [
    { id: 'course', label: 'Course' },
    { id: 'faculty', label: 'Faculty' },
    { id: 'infrastructure', label: 'Infrastructure' },
    { id: 'administration', label: 'Administration' },
    { id: 'other', label: 'Other' },
  ];

  const fetchMyFeedback = async () => {
    try {
      const res = await feedbackService.getMyFeedback();
      setFeedbacks(res.data.feedbacks || []);
      setStats(res.data.stats || { total: 0, reviewedCount: 0, inProgressCount: 0, submittedCount: 0 });
    } catch (err) {
      console.error('Failed to load feedback:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchMyFeedback();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) {
      setFormAlert({ type: 'error', text: 'Please provide both a subject and feedback message.' });
      return;
    }

    setSubmitting(true);
    setFormAlert({ type: '', text: '' });

    try {
      await feedbackService.submitFeedback({
        category,
        subject,
        rating,
        message,
      });

      setFormAlert({
        type: 'success',
        text: 'Thank you! Your institutional feedback has been logged for admin review.',
      });
      setSubject('');
      setMessage('');
      setRating(5);
      fetchMyFeedback();
    } catch (err) {
      console.error('Feedback submit error:', err);
      setFormAlert({
        type: 'error',
        text: err.response?.data?.message || 'Failed to submit feedback.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'reviewed':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
            Reviewed
          </span>
        );
      case 'in_progress':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
            In Progress
          </span>
        );
      case 'submitted':
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
            Submitted
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-navy-800 tracking-tight">University Feedback</h1>
        <p className="text-xs text-slate-500 mt-1">
          Share your evaluations on courses, campus infrastructure, or faculty to continually elevate GLS University
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Submit Feedback Form */}
        <div className="lg:col-span-7 bg-white p-6 sm:p-8 rounded-3xl border border-slate-100 shadow-sm">
          <h2 className="text-base font-bold text-navy-800 mb-2 tracking-tight">Submit Feedback</h2>
          <p className="text-xs text-slate-500 mb-6">
            All reviews are compiled and surfaced directly in the University Administration console.
          </p>

          {formAlert.text && (
            <div
              className={`p-4 rounded-xl text-xs font-semibold mb-6 flex items-center gap-2 ${
                formAlert.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}
            >
              {formAlert.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
              )}
              <span>{formAlert.text}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Category chips */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Category
              </label>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                      category === cat.id
                        ? 'bg-navy-800 text-white border-navy-800 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Subject/Topic */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Subject / Topic <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Wi-Fi signal in Library Block B, Cloud Computing Lab equipment..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
              />
            </div>

            {/* 1-5 Star rating */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Overall Rating ({rating}/5 Stars)
              </label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-1 hover:scale-110 transition-transform focus:outline-none"
                  >
                    <Star
                      className={`w-6 h-6 ${
                        star <= rating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-200 fill-slate-100'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Free-text box */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Your Suggestion or Evaluation <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={5}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Please share specific constructive details, observations, or praise..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-navy-800 hover:bg-navy-900 text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Submitting Feedback...' : 'Submit Feedback'}</span>
            </button>
          </form>
        </div>

        {/* Right Column: Contribution Stats + Recent Feedback */}
        <div className="lg:col-span-5 space-y-6">
          {/* Your Contribution Box */}
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
            <h3 className="text-sm font-bold text-navy-800 mb-4 tracking-tight flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-sky-600" />
              <span>Your Contribution</span>
            </h3>

            <div className="grid grid-cols-3 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-center">
                <div className="text-2xl font-black text-navy-800">{stats.total}</div>
                <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mt-0.5">
                  Total Given
                </div>
              </div>
              <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-100 text-center">
                <div className="text-2xl font-black text-emerald-700">{stats.reviewedCount}</div>
                <div className="text-[10px] font-semibold text-emerald-600 uppercase tracking-wider mt-0.5">
                  Reviewed
                </div>
              </div>
              <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-100 text-center">
                <div className="text-2xl font-black text-amber-700">{stats.inProgressCount}</div>
                <div className="text-[10px] font-semibold text-amber-600 uppercase tracking-wider mt-0.5">
                  In Progress
                </div>
              </div>
            </div>
          </div>

          {/* Recent Feedback Submissions */}
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
            <h3 className="text-sm font-bold text-navy-800 mb-3 tracking-tight">Recent Feedback</h3>
            <p className="text-xs text-slate-400 mb-4">Your past submissions and status</p>

            {loadingHistory ? (
              <div className="py-8 text-center text-xs text-slate-400">Loading feedback...</div>
            ) : feedbacks.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No feedback submitted yet.
              </div>
            ) : (
              <div className="space-y-3">
                {feedbacks.slice(0, 5).map((fb) => (
                  <div key={fb._id} className="p-4 rounded-2xl border border-slate-100 bg-slate-50/50">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <span className="text-xs font-bold text-navy-800 line-clamp-1">
                        {fb.subject}
                      </span>
                      {getStatusBadge(fb.status)}
                    </div>
                    <div className="flex items-center gap-1 text-amber-500 mb-2">
                      {[...Array(fb.rating)].map((_, i) => (
                        <Star key={i} className="w-3 h-3 fill-amber-400" />
                      ))}
                      <span className="text-[10px] text-slate-400 ml-1 capitalize">
                        • {fb.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      "{fb.message}"
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default FeedbackPage;
