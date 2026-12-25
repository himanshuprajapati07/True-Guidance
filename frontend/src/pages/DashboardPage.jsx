import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MessageSquare,
  BookOpen,
  FolderKanban,
  UserCheck,
  ArrowUpRight,
  Sparkles,
  Clock,
  PlusCircle,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  chatService,
  resourceService,
  projectService,
  connectionService,
  notificationService,
} from '../services/api';

export const DashboardPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState({
    activeChats: 0,
    resourcesShared: 0,
    activeProjects: 0,
    connections: 0,
  });
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [convRes, resRes, projRes, connRes, notifRes] = await Promise.allSettled([
          chatService.getConversations(),
          resourceService.getResources(),
          projectService.getProjects(),
          connectionService.getConnections(),
          notificationService.getNotifications(),
        ]);

        const activeChats = convRes.status === 'fulfilled' ? convRes.value.data.conversations?.length || 0 : 0;
        const resourcesShared = resRes.status === 'fulfilled' ? resRes.value.data.resources?.length || 0 : 0;
        const activeProjects = projRes.status === 'fulfilled' ? projRes.value.data.projects?.length || 0 : 0;
        const connections = connRes.status === 'fulfilled' ? connRes.value.data.counts?.connections || 0 : 0;

        setStats({
          activeChats,
          resourcesShared,
          activeProjects,
          connections,
        });

        // Derive recent activities from notifications + projects
        const notifs = notifRes.status === 'fulfilled' ? notifRes.value.data.notifications || [] : [];
        setActivities(notifs.slice(0, 8));
      } catch (err) {
        console.error('Failed to load dashboard statistics:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const statCards = [
    {
      title: 'Active Chats',
      count: stats.activeChats,
      description: 'Connected conversations',
      icon: MessageSquare,
      color: 'bg-blue-500 text-white',
      accentBg: 'bg-blue-50',
      route: '/chat',
    },
    {
      title: 'Resources Shared',
      count: stats.resourcesShared,
      description: 'Academic documents & notes',
      icon: BookOpen,
      color: 'bg-emerald-500 text-white',
      accentBg: 'bg-emerald-50',
      route: '/resources',
    },
    {
      title: 'Active Projects',
      count: stats.activeProjects,
      description: 'Collaborative teams & capstones',
      icon: FolderKanban,
      color: 'bg-indigo-500 text-white',
      accentBg: 'bg-indigo-50',
      route: '/projects',
    },
    {
      title: 'Connections',
      count: stats.connections,
      description: 'Network directory members',
      icon: UserCheck,
      color: 'bg-purple-500 text-white',
      accentBg: 'bg-purple-50',
      route: '/connections',
    },
  ];

  const needsGraduationData =
    user?.role === 'student' && (!user?.graduationYear || !user?.graduationMonth);

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {needsGraduationData && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-amber-900 text-xs font-semibold">
            <Clock className="w-5 h-5 text-amber-600 flex-shrink-0" />
            <span>Add your passing year and course details to keep your academic profile up to date.</span>
          </div>
          <button
            onClick={() => navigate('/profile')}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors self-start sm:self-auto"
          >
            Add your passing year
          </button>
        </div>
      )}

      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-navy-800 via-navy-900 to-slate-900 p-8 text-white shadow-xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/20 text-sky-300 text-xs font-semibold mb-3 border border-sky-400/20">
              <Sparkles className="w-3.5 h-3.5" />
              <span>GLS University Academic Portal</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Welcome back, {user?.name}!
            </h1>
            <p className="mt-2 text-sm text-slate-300 max-w-xl">
              You are logged in as <span className="text-sky-300 capitalize font-bold">{user?.role}</span> in{' '}
              <span className="text-white font-medium">{user?.department}</span>. Explore projects, share resources, or connect with campus mentors.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => navigate('/projects')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs shadow-md transition-all"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Explore Projects</span>
            </button>
            <button
              onClick={() => navigate('/mentorship')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs backdrop-blur-md transition-all"
            >
              <Users className="w-4 h-4" />
              <span>Find Mentors</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 Interactive Stat Cards (Each clickable and routes to section) */}
      <div>
        <h2 className="text-base font-bold text-navy-800 mb-4 tracking-tight">
          Overview Statistics
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {statCards.map((card, idx) => {
            const Icon = card.icon;
            return (
              <div
                key={idx}
                onClick={() => navigate(card.route)}
                className="bg-white p-6 rounded-2xl border border-slate-100 card-shadow card-hover cursor-pointer group flex flex-col justify-between"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center shadow-sm ${card.color}`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 group-hover:text-navy-800 group-hover:bg-slate-100 transition-colors">
                    <ArrowUpRight className="w-4 h-4" />
                  </div>
                </div>

                <div>
                  <div className="text-3xl font-black text-navy-800 tracking-tight">
                    {loading ? '...' : card.count}
                  </div>
                  <div className="text-sm font-bold text-slate-700 mt-1">{card.title}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{card.description}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Activity Feed */}
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-navy-800 tracking-tight">Recent Activity</h3>
            <p className="text-xs text-slate-500">Live feed of interactions, requests, and updates</p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
            Real-time
          </span>
        </div>

        {activities.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            <Clock className="w-8 h-8 mx-auto mb-2 opacity-40" />
            <p className="text-xs">No recent actions recorded yet. Start by exploring connections or resources!</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {activities.map((act) => (
              <div
                key={act._id}
                onClick={() => act.link && navigate(act.link)}
                className="py-3.5 flex items-start justify-between gap-4 hover:bg-slate-50/80 px-2 rounded-xl transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  <div className="w-2 h-2 rounded-full bg-sky-500 mt-2 flex-shrink-0"></div>
                  <div>
                    <div className="text-xs font-semibold text-slate-800 leading-snug">
                      {act.message}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1">
                      {new Date(act.createdAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                </div>
                {act.link && (
                  <span className="text-xs font-bold text-sky-600 flex items-center gap-1 flex-shrink-0">
                    View <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default DashboardPage;
