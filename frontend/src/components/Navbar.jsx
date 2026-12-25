import React from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, ArrowRight } from 'lucide-react';

export const Navbar = () => {
  const handleLogoClick = (e) => {
    // Logo clicking always returns/reloads to '/' from any page in the app
    if (window.location.pathname === '/') {
      window.location.reload();
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-100 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between py-4">
        {/* Logo */}
        <Link
          to="/"
          onClick={handleLogoClick}
          className="flex items-center gap-3 group focus:outline-none"
        >
          <div className="w-10 h-10 rounded-xl bg-navy-800 text-white flex items-center justify-center shadow-md group-hover:bg-navy-700 transition-colors">
            <GraduationCap className="w-6 h-6 text-sky-300" />
          </div>
          <div>
            <span className="text-xl font-extrabold tracking-tight text-navy-800">
              True <span className="text-sky-600">Guidance</span>
            </span>
            <span className="block text-[10px] uppercase tracking-wider font-semibold text-slate-400">
              GLS University
            </span>
          </div>
        </Link>

        {/* Action buttons */}
        <div className="flex items-center gap-3 sm:gap-4">
          <Link
            to="/login"
            className="px-4 py-2 text-sm font-semibold text-navy-800 hover:text-sky-600 transition-colors"
          >
            Log In
          </Link>
          <Link
            to="/register"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-xl bg-navy-800 text-white hover:bg-navy-900 shadow-sm hover:shadow transition-all"
          >
            <span>Get Started</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
