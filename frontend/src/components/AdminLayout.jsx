import { ThemeToggle } from './Theme';
import { DemoBanner } from './Demo';
import React, { useState } from 'react';
import { NavLink, Link, useNavigate, Outlet } from 'react-router-dom';
import {
  ShieldCheck,
  BarChart3,
  Users,
  MessageSquare,
  UserCheck,
  FileSpreadsheet,
  MessageSquareHeart,
  Settings,
  LogOut,
  Menu,
  X,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const AdminLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const adminNavItems = [
    { to: '/admin', end: true, label: 'Overview', icon: BarChart3 },
    { to: '/admin/users', label: 'Users', icon: Users },
    { to: '/admin/chat', label: 'Messages', icon: MessageSquare },
    { to: '/admin/approvals', label: 'Approvals', icon: UserCheck },
    { to: '/admin/reports', label: 'Reports', icon: FileSpreadsheet },
    { to: '/admin/feedback', label: 'Feedback', icon: MessageSquareHeart },
    { to: '/admin/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="h-dvh flex flex-col overflow-hidden bg-slate-100">
      <div className="flex-1 min-h-0 flex">
      {/* Admin Desktop Sidebar */}
      <aside className="hidden md:flex min-h-0 flex-col w-64 bg-slate-900 text-slate-100 flex-shrink-0 shadow-2xl border-r border-slate-800">
        <div className="p-6 border-b border-slate-800">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center border border-sky-400/30">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="font-bold text-white tracking-tight leading-tight">
                Admin <span className="text-sky-400">Portal</span>
              </div>
              <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                True Guidance System
              </div>
            </div>
          </Link>
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto px-4 py-6 space-y-1.5">
          {adminNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3.5 px-4 py-3 rounded-xl font-medium text-sm transition-all ${
                    isActive
                      ? 'bg-sky-600 text-white shadow font-semibold'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <Icon className="w-5 h-5 flex-shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className="flex items-center justify-between bg-slate-800/80 rounded-xl p-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-sky-600 text-white flex items-center justify-center font-bold text-xs">
                A
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  {user?.name || 'Administrator'}
                </div>
                <div className="text-[10px] text-sky-400 font-mono truncate">
                  {user?.email}
                </div>
              </div>
            </div>
            <button
              onClick={logout}
              title="Log out"
              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-700 rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-64 bg-slate-900 text-white flex flex-col h-full z-10 p-4">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-800">
              <span className="font-bold text-lg">Admin Portal</span>
              <button onClick={() => setMobileMenuOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 min-h-0 overflow-y-auto space-y-1">
              {adminNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium ${
                        isActive ? 'bg-sky-600 text-white' : 'text-slate-400 hover:bg-slate-800'
                      }`
                    }
                  >
                    <Icon className="w-5 h-5" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        <header className="relative shrink-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Admin Control Center
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-100 text-sky-800 border border-sky-200">
              Super Admin
            </span>
          </div>
        </header>

        <main className="flex-1 min-h-0 overflow-x-hidden overflow-y-auto p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
      </div>
      <DemoBanner />
    </div>
  );
};

export default AdminLayout;
