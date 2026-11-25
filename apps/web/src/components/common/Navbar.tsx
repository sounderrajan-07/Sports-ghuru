import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Trophy,
  Newspaper,
  Radio,
  Calendar,
  Search,
  Shield,
  Menu,
  X,
  PlusCircle,
  LayoutDashboard,
  LogOut,
  Flame,
  SlidersHorizontal,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import { PersonalizeModal } from './PersonalizeModal.js';

export const Navbar: React.FC = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showPersonalize, setShowPersonalize] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-50 w-full overflow-x-clip bg-slate-900/95 backdrop-blur-md border-b border-slate-800 text-white shadow-xl">
      {/* Main Bar */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-2 h-16 sm:h-20">
          {/* Logo Brand */}
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-tr from-blue-600 via-emerald-400 to-amber-400 p-0.5 flex items-center justify-center shadow-lg shadow-blue-500/20 group-hover:scale-105 transition-transform">
              <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                <Trophy className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-400" />
              </div>
            </div>
            <div>
              <span className="text-lg sm:text-xl xl:text-2xl font-black tracking-tight text-white flex items-center gap-0.5 whitespace-nowrap">
                SPORTS<span className="text-emerald-400">GHURU</span>
              </span>
              <span className="hidden sm:block text-[9px] xl:text-[10px] uppercase font-extrabold tracking-widest text-blue-400 -mt-0.5 whitespace-nowrap">
                News • Live Scores • Events
              </span>
            </div>
          </Link>

          {/* Desktop Nav Links */}
          <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1 min-w-0">
            <Link
              to="/news"
              className="px-2 xl:px-2.5 py-2 text-xs xl:text-[13px] font-bold text-slate-200 hover:text-white hover:bg-slate-800/80 rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap"
            >
              <Newspaper className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              News
            </Link>

            <Link
              to="/scores"
              className="px-2 xl:px-2.5 py-2 text-xs xl:text-[13px] font-bold text-slate-200 hover:text-white hover:bg-slate-800/80 rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap"
            >
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
              </span>
              Scores
            </Link>

            <Link
              to="/events"
              className="px-2 xl:px-2.5 py-2 text-xs xl:text-[13px] font-bold text-slate-200 hover:text-white hover:bg-slate-800/80 rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap"
            >
              <Calendar className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              Events
            </Link>

            <Link
              to="/academies"
              className="px-2 xl:px-2.5 py-2 text-xs xl:text-[13px] font-bold text-slate-200 hover:text-white hover:bg-slate-800/80 rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5 text-teal-400 shrink-0" />
              Academies
            </Link>

            <Link
              to="/facilities"
              className="px-2 xl:px-2.5 py-2 text-xs xl:text-[13px] font-bold text-slate-200 hover:text-white hover:bg-slate-800/80 rounded-lg transition-colors whitespace-nowrap"
            >
              Turfs
            </Link>

            <Link
              to="/matches"
              className="px-2 xl:px-2.5 py-2 text-xs xl:text-[13px] font-bold text-emerald-300 hover:text-white hover:bg-slate-800/80 rounded-lg transition-colors whitespace-nowrap"
            >
              Scoring
            </Link>

            <Link
              to="/athletes"
              className="px-2 xl:px-2.5 py-2 text-xs xl:text-[13px] font-bold text-blue-300 hover:text-white hover:bg-slate-800/80 rounded-lg transition-colors whitespace-nowrap"
            >
              Athletes
            </Link>

            <Link
              to="/leaderboards"
              className="px-2 xl:px-2.5 py-2 text-xs xl:text-[13px] font-bold text-amber-300 hover:text-white hover:bg-slate-800/80 rounded-lg transition-colors whitespace-nowrap"
            >
              Leaders
            </Link>
          </nav>

          {/* Right Action Buttons */}
          <div className="hidden md:flex items-center gap-1.5 xl:gap-2 shrink-0">
            <button
              onClick={() => setShowPersonalize(true)}
              title="Personalize My Feed"
              className="p-2 text-slate-300 hover:text-emerald-400 hover:bg-slate-800 rounded-lg transition-colors border border-slate-800 shrink-0"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
            <Link
              to="/list-your-academy"
              className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400 bg-emerald-950/50 hover:bg-emerald-900/50 border border-emerald-800/50 px-2.5 py-2 rounded-lg transition-all whitespace-nowrap shrink-0"
            >
              <PlusCircle className="w-3.5 h-3.5 shrink-0" />
              List Academy
            </Link>

            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                {user?.role === 'ACADEMY_OWNER' && (
                  <Link
                    to="/academy-portal"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors shadow-sm"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    Academy Portal
                  </Link>
                )}

                {(user?.role === 'SUPER_ADMIN' || user?.role === 'SPORTS_ADMIN') && (
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white rounded-lg transition-colors shadow-sm"
                  >
                    <Shield className="w-4 h-4" />
                    Admin
                  </Link>
                )}

                <div className="flex items-center gap-2 pl-2 border-l border-slate-700">
                  <div className="text-right">
                    <p className="text-xs font-bold text-slate-200">{user?.fullName.split(' ')[0]}</p>
                    <p className="text-[10px] text-slate-400 capitalize">{user?.role.toLowerCase().replace('_', ' ')}</p>
                  </div>
                  <button
                    onClick={handleLogout}
                    title="Logout"
                    className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-3.5 py-2 text-xs font-semibold text-slate-200 hover:text-white transition-colors"
                >
                  Log In
                </Link>
                <Link
                  to="/register"
                  className="px-3.5 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors shadow-lg shadow-blue-600/20"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>

          {/* Mobile hamburger */}
          <div className="flex lg:hidden items-center gap-2">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-slate-400 hover:text-white"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Sub-bar with Sports Categories Navigation (News Ghuru / Adutha Thalaimurai style) */}
      <div className="bg-slate-950 border-t border-slate-800 px-4 sm:px-6 lg:px-8 py-2 overflow-x-auto no-scrollbar scrollbar-none">
        <div className="max-w-7xl mx-auto flex items-center gap-3 text-xs font-bold text-slate-300">
          <span className="text-slate-500 uppercase tracking-wider text-[10px] shrink-0">Categories:</span>
          <Link
            to="/news?sport=GIRLS_SPORTS"
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-pink-500/20 text-pink-300 border border-pink-500/30 hover:bg-pink-500/30 whitespace-nowrap text-xs font-black shadow-sm transition-all"
          >
            👧 Girls & Women in Sports
          </Link>
          {[
            { label: '🏏 Cricket & WPL', path: '/news?sport=Cricket' },
            { label: '⚽ Football & IWL', path: '/news?sport=Football' },
            { label: '🎋 Silambam (சிலம்பம்)', path: '/news?sport=Silambam' },
            { label: '🥊 Boxing', path: '/news?sport=Boxing' },
            { label: '🤼 Kabaddi', path: '/news?sport=Kabaddi' },
            { label: '🏸 Badminton', path: '/news?sport=Badminton' },
            { label: '🏒 Hockey', path: '/news?sport=Hockey' },
            { label: '♟️ Chess', path: '/news?sport=Chess' },
            { label: '🏃 Athletics', path: '/news?sport=Athletics' },
            { label: '⛸️ Skating', path: '/news?sport=Skating' },
            { label: '🏀 Basketball', path: '/news?sport=Basketball' },
            { label: '🌴 TN Grassroots', path: '/news?category=GRASSROOTS' },
            { label: '🔴 Breaking News', path: '/news?category=BREAKING' },
          ].map((cat) => (
            <Link
              key={cat.label}
              to={cat.path}
              className="whitespace-nowrap hover:text-emerald-400 transition-colors shrink-0"
            >
              {cat.label}
            </Link>
          ))}
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-slate-950 border-t border-slate-800 px-4 pt-3 pb-6 space-y-2">
          <Link
            to="/news"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 text-sm font-bold text-white hover:bg-slate-800 rounded-lg"
          >
            Sports News
          </Link>
          <Link
            to="/scores"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 text-sm font-bold text-red-400 hover:bg-slate-800 rounded-lg"
          >
            Live Match Scores
          </Link>
          <Link
            to="/events"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 text-sm font-bold text-white hover:bg-slate-800 rounded-lg"
          >
            Competitions & Events
          </Link>
          <Link
            to="/academies"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 text-sm font-bold text-white hover:bg-slate-800 rounded-lg"
          >
            Academies & Free Trials
          </Link>
          <Link
            to="/facilities"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 text-sm font-bold text-white hover:bg-slate-800 rounded-lg"
          >
            Turfs & Grounds
          </Link>
          <Link
            to="/matches"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 text-sm font-bold text-emerald-400 hover:bg-slate-800 rounded-lg"
          >
            🏆 Match Scoring & Teams
          </Link>
          <Link
            to="/athletes"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 text-sm font-bold text-blue-400 hover:bg-slate-800 rounded-lg"
          >
            👤 Athletes & Performance Stats
          </Link>
          <Link
            to="/leaderboards"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 text-sm font-bold text-amber-400 hover:bg-slate-800 rounded-lg"
          >
            🥇 Leaderboards & Player of the Week
          </Link>
          <button
            onClick={() => {
              setMobileMenuOpen(false);
              setShowPersonalize(true);
            }}
            className="w-full text-left px-3 py-2.5 text-sm font-bold text-slate-200 hover:bg-slate-800 rounded-lg flex items-center gap-2"
          >
            <SlidersHorizontal className="w-4 h-4 text-emerald-400" /> Personalize Area & Sports
          </button>
          {isAuthenticated && (
            <Link
              to="/athlete-portal"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2.5 text-sm font-bold text-amber-400 hover:bg-slate-800 rounded-lg"
            >
              📊 My Athlete Dashboard
            </Link>
          )}

          <div className="pt-4 border-t border-slate-800">
            {isAuthenticated ? (
              <div className="space-y-2">
                {user?.role === 'ACADEMY_OWNER' && (
                  <Link
                    to="/academy-portal"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block w-full text-center py-2 bg-blue-600 text-white font-bold rounded-lg text-xs"
                  >
                    Academy Portal
                  </Link>
                )}
                {(user?.role === 'SUPER_ADMIN' || user?.role === 'SPORTS_ADMIN') && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block w-full text-center py-2 bg-amber-600 text-white font-bold rounded-lg text-xs"
                  >
                    Admin Console
                  </Link>
                )}
                <button
                  onClick={() => {
                    handleLogout();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full text-center py-2 text-red-400 font-bold text-xs"
                >
                  Log Out
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 text-center py-2 border border-slate-700 text-white font-bold rounded-lg text-xs"
                >
                  Log In
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 text-center py-2 bg-blue-600 text-white font-bold rounded-lg text-xs"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      <PersonalizeModal isOpen={showPersonalize} onClose={() => setShowPersonalize(false)} />
    </header>
  );
};
