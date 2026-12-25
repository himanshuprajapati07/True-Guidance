import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  GraduationCap,
  Award,
  Clock,
  FolderKanban,
  BookOpen,
  UserCheck,
  ArrowRight,
  TrendingUp,
  ShieldCheck,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { adminService } from '../../services/api';

export const AdminOverview = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchOverview = async () => {
    try {
      const res = await adminService.getOverview();
      setData(res.data);
    } catch (err) {
      console.error('Failed to load admin overview:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  if (loading) {
    return <div className="py-20 text-center text-xs text-slate-400">Loading system overview...</div>;
  }

  const stats = data?.stats || {};
  const pendingList = data?.pendingPreview || [];
  const roleBreakdown = data?.roleBreakdown || [];
  const activityTrend = data?.activityTrend || [];
  const missingGraduationList = data?.studentsMissingGraduation || [];

  const statCards = [
    { label: 'Total Members', value: stats.totalUsers || 0, icon: Users, color: 'text-blue-600 bg-blue-50' },
    { label: 'Active Students', value: stats.studentsCount || 0, icon: GraduationCap, color: 'text-indigo-600 bg-indigo-50' },
    { label: 'Active Faculty', value: stats.facultyCount || 0, icon: Award, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Active Alumni', value: stats.alumniCount || 0, icon: ShieldCheck, color: 'text-amber-600 bg-amber-50' },
    { label: 'Pending Approvals', value: stats.pendingCount ?? 0, icon: Clock, color: 'text-rose-600 bg-rose-50' },
    { label: 'Projects Published', value: stats.totalProjects || 0, icon: FolderKanban, color: 'text-purple-600 bg-purple-50' },
    { label: 'Resources Shared', value: stats.totalResources || 0, icon: BookOpen, color: 'text-teal-600 bg-teal-50' },
    { label: 'Active Mentorships', value: stats.acceptedMentorships || 0, icon: UserCheck, color: 'text-sky-600 bg-sky-50' },
  ];

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-black text-slate-800 tracking-tight">System Overview</h1>
        <p className="text-xs text-slate-500 mt-1">
          Master administrative telemetry and pending account review queues
        </p>
      </div>

      {/* 8 Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {statCards.map((c, i) => {
          const Icon = c.icon;
          return (
            <div
              key={i}
              className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-slate-500">{c.label}</span>
                <div className={`p-2 rounded-xl ${c.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-slate-800 tracking-tight">{c.value}</div>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Activity Chart */}
        <div className="lg:col-span-8 bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-sm font-bold text-slate-800 tracking-tight">Platform Growth</h3>
              <p className="text-xs text-slate-400">Monthly active engagement across True Guidance</p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
              Live Telemetry
            </span>
          </div>

          <div className="h-48 flex items-end justify-between gap-4 pt-4 px-2">
            {activityTrend.map((item, idx) => {
              const maxVal = Math.max(
                1,
                ...activityTrend.map((t) => Math.max(t.users || 0, t.projects || 0))
              );
              const uHeight = item.users > 0 ? Math.max(8, Math.round(((item.users || 0) / maxVal) * 100)) : 4;
              const pHeight = item.projects > 0 ? Math.max(8, Math.round(((item.projects || 0) / maxVal) * 100)) : 4;

              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <div className="w-full flex items-end justify-center gap-1 h-full">
                    <div
                      style={{ height: `${uHeight}%` }}
                      className="w-1/2 bg-sky-600 rounded-t-lg transition-all"
                      title={`Users: ${item.users || 0}`}
                    />
                    <div
                      style={{ height: `${pHeight}%` }}
                      className="w-1/2 bg-indigo-400 rounded-t-lg transition-all"
                      title={`Projects: ${item.projects || 0}`}
                    />
                  </div>
                  <span className="text-[10px] font-bold text-slate-400">{item.month}</span>
                </div>
              );
            })}
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-center gap-6 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-sky-600"></span>
              <span>Registered Users</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-indigo-400"></span>
              <span>Collaborative Projects</span>
            </div>
          </div>
        </div>

        {/* User Roles Breakdown */}
        <div className="lg:col-span-4 bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-800 tracking-tight mb-1">User Role Ratio</h3>
            <p className="text-xs text-slate-400 mb-6">Distribution across academic roles</p>

            <div className="space-y-3">
              {roleBreakdown.map((r, i) => (
                <div key={i}>
                  <div className="flex items-center justify-between text-xs font-semibold mb-1">
                    <span className="text-slate-700">{r.name}</span>
                    <span className="font-bold text-slate-900">{r.value}</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        backgroundColor: r.color,
                        width: `${Math.max(5, (r.value / (stats.totalUsers || 1)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 text-[11px] text-slate-400 text-center">
            Updated in real-time from MongoDB records
          </div>
        </div>
      </div>

      {/* Pending Approvals Preview List */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6">
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-slate-800 tracking-tight">Pending Approvals Queue</h3>
            <p className="text-xs text-slate-400">Faculty and Alumni awaiting access authorization</p>
          </div>
          <Link
            to="/admin/approvals"
            className="text-xs font-bold text-sky-600 hover:text-sky-700 flex items-center gap-1"
          >
            <span>View all in Approvals</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {pendingList.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-60" />
            <p>The approvals queue is clean. No pending registrations.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {pendingList.map((p) => (
              <div key={p._id} className="py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-xs">
                    {p.name?.[0] || 'P'}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-800">{p.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {p.email} • {p.department}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-50 text-amber-700 border border-amber-200">
                    {p.role}
                  </span>
                  <Link
                    to="/admin/approvals"
                    className="px-3 py-1 rounded-xl bg-slate-900 text-white text-[11px] font-bold hover:bg-slate-800 transition-colors"
                  >
                    Review
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Students Missing Graduation Data */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6">
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-slate-800 tracking-tight">
              Students Without Passing Year ({stats.missingGraduationCount ?? 0})
            </h3>
            <p className="text-xs text-slate-400">
              Approved students who have not yet set their expected passing month/year
            </p>
          </div>
          <Link
            to="/admin/users"
            className="text-xs font-bold text-sky-600 hover:text-sky-700 flex items-center gap-1"
          >
            <span>Manage in Users</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {missingGraduationList.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            All approved students have graduation details configured.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {missingGraduationList.slice(0, 5).map((s) => (
              <div key={s._id} className="py-3 flex items-center justify-between gap-4 text-xs">
                <div>
                  <span className="font-bold text-slate-800">{s.name}</span>
                  <span className="text-slate-400 ml-2">{s.email} • {s.department}</span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                  Missing Passing Date
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminOverview;
