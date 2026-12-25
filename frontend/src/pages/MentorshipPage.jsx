import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Search,
  Star,
  Clock,
  MapPin,
  CheckCircle2,
  XCircle,
  MessageSquare,
  Filter,
  Send,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { mentorshipService } from '../services/api';
import Modal from '../components/Modal';

export const MentorshipPage = () => {
  const { user, isStudent, isFaculty, isAlumni } = useAuth();
  const navigate = useNavigate();

  const [mainView, setMainView] = useState('browse'); // 'browse', 'my_mentors', 'requests'
  const [mentors, setMentors] = useState([]);
  const [myRequestsMap, setMyRequestsMap] = useState({});
  const [myMentors, setMyMentors] = useState([]);
  const [incomingRequests, setIncomingRequests] = useState({ pending: [], history: [] });
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [availabilityFilter, setAvailabilityFilter] = useState('all');

  // Request modal state
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [selectedMentor, setSelectedMentor] = useState(null);
  const [requestMessage, setRequestMessage] = useState('');
  const [requestSubmitting, setRequestSubmitting] = useState(false);
  const [actionFeedback, setActionFeedback] = useState('');

  // Requests sub-tab (for Faculty/Alumni)
  const [requestTab, setRequestTab] = useState('pending'); // 'pending' | 'history'

  const fetchMentors = async () => {
    setLoading(true);
    try {
      const res = await mentorshipService.getMentors({
        search: searchQuery || undefined,
        role: roleFilter !== 'all' ? roleFilter : undefined,
        availability: availabilityFilter !== 'all' ? availabilityFilter : undefined,
      });
      setMentors(res.data.mentors || []);
      setMyRequestsMap(res.data.myRequests || {});
    } catch (err) {
      console.error('Failed to load mentors:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchMyMentors = async () => {
    setLoading(true);
    try {
      const res = await mentorshipService.getMyMentors();
      setMyMentors(res.data.mentorships || []);
    } catch (err) {
      console.error('Failed to load connected mentors:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchIncomingRequests = async () => {
    if (!isFaculty && !isAlumni) return;
    setLoading(true);
    try {
      const res = await mentorshipService.getMentorshipRequests();
      setIncomingRequests(res.data);
    } catch (err) {
      console.error('Failed to load mentorship requests:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (mainView === 'browse') {
      fetchMentors();
    } else if (mainView === 'my_mentors') {
      fetchMyMentors();
    } else if (mainView === 'requests') {
      fetchIncomingRequests();
    }
  }, [mainView, roleFilter, availabilityFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchMentors();
  };

  const handleOpenRequestModal = (mentor) => {
    setSelectedMentor(mentor);
    setRequestMessage(
      `Hello ${mentor.name}, I am a student in ${user?.department} seeking your guidance on academic research and industry career pathways.`
    );
    setRequestModalOpen(true);
  };

  const handleSendRequest = async (e) => {
    e.preventDefault();
    if (!selectedMentor) return;

    setRequestSubmitting(true);
    try {
      await mentorshipService.requestMentorship(selectedMentor._id, requestMessage);
      setRequestModalOpen(false);
      setActionFeedback(`Mentorship request sent to ${selectedMentor.name}!`);
      fetchMentors();
    } catch (err) {
      console.error('Failed to submit request:', err);
      setActionFeedback(err.response?.data?.message || 'Failed to submit request.');
    } finally {
      setRequestSubmitting(false);
    }
  };

  const handleAcceptRequest = async (requestId) => {
    try {
      await mentorshipService.acceptMentorship(requestId);
      fetchIncomingRequests();
    } catch (err) {
      console.error('Failed to accept request:', err);
    }
  };

  const handleDeclineRequest = async (requestId) => {
    try {
      await mentorshipService.declineMentorship(requestId);
      fetchIncomingRequests();
    } catch (err) {
      console.error('Failed to decline request:', err);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-800 tracking-tight">Academic Mentorship</h1>
          <p className="text-xs text-slate-500 mt-1">
            Connect 1:1 with distinguished faculty and GLS alumni for academic capstone guidance
          </p>
        </div>

        {/* View Switchers */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setMainView('browse')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              mainView === 'browse'
                ? 'bg-navy-800 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            Browse Mentors
          </button>
          <button
            onClick={() => setMainView('my_mentors')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              mainView === 'my_mentors'
                ? 'bg-navy-800 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            My Mentors
          </button>
          {(isFaculty || isAlumni) && (
            <button
              onClick={() => setMainView('requests')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                mainView === 'requests'
                  ? 'bg-navy-800 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              Mentorship Requests
              {incomingRequests.pending?.length > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px]">
                  {incomingRequests.pending.length}
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {actionFeedback && (
        <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-xs font-medium flex items-center justify-between">
          <span>{actionFeedback}</span>
          <button onClick={() => setActionFeedback('')} className="text-sky-600 font-bold">
            Dismiss
          </button>
        </div>
      )}

      {/* VIEW 1: Browse Mentors */}
      {mainView === 'browse' && (
        <div className="space-y-6">
          {/* Filters */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row gap-3">
            <form onSubmit={handleSearchSubmit} className="flex-1 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                placeholder="Search mentor by name, subject, or expertise..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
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
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
              >
                <option value="all">All Roles (Faculty & Alumni)</option>
                <option value="faculty">Faculty Only</option>
                <option value="alumni">Alumni Only</option>
              </select>

              <select
                value={availabilityFilter}
                onChange={(e) => setAvailabilityFilter(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
              >
                <option value="all">All Availability</option>
                <option value="Available">Available</option>
                <option value="Busy">Busy</option>
              </select>
            </div>
          </div>

          {/* Mentors Grid */}
          {loading ? (
            <div className="py-20 text-center text-xs text-slate-400">Loading mentors...</div>
          ) : mentors.length === 0 ? (
            <div className="py-20 bg-white rounded-3xl border border-slate-200 text-center text-slate-400">
              <Users className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <h3 className="text-sm font-bold text-navy-800">No mentors match your criteria</h3>
              <p className="text-xs text-slate-500 mt-1">Try relaxing filters or search terms.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {mentors.map((mentor) => {
                const requestInfo = myRequestsMap[mentor._id];
                const isAccepted = requestInfo?.status === 'accepted';
                const isPending = requestInfo?.status === 'pending';

                return (
                  <div
                    key={mentor._id}
                    className="bg-white p-6 rounded-2xl border border-slate-100 card-shadow card-hover flex flex-col justify-between"
                  >
                    <div>
                      {/* Avatar and basic info */}
                      <div className="flex items-start gap-4 mb-4">
                        <div className="w-14 h-14 rounded-2xl bg-navy-800 text-white flex items-center justify-center font-bold text-lg overflow-hidden flex-shrink-0 shadow-sm">
                          {mentor.avatarUrl ? (
                            <img
                              src={mentor.avatarUrl}
                              alt={mentor.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            mentor.name?.[0] || 'M'
                          )}
                        </div>

                        <div className="min-w-0">
                          <h3 className="text-base font-bold text-navy-800 tracking-tight leading-snug truncate">
                            {mentor.name}
                          </h3>
                          <div className="text-xs text-slate-500 capitalize font-medium">
                            {mentor.role} • {mentor.department}
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <div className="flex items-center gap-1 text-amber-500 text-xs font-bold">
                              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                              <span>{mentor.rating ?? 'New'}</span>
                            </div>
                            <span className="text-slate-300">•</span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                mentor.availability === 'Busy'
                                  ? 'bg-rose-50 text-rose-600'
                                  : 'bg-emerald-50 text-emerald-600'
                              }`}
                            >
                              {mentor.availability || 'Available'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Bio */}
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed mb-4">
                        {mentor.bio || 'Experienced academic mentor dedicated to student success.'}
                      </p>

                      {/* Location & Experience */}
                      <div className="space-y-1 text-[11px] text-slate-400 mb-4 font-medium">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5" />
                          <span>{mentor.location || 'Location not specified'}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{mentor.yearsOfExperience ?? 0} Years Experience</span>
                        </div>
                      </div>

                      {/* Expertise Tags */}
                      {mentor.expertise && mentor.expertise.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-4">
                          {mentor.expertise.map((exp, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-medium"
                            >
                              {exp}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Action buttons */}
                    <div className="pt-4 border-t border-slate-100 flex items-center gap-2">
                      {isAccepted ? (
                        <button
                          onClick={() => navigate('/chat', { state: { startChatWith: mentor._id } })}
                          className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Chat with Mentor</span>
                        </button>
                      ) : isPending ? (
                        <button
                          disabled
                          className="flex-1 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold cursor-not-allowed"
                        >
                          Request Pending
                        </button>
                      ) : isStudent ? (
                        <button
                          onClick={() => handleOpenRequestModal(mentor)}
                          className="flex-1 py-2 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-xs font-bold transition-all shadow-xs"
                        >
                          Request Mentorship
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: My Mentors */}
      {mainView === 'my_mentors' && (
        <div>
          {loading ? (
            <div className="py-20 text-center text-xs text-slate-400">Loading connected mentors...</div>
          ) : myMentors.length === 0 ? (
            <div className="py-20 bg-white rounded-3xl border border-slate-200 text-center text-slate-400">
              <Sparkles className="w-10 h-10 mx-auto mb-2 opacity-30 text-sky-600" />
              <h3 className="text-sm font-bold text-navy-800">No active mentorship connections</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Request guidance from faculty or alumni in the "Browse Mentors" section to build your 1:1 network.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {myMentors.map((item) => {
                const target = isStudent ? item.mentor : item.student;
                return (
                  <div
                    key={item._id}
                    className="bg-white p-6 rounded-2xl border border-slate-100 card-shadow flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-3.5 mb-3">
                        <div className="w-12 h-12 rounded-2xl bg-navy-800 text-white flex items-center justify-center font-bold text-base overflow-hidden">
                          {target?.avatarUrl ? (
                            <img src={target.avatarUrl} alt="" className="w-full h-full object-cover" />
                          ) : (
                            target?.name?.[0] || 'U'
                          )}
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-navy-800">{target?.name}</h3>
                          <div className="text-xs text-slate-500 capitalize">
                            {target?.role} • {target?.department}
                          </div>
                        </div>
                      </div>

                      <div className="p-3 bg-slate-50 rounded-xl text-xs text-slate-600 mb-4 border border-slate-100">
                        <span className="font-semibold block text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                          Original Application Message
                        </span>
                        "{item.message || 'Seeking mentorship on capstone and career'}"
                      </div>
                    </div>

                    <button
                      onClick={() => navigate('/chat', { state: { startChatWith: target?._id } })}
                      className="w-full py-2.5 rounded-xl bg-navy-800 hover:bg-navy-900 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors shadow-xs"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>Open 1:1 Chat</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: Mentorship Requests (Faculty / Alumni Only) */}
      {mainView === 'requests' && (
        <div className="space-y-6">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <button
              onClick={() => setRequestTab('pending')}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
                requestTab === 'pending'
                  ? 'bg-navy-800 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Pending Requests ({incomingRequests.pending?.length || 0})
            </button>
            <button
              onClick={() => setRequestTab('history')}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
                requestTab === 'history'
                  ? 'bg-navy-800 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Request History ({incomingRequests.history?.length || 0})
            </button>
          </div>

          {requestTab === 'pending' ? (
            incomingRequests.pending?.length === 0 ? (
              <div className="py-20 bg-white rounded-3xl border border-slate-200 text-center text-slate-400 text-xs">
                No pending mentorship requests waiting for review.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {incomingRequests.pending?.map((req) => (
                  <div key={req._id} className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-navy-800 text-white flex items-center justify-center font-bold text-sm">
                        {req.student?.name?.[0] || 'S'}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-navy-800">{req.student?.name}</h4>
                        <div className="text-xs text-slate-500">
                          {req.student?.department} • {req.student?.email}
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100 leading-relaxed">
                      "{req.message || 'No additional note attached.'}"
                    </p>

                    <div className="flex items-center gap-2 pt-2">
                      <button
                        onClick={() => handleAcceptRequest(req._id)}
                        className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Accept Mentorship</span>
                      </button>
                      <button
                        onClick={() => handleDeclineRequest(req._id)}
                        className="flex-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Decline</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="divide-y divide-slate-100 bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-xs">
              {incomingRequests.history?.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">No past request history.</div>
              ) : (
                incomingRequests.history?.map((req) => (
                  <div key={req._id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-bold text-slate-800">{req.student?.name}</div>
                      <div className="text-[11px] text-slate-500">{req.student?.department}</div>
                      <div className="text-xs text-slate-600 mt-1">"{req.message}"</div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        req.status === 'accepted'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {req.status.toUpperCase()}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Request Mentorship Modal */}
      {selectedMentor && (
        <Modal
          isOpen={requestModalOpen}
          onClose={() => setRequestModalOpen(false)}
          title={`Request Mentorship: ${selectedMentor.name}`}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleSendRequest} className="space-y-4">
            <p className="text-xs text-slate-500">
              Send a personalized note explaining your capstone, research interests, or academic guidance requirements.
            </p>
            <textarea
              rows={4}
              required
              value={requestMessage}
              onChange={(e) => setRequestMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-navy-800/20"
            />
            <button
              type="submit"
              disabled={requestSubmitting}
              className="w-full py-2.5 rounded-xl bg-navy-800 hover:bg-navy-900 text-white font-bold text-xs shadow-md transition-all disabled:opacity-50"
            >
              {requestSubmitting ? 'Sending Request...' : 'Send Mentorship Request'}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default MentorshipPage;
