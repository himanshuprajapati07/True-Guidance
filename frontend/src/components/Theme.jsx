
import React, { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Sun, Moon, Eye, EyeOff } from 'lucide-react';

const MODES = {
  light: Moon,
  dark: Sun
};

const read = () => {
  try {
    return localStorage.getItem('tg_theme') === 'dark'
      ? 'dark'
      : 'light';
  } catch {
    return 'light';
  }
};

// Toggle directly between Light and Dark.
const dark = (m) => m === 'dark';

let revealing = false;

export function ThemeToggle({ className = '' }) {
  const [mode, setMode] = useState(read);

  useEffect(() => {
    document.documentElement.classList.toggle(
      'dark',
      mode === 'dark'
    );

    try {
      localStorage.setItem('tg_theme', mode);
    } catch {
      /* storage unavailable */
    }
  }, [mode]);

  const change = (e, to) => {
    if (revealing) return;

    const root = document.documentElement;

    const commit = () => {
      flushSync(() => setMode(to));
      root.classList.toggle('dark', dark(to));
    };

    const still = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    )?.matches;

    if (
      !document.startViewTransition ||
      still ||
      dark(to) === root.classList.contains('dark')
    ) {
      commit();
      return;
    }

    const b = e.currentTarget.getBoundingClientRect();
    const x = b.left + b.width / 2;
    const y = b.top + b.height / 2;

    root.style.setProperty('--x', `${x}px`);
    root.style.setProperty('--y', `${y}px`);

    root.style.setProperty(
      '--r',
      `${Math.hypot(
        Math.max(x, innerWidth - x),
        Math.max(y, innerHeight - y)
      )}px`
    );

    revealing = true;
    root.classList.add('vt');

    document.startViewTransition(commit).finished
      .catch(() => {})
      .finally(() => {
        root.classList.remove('vt');
        revealing = false;
      });
  };

  const Icon = MODES[mode] || Moon;
  const next = mode === 'light' ? 'dark' : 'light';

  return (
    <button
      type="button"
      onClick={(e) => change(e, next)}
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode`}
      className={`rounded-lg p-2 text-slate-600 hover:bg-slate-100 ${className}`}
    >
      <Icon key={mode} className="icon-in h-5 w-5" />
    </button>
  );
}

export function PasswordInput(props) {
  const [show, setShow] = useState(false);
  const Icon = show ? EyeOff : Eye;

  return (
    <div className="relative w-full">
      <input {...props} type={show ? 'text' : 'password'} />

      <button
        type="button"
        onClick={() => setShow(!show)}
        aria-label={show ? 'Hide password' : 'Show password'}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
      >
        <Icon className="h-4 w-4" />
      </button>
    </div>
  );
}
