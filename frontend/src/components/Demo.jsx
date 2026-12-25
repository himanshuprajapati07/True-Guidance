import React, { useEffect, useRef, useState } from 'react';
import { GraduationCap, BookOpen, Briefcase, Shield, X } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const ROLES = [
  ['student', 'Student Demo', 'Learn, connect and collaborate', GraduationCap],
  ['faculty', 'Faculty Demo', 'Teach, guide and mentor', BookOpen],
  ['alumni', 'Alumni Demo', 'Network and share experience', Briefcase],
  ['admin', 'Admin Demo', 'Manage and explore analytics', Shield],
];

function useDemo() {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  // A full page load drops cached state and the old socket connection.
  const run = async (key, path, role) => {
    if (busy) return;
    setBusy(key);
    setError('');
    try {
      const { data } = await api.post(path, { role }, { timeout: 90000 });
      if (path.endsWith('exit')) {
        localStorage.removeItem('tg_token');
        localStorage.removeItem('tg_user');
        window.location.assign('/login');
        return;
      }
      localStorage.setItem('tg_token', data.token);
      localStorage.setItem('tg_user', JSON.stringify(data.user));
      window.location.assign(role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not reach the server. Please try again.');
      setBusy('');
    }
  };
  return { busy, error, run };
}

function ExploreDemoModal({ onClose }) {
  const { busy, error, run } = useDemo();
  const ref = useRef(null);
  useEffect(() => { ref.current?.showModal?.(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()} aria-labelledby="demo-title"
      className="w-[min(36rem,94vw)] rounded-2xl p-0 backdrop:bg-slate-900/70 backdrop:backdrop-blur-sm">
      <div className="fade-up bg-white p-5 text-left">
        <div className="flex items-start justify-between gap-3">
          <h2 id="demo-title" className="text-xl font-extrabold text-slate-900">Experience True Guidance</h2>
          <button type="button" aria-label="Close" onClick={() => ref.current.close()} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </div>
        <p className="mb-4 text-sm text-slate-500">Choose your role and explore the platform without registration.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {ROLES.map(([role, title, text, Icon]) => (
            <button key={role} type="button" disabled={!!busy} onClick={() => run(role, '/auth/demo-login', role)}
              className="rounded-xl border border-slate-200 p-4 text-left transition hover:-translate-y-0.5 hover:border-sky-500 active:scale-95 disabled:opacity-60">
              <Icon className="h-6 w-6 text-sky-600" />
              <span className="mt-2 block font-bold text-slate-900">{title.replace(' Demo', '')}</span>
              <span className="block text-xs text-slate-500">{text}</span>
              <span className="mt-2 block text-xs font-bold text-sky-600">{busy === role ? 'Preparing…' : 'Launch Demo →'}</span>
            </button>
          ))}
        </div>
        {busy && <p role="status" className="mt-3 text-xs text-slate-500">The server may take a minute to wake up.</p>}
        {error && <p role="alert" className="mt-3 text-xs text-red-600">{error}</p>}
        <p className="mt-3 text-xs text-slate-500">All demo data is fictional and temporary.</p>
      </div>
    </dialog>
  );
}

export function DemoButton({ className, children = 'Explore Demo' }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>{children}</button>
      {open && <ExploreDemoModal onClose={() => setOpen(false)} />}
    </>
  );
}

// Starts one role's demo straight away.
export function RoleDemoButton({ role, label, className }) {
  const { busy, error, run } = useDemo();
  return (
    <>
      <button type="button" disabled={!!busy} className={className} onClick={() => run(role, '/auth/demo-login', role)}>{busy ? 'Preparing…' : label}</button>
      {error && <p role="alert" className="mt-2 text-xs text-red-600">{error}</p>}
    </>
  );
}

export function DemoBanner() {
  const { user } = useAuth();
  const { busy, error, run } = useDemo();
  if (!user?.email?.endsWith('@demo.invalid')) return null;
  const btn = 'rounded-md bg-white/15 px-2 py-1 font-semibold hover:bg-white/25 disabled:opacity-60';
  return (
      <aside className="shrink-0 flex flex-wrap items-center justify-center gap-2 bg-slate-900 p-2 text-xs text-white">
        <span>{error || 'Demo Mode — Explore using fictional data.'}</span>
        <select aria-label="Switch Demo Role" className={btn + ' text-white [&>option]:text-black'} disabled={!!busy} value={user.role}
          onChange={(e) => run('switch', '/auth/demo-login', e.target.value)}>
          {ROLES.map(([role, title]) => <option key={role} value={role}>{title}</option>)}
        </select>
        <button className={btn} disabled={!!busy} onClick={() => window.confirm('Reset all demo data?') && run('reset', '/auth/demo-reset', user.role)}>
          {busy === 'reset' ? 'Resetting…' : 'Reset Demo'}
        </button>
        <button className={btn} disabled={!!busy} onClick={() => run('exit', '/auth/demo-exit')}>Exit Demo</button>
      </aside>
  );
}
