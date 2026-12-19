import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Radio, Plus, UserCheck, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import { CreateActionSheet } from './CreateActionSheet.js';

export const MobileBottomNav: React.FC = () => {
  const location = useLocation();
  const { user, isAuthenticated } = useAuth();
  const [showCreateSheet, setShowCreateSheet] = useState(false);
  const path = location.pathname;

  const profilePath = !isAuthenticated
    ? '/login'
    : user?.role === 'ACADEMY_OWNER'
    ? '/academy-portal'
    : user?.role === 'COACH'
    ? '/coach-portal'
    : user?.role === 'TOURNAMENT_ORGANISER'
    ? '/organiser-portal'
    : user?.role === 'SUPER_ADMIN' || user?.role === 'SPORTS_ADMIN'
    ? '/admin'
    : '/athletes/me';

  const isProfileActive =
    path.startsWith('/athlete-portal') ||
    path.startsWith('/athletes/me') ||
    path.startsWith('/academy-portal') ||
    path.startsWith('/coach-portal') ||
    path.startsWith('/organiser-portal') ||
    path === '/login';

  return (
    <>
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-50 bg-brand-midnight/95 backdrop-blur-lg border-t border-slate-800 px-2 pt-1.5 safe-bottom-bar flex items-center justify-around shadow-[0_-8px_24px_rgba(0,0,0,0.65)]"
      >
        <Link
          to="/"
          className={`touch-target flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-xl transition-colors min-w-[56px] ${
            path === '/' ? 'text-emerald-400 bg-emerald-500/10' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Home className={`w-5 h-5 ${path === '/' ? 'stroke-[2.5]' : 'stroke-2'}`} />
          <span className="text-xs font-bold tracking-tight">Home</span>
        </Link>

        <Link
          to="/scores"
          className={`touch-target flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-xl transition-colors min-w-[56px] ${
            path.startsWith('/scores') ? 'sg-nav-active bg-[var(--sg-chip-bg)]' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Radio className={`w-5 h-5 ${path.startsWith('/scores') ? 'stroke-[2.5]' : 'stroke-2'}`} />
          <span className="text-xs font-bold tracking-tight">Scores</span>
        </Link>

        {/* Central Create Trigger */}
        <button
          type="button"
          onClick={() => setShowCreateSheet(true)}
          aria-label="Open Create Menu"
          className="flex flex-col items-center justify-center -mt-4 px-2 focus:outline-none"
        >
          <span className="w-12 h-12 rounded-2xl sg-avatar-grad text-white flex items-center justify-center shadow-lg border border-white/15 active:scale-95 transition-transform">
            <Plus className="w-6 h-6 stroke-[2.75]" />
          </span>
          <span className="text-xs font-black text-emerald-300 mt-0.5">Create</span>
        </button>

        <Link
          to="/athletes"
          className={`touch-target flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-xl transition-colors min-w-[56px] ${
            path.startsWith('/athletes') && !path.startsWith('/athletes/me')
              ? 'sg-nav-active bg-[var(--sg-chip-bg)]'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <UserCheck
            className={`w-5 h-5 ${
              path.startsWith('/athletes') && !path.startsWith('/athletes/me') ? 'stroke-[2.5]' : 'stroke-2'
            }`}
          />
          <span className="text-xs font-bold tracking-tight">Athletes</span>
        </Link>

        <Link
          to={profilePath}
          className={`touch-target flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-xl transition-colors min-w-[56px] ${
            isProfileActive ? 'sg-nav-active bg-[var(--sg-chip-bg)]' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <User className={`w-5 h-5 ${isProfileActive ? 'stroke-[2.5]' : 'stroke-2'}`} />
          <span className="text-xs font-bold tracking-tight">
            {isAuthenticated ? 'Profile' : 'Sign In'}
          </span>
        </Link>
      </nav>

      <CreateActionSheet isOpen={showCreateSheet} onClose={() => setShowCreateSheet(false)} />
    </>
  );
};
