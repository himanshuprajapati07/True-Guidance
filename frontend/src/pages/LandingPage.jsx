import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, Menu, X, Users, UserCheck, MessageSquare, FolderKanban, BookOpen, ShieldCheck } from 'lucide-react';
import { ThemeToggle } from '../components/Theme';
import { DemoButton } from '../components/Demo';
import { WhoIsItFor, HowItWorks } from '../components/Audience';

const NAV = [['home', 'Home'], ['about', 'About'], ['features', 'Features'], ['community', 'Who It’s For'], ['how', 'How It Works'], ['faq', 'FAQ']];
const FEATURES = [
  [Users, 'Academic networking', 'Connect with students, faculty and alumni.'],
  [UserCheck, 'Mentorship', 'Request guidance and manage mentorship requests.'],
  [MessageSquare, 'Real-time messaging', 'Chat with your accepted connections and mentors.'],
  [FolderKanban, 'Collaborative projects', 'Start or join projects and follow their progress.'],
  [BookOpen, 'Academic resources', 'Share and download notes and documents.'],
  [ShieldCheck, 'Secure administration', 'Admin approval, role-based access and reports.'],
];
const FAQ = [
  ['How do I register?', 'Choose Get Started and fill in the details for your role. Students upload a college ID card.'],
  ['Is approval required?', 'Yes. An administrator approves new accounts before they can log in.'],
  ['Can I try it without an account?', 'Yes. Pick a demo role with Explore Demo. Demo data is fictional and temporary.'],
  ['Which roles are supported?', 'Student, Faculty, Alumni and Admin.'],
  ['How is data protected?', 'Passwords are stored hashed, access depends on your role, and demo sessions are kept apart from real accounts.'],
];
const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-md';
const cta = 'rounded-xl px-5 py-3 text-sm font-bold transition hover:-translate-y-0.5 active:translate-y-0';

const Section = ({ id, title, children }) => (
  <section id={id} className="reveal mx-auto max-w-6xl scroll-mt-20 px-4 py-14">
    <h2 className="mb-6 text-2xl font-extrabold text-slate-900">{title}</h2>
    {children}
  </section>
);

export default function LandingPage() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('home');

  useEffect(() => {
    if (!window.IntersectionObserver) return undefined;
    const spy = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setActive(e.target.id)), { rootMargin: '-40% 0px -55% 0px' });
    const show = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add('in')));
    NAV.forEach(([id]) => { const el = document.getElementById(id); if (el) spy.observe(el); });
    document.querySelectorAll('.reveal').forEach((el) => show.observe(el));
    return () => { spy.disconnect(); show.disconnect(); };
  }, []);

  const links = NAV.map(([id, label]) => (
    <a key={id} href={`#${id}`} onClick={() => setOpen(false)}
      className={`border-b-2 py-1 text-sm font-semibold ${active === id ? 'border-sky-500 text-sky-600' : 'border-transparent text-slate-600 hover:text-sky-600'}`}>{label}</a>
  ));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-700">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <a href="#home" className="flex items-center gap-2 font-extrabold text-slate-900">
            <GraduationCap className="h-7 w-7 text-sky-600" />
            <span className="leading-tight">True Guidance<span className="block text-[10px] font-semibold text-slate-500">GLS University</span></span>
          </a>
          <nav aria-label="Main" className="hidden gap-5 lg:flex">{links}</nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {/* <DemoButton className="rounded-lg bg-sky-600 px-3 py-2 text-xs font-bold text-white">Demo</DemoButton> */}
            <Link to="/login" className="hidden text-sm font-semibold sm:block">Log In</Link>
            <Link to="/register" className="hidden rounded-lg bg-navy-800 px-3 py-2 text-sm font-bold text-white sm:block">Get Started</Link>
            <button type="button" className="p-2 lg:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {open && (
          <nav aria-label="Mobile" className="flex flex-col items-start gap-3 border-t border-slate-200 bg-white p-4 lg:hidden">
            {links}
            <Link to="/login" className="text-sm font-semibold">Log In</Link>
            <Link to="/register" className="text-sm font-semibold">Get Started</Link>
          </nav>
        )}
      </header>

      <section id="home" className="hero scroll-mt-20">
        <div className="fade-up mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 lg:grid-cols-2">
          <div>
            <h1 className="text-4xl font-extrabold leading-tight text-slate-900 sm:text-5xl">Connect. Collaborate. <span className="bg-gradient-to-r from-sky-500 to-blue-600 bg-clip-text text-transparent">Build Your Future.</span></h1>
            <p className="mt-4 max-w-md">One connected ecosystem for students, faculty and alumni to learn, grow and achieve more together.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <DemoButton className={`${cta} bg-sky-600 text-white shadow-lg`} />
              <Link to="/register" className={`${cta} border border-slate-300 bg-white text-slate-800`}>Get Started</Link>
            </div>
            <p className="mt-4 flex items-center gap-2 text-xs text-slate-500"><ShieldCheck className="h-4 w-4" /> Admin-approved accounts and role-based access</p>
          </div>
          <div className="float rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <p className="mb-3 text-xs font-semibold text-slate-500">Illustrative preview</p>
            {FEATURES.slice(1, 4).map(([Icon, title, text]) => (
              <div key={title} className="mb-2 flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                <Icon className="h-5 w-5 text-sky-600" />
                <div><p className="text-sm font-bold text-slate-900">{title}</p><p className="text-xs text-slate-500">{text}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Section id="about" title="About">
        <p className="max-w-3xl">True Guidance is an academic collaboration and professional networking platform. Our mission is to make guidance easy to reach; our vision is a campus community where students, faculty and alumni keep learning from one another.</p>
      </Section>
      <Section id="features" title="Features">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(([Icon, title, text]) => (
            <article key={title} className={card}><Icon className="h-6 w-6 text-sky-600" /><h3 className="mt-3 font-bold text-slate-900">{title}</h3><p className="mt-1 text-sm">{text}</p></article>
          ))}
        </div>
      </Section>
      <Section id="community" title="Who Is It For?"><WhoIsItFor /></Section>
      <Section id="how" title="How It Works"><HowItWorks /></Section>
      <Section id="faq" title="FAQ">
        {FAQ.map(([q, a]) => (
          <details key={q} className="mb-2 rounded-xl border border-slate-200 bg-white p-4"><summary className="cursor-pointer font-bold text-slate-900">{q}</summary><p className="mt-2 text-sm">{a}</p></details>
        ))}
      </Section>

      <section className="reveal mx-auto max-w-6xl px-4 pb-14 text-center">
        <h2 className="mb-4 text-2xl font-extrabold text-slate-900">Ready to join the community?</h2>
        <div className="flex flex-wrap justify-center gap-3">
          <DemoButton className={`${cta} bg-sky-600 text-white`} />
          <Link to="/register" className={`${cta} border border-slate-300 bg-white text-slate-800`}>Create Account</Link>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 text-sm sm:grid-cols-3">
          <div className="flex flex-col items-start gap-2"><b className="text-slate-900">Platform</b><a href="#about">About</a><a href="#features">Features</a><a href="#community">Who It’s For</a><DemoButton /></div>
          <div className="flex flex-col items-start gap-2"><b className="text-slate-900">Resources</b><a href="#how">How It Works</a><a href="#faq">FAQ and Help</a></div>
          <div className="flex flex-col items-start gap-2">
            <b className="text-slate-900">Developer</b><span>Designed &amp; Developed by Himanshu Prajapati</span><span>MCA, GLS University</span>
            <a href="https://github.com/himanshuprajapati07" target="_blank" rel="noreferrer">GitHub</a>
            <a href="https://www.linkedin.com/in/himanshu-prajapati-a45018360/" target="_blank" rel="noreferrer">LinkedIn</a>
          </div>
        </div>
        <p className="pb-6 text-center text-xs text-slate-500">© {new Date().getFullYear()} True Guidance — Academic Project.</p>
      </footer>
    </div>
  );
}
