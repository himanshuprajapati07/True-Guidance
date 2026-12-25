import React from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, Users, UserCheck, FolderKanban } from 'lucide-react';
import { ThemeToggle } from './Theme';

export default function AuthShell({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen bg-slate-50 lg:grid-cols-[2fr_3fr]">
      <aside className="hidden flex-col justify-center gap-6 bg-gradient-to-br from-navy-800 to-navy-950 p-10 text-white lg:sticky lg:top-0 lg:flex lg:h-screen">
        <GraduationCap className="float h-16 w-16 text-sky-300" />
        <p className="text-3xl font-extrabold leading-tight">Connect. Collaborate. Build Your Future.</p>
        {[[Users, 'Network with students, faculty and alumni'], [UserCheck, 'Request and offer mentorship'], [FolderKanban, 'Work together on projects and resources']].map(([Icon, text]) => (
          <p key={text} className="flex items-center gap-3 text-sm text-slate-200"><Icon className="h-5 w-5 text-sky-300" />{text}</p>
        ))}
      </aside>
      <div className="min-w-0 pb-10">
        <nav aria-label="Account" className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm font-semibold text-slate-600">
          <Link to="/" className="flex items-center gap-2 font-extrabold text-slate-900"><GraduationCap className="h-6 w-6 text-sky-600" />True Guidance</Link>
          <div className="flex items-center gap-3">
            <Link to="/">Home</Link><Link to="/login">Log In</Link><Link to="/register">Register</Link><ThemeToggle />
          </div>
        </nav>
        <main className="fade-up pt-6">
          <header className="px-4 text-center">
            <h1 className="text-2xl font-extrabold text-slate-900">{title}</h1>
            <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
          </header>
          {children}
        </main>
      </div>
    </div>
  );
}
