import React from 'react';
import { GraduationCap, BookOpen, Briefcase, Check, ArrowDown, ShieldCheck } from 'lucide-react';
import { RoleDemoButton } from './Demo';

const PEOPLE = [
  { role: 'student', name: 'Student', Icon: GraduationCap, tone: 'from-sky-500 to-blue-600', text: 'Learn, find guidance and build skills.',
    perks: ['Connect with faculty and alumni', 'Request mentorship', 'Join academic projects', 'Access learning resources'],
    steps: ['Create your profile', 'Get admin approval', 'Discover mentors', 'Request guidance', 'Join projects'] },
  { role: 'faculty', name: 'Faculty', Icon: BookOpen, tone: 'from-emerald-500 to-teal-600', text: 'Guide students and share knowledge.',
    perks: ['Mentor and guide students', 'Share academic resources', 'Collaborate on projects', 'Manage mentorship requests'],
    steps: ['Create your profile', 'Get admin approval', 'Connect with students', 'Review mentorship requests', 'Share knowledge'] },
  { role: 'alumni', name: 'Alumni', Icon: Briefcase, tone: 'from-violet-500 to-indigo-600', text: 'Give back with real-world experience.',
    perks: ['Provide career guidance', 'Mentor aspiring professionals', 'Share industry experience', 'Build professional networks'],
    steps: ['Create a professional profile', 'Get admin approval', 'Connect with students', 'Offer mentorship', 'Grow your network'] },
];
const box = 'rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-900';
const Link_ = () => <ArrowDown aria-hidden="true" className="mx-auto my-2 h-5 w-5 animate-bounce text-sky-500" />;
const delay = (i) => ({ transitionDelay: `${i * 120}ms` });

export function WhoIsItFor() {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {PEOPLE.map(({ role, name, Icon, tone, text, perks }, i) => (
        <div key={role} className="reveal" style={delay(i)}>
          <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-1 hover:border-sky-500 hover:shadow-lg">
            <div className={`flex h-24 items-center justify-center bg-gradient-to-br ${tone}`}><Icon className="h-12 w-12 text-white transition group-hover:scale-110" /></div>
            <div className="flex flex-1 flex-col p-5">
              <h3 className="text-lg font-bold text-slate-900">{name}</h3>
              <p className="mb-3 text-sm text-slate-500">{text}</p>
              <ul className="mb-4 space-y-1.5 text-sm">
                {perks.map((p) => <li key={p} className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-sky-600" />{p}</li>)}
              </ul>
              <div className="mt-auto">
                <RoleDemoButton role={role} label={`Explore ${name} Demo`} className="w-full rounded-xl bg-navy-800 py-2.5 text-sm font-bold text-white" />
              </div>
            </div>
          </article>
        </div>
      ))}
    </div>
  );
}

export function HowItWorks() {
  return (
    <>
      <div className="reveal mx-auto max-w-xl text-center">
        <div className="grid grid-cols-3 gap-2">{PEOPLE.map(({ role, name, Icon }) => <div key={role} className={box}><Icon className="mx-auto h-5 w-5 text-sky-600" />{name}</div>)}</div>
        <Link_ />
        <div className="rounded-xl bg-navy-800 p-3 font-bold text-white">True Guidance Platform</div>
        <Link_ />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{['Mentorship', 'Projects', 'Networking', 'Resources'].map((x) => <div key={x} className={box}>{x}</div>)}</div>
        <Link_ />
        <div className={box}>Academic and Professional Growth</div>
      </div>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {PEOPLE.map(({ role, name, steps }, i) => (
          <div key={role} className="reveal rounded-2xl border border-slate-200 bg-white p-5" style={delay(i)}>
            <h3 className="mb-3 font-bold text-slate-900">{name} workflow</h3>
            <ol>
              {steps.map((s, n) => (
                <li key={s} className="relative flex gap-3 pb-4 text-sm last:pb-0">
                  {n < steps.length - 1 && <span aria-hidden="true" className="absolute left-3 top-6 h-full w-px bg-sky-300" />}
                  <span className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-600 text-xs font-bold text-white">{n + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
      <p className="mt-3 flex items-center justify-center gap-2 text-xs text-slate-500"><ShieldCheck className="h-4 w-4" />An administrator approves new accounts.</p>
    </>
  );
}
