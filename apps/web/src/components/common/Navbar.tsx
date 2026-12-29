import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api.js';
import {
  Trophy,
  Newspaper,
  Calendar,
  Search,
  Menu,
  X,
  PlusCircle,
  Plus,
  User,
  Home,
  SlidersHorizontal,
  ChevronDown,
  Medal,
  Tent,
  GraduationCap,
  ClipboardList,
  Gauge,
  Building2,
  MapPin,
  BarChart3,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.js';
import { PersonalizeModal } from './PersonalizeModal.js';
import { NotificationBell } from './NotificationBell.js';
import { CreateActionSheet } from './CreateActionSheet.js';
import { UserDrawer } from './UserDrawer.js';
import { ThemeToggle } from './ThemeToggle.js';
import { GhuruEyeMark } from './GhuruEyeLogo.js';

function getPageContextLabel(pathname: string): string {
  if (pathname === '/') return 'Home';
  if (pathname.startsWith('/scores')) return 'Live Scores';
  if (pathname.startsWith('/matches')) return 'Match Center';
  if (pathname.startsWith('/teams')) return 'Teams';
  if (pathname.startsWith('/athletes')) return 'Athletes';
  if (pathname.startsWith('/leaderboards')) return 'Leaderboards';
  if (pathname.startsWith('/academies')) return 'Academies';
  if (pathname.startsWith('/tournaments') || pathname.startsWith('/organiser-portal')) return 'Tournaments';
  if (pathname.startsWith('/coaches') || pathname.startsWith('/coach-portal')) return 'Coaches';
  if (pathname.startsWith('/academy-portal')) return 'Academy Portal';
  if (pathname.startsWith('/courses')) return 'Courses';
  if (pathname.startsWith('/news')) return 'Sports News';
  if (pathname.startsWith('/events')) return 'Events';
  if (pathname.startsWith('/facilities')) return 'Turfs';
  if (pathname.startsWith('/notifications')) return 'Alerts';
  return 'Multi-Sport Hub';
}

interface NavItem {
  to: string;
  label: string;
  Icon?: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  iconClass: string;
  accent: string;
  tier?: 'xl';
  liveDot?: boolean;
  match: (pathname: string) => boolean;
}

const PRIMARY_NAV: NavItem[] = [
  { to: '/', label: 'Home', Icon: Home, iconClass: '', accent: '', match: (p) => p === '/' },
  { to: '/scores', label: 'Live Scores', liveDot: true, iconClass: '', accent: '', match: (p) => p.startsWith('/scores') },
  { to: '/matches', label: 'Scoring', iconClass: '', accent: '', match: (p) => p.startsWith('/matches') },
  { to: '/athletes', label: 'Athletes', iconClass: '', accent: '', match: (p) => p.startsWith('/athletes') },
  { to: '/academies', label: 'Academies', Icon: Search, iconClass: '', accent: '', tier: 'xl', match: (p) => p.startsWith('/academies') },
];

const MORE_NAV: NavItem[] = [
  { to: '/news', label: 'Sports News', Icon: Newspaper, iconClass: '', accent: '', match: (p) => p.startsWith('/news') },
  { to: '/events', label: 'Events & Trials', Icon: Calendar, iconClass: '', accent: '', match: (p) => p.startsWith('/events') },
  { to: '/leaderboards', label: 'Athlete Leaderboards', Icon: Medal, iconClass: '', accent: '', match: (p) => p.startsWith('/leaderboards') },
  { to: '/team-leaderboard', label: 'Team Leaderboard', Icon: Trophy, iconClass: '', accent: '', match: (p) => p.startsWith('/team-leaderboard') },
  { to: '/detailed-leaderboards', label: 'Sport Detail Leaderboards', Icon: BarChart3, iconClass: '', accent: '', match: (p) => p.startsWith('/detailed-leaderboards') },
  { to: '/tournaments', label: 'Tournaments', Icon: Trophy, iconClass: '', accent: '', match: (p) => p.startsWith('/tournaments') },
  { to: '/facilities', label: 'Turfs & Facilities', Icon: MapPin, iconClass: '', accent: '', match: (p) => p.startsWith('/facilities') },
  { to: '/coaches', label: 'Coaches', Icon: User, iconClass: '', accent: '', match: (p) => p.startsWith('/coaches') },
  { to: '/camps', label: 'Holiday Camps', Icon: Tent, iconClass: '', accent: '', match: (p) => p.startsWith('/camps') },
  { to: '/courses', label: 'Training Courses', Icon: GraduationCap, iconClass: '', accent: '', match: (p) => p.startsWith('/courses') },
  { to: '/officials', label: 'Match Officials', Icon: ClipboardList, iconClass: '', accent: '', match: (p) => p.startsWith('/officials') },
  { to: '/scorers', label: 'Hire a Scorer', Icon: Gauge, iconClass: '', accent: '', match: (p) => p.startsWith('/scorers') },
  { to: '/list-your-academy', label: 'List Your Academy', Icon: Building2, iconClass: '', accent: '', match: (p) => p === '/list-your-academy' },
];

export const Navbar: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showPersonalize, setShowPersonalize] = useState(false);
  const [showCreateSheet, setShowCreateSheet] = useState(false);
  const [showUserDrawer, setShowUserDrawer] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  const publicSettingsQuery = useQuery({
    queryKey: ['public-curation'],
    queryFn: async () => {
      const res = await api.get('/curation');
      return res.data?.success ? res.data.data : null;
    },
    staleTime: 30_000,
  });
  const generalSettings = publicSettingsQuery.data?.settings?.general;
  const customLogoUrl = generalSettings?.logoUrl || '';
  const customSiteName = generalSettings?.siteName || '';
  const customTagline = generalSettings?.tagline || 'Live Scoring • Athletes • Academies';

  const pageLabel = getPageContextLabel(location.pathname);

  useEffect(() => {
    setMobileMenuOpen(false);
    setShowMoreMenu(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!showMoreMenu) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setShowMoreMenu(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showMoreMenu]);

  return (
    <header className="sticky top-0 z-50 w-full overflow-x-clip sg-app-header backdrop-blur-md shadow-sm">
      {/* Main Bar */}
      <div className="max-w-[1600px] w-full mx-auto px-3 sm:px-6 lg:px-8 xl:px-10">
        <div className="flex items-center justify-between gap-2 h-16 sm:h-[72px] xl:h-20">
          {/* Logo Brand + Compact Mobile Context Pill */}
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <Link to="/" className="flex items-center gap-2.5 group shrink-0">
              <div className="w-8 h-8 sm:w-10 sm:h-10 xl:w-11 xl:h-11 rounded-xl sg-logo-grad p-0.5 flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform">
                <div className="w-full h-full rounded-[10px] flex items-center justify-center overflow-hidden" style={{ background: 'var(--sg-bg-main)' }}>
                  {customLogoUrl ? (
                    <img src={customLogoUrl} alt={customSiteName || 'Sports Ghuru'} className="w-full h-full object-cover" />
                  ) : (
                    <GhuruEyeMark size={30} className="w-7 h-7 sm:w-8 sm:h-8" />
                  )}
                </div>
              </div>
              <div>
                <span className="text-sm sm:text-lg xl:text-[22px] 2xl:text-2xl font-black italic tracking-tight sg-text-ink flex items-center gap-1 whitespace-nowrap">
                  {customSiteName ? (
                    customSiteName
                  ) : (
                    <>
                      <span>SPORTS</span>
                      <span className="bg-gradient-to-r from-blue-500 via-cyan-400 to-emerald-400 bg-clip-text text-transparent">
                        GHURU
                      </span>
                    </>
                  )}
                </span>
                <span className="hidden 2xl:block text-[10px] uppercase font-extrabold tracking-widest sg-muted-text -mt-0.5 whitespace-nowrap">
                  {customTagline}
                </span>
              </div>
            </Link>
            <span className="hidden min-[420px]:inline-flex lg:hidden px-2 py-0.5 rounded-full sg-chip-neutral text-xs font-bold truncate max-w-[104px]">
              {pageLabel}
            </span>
          </div>

          {/* Desktop Nav — important destinations first (5 max), the rest under "More".
              Tiered by width so it can never overflow/overlap at any laptop size:
              lg: Home/Live/Scoring/Athletes + More · xl: + Academies · 2xl: roomier type/padding */}
          <nav
            aria-label="Main Desktop Navigation"
            className="hidden lg:flex flex-1 items-center justify-evenly gap-1 2xl:gap-2 min-w-0 mx-3 xl:mx-4"
          >
            {PRIMARY_NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                aria-current={item.match(location.pathname) ? 'page' : undefined}
                className={`shrink-0 px-3 py-2.5 text-sm xl:text-[13px] 2xl:text-sm 2xl:px-4 font-bold rounded-lg transition-colors whitespace-nowrap flex items-center gap-1.5 ${item.tier === 'xl' ? 'hidden xl:flex ' : ''} hover:bg-[var(--sg-chip-bg)] ${item.match(location.pathname) ? 'sg-nav-active' : 'sg-text-ink'}`}
              >
                {item.liveDot ? (
                  <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                  </span>
                ) : item.Icon ? (
                  <item.Icon className={`w-3.5 h-3.5 shrink-0 ${item.iconClass}`} aria-hidden="true" />
                ) : null}
                {item.label}
              </Link>
            ))}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setShowMoreMenu((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={showMoreMenu}
                className={`touch-target px-3 py-2.5 text-sm xl:text-[13px] 2xl:text-sm font-bold rounded-lg transition-colors whitespace-nowrap flex items-center gap-1.5 hover:bg-[var(--sg-chip-bg)] ${showMoreMenu ? 'sg-nav-active' : 'sg-text-ink'}`}
              >
                More
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showMoreMenu ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
              {showMoreMenu && (
                <>
                  <div className="fixed inset-0 z-[64] cursor-default" onClick={() => setShowMoreMenu(false)} aria-hidden="true" />
                  <div
                    role="menu"
                    aria-label="More navigation"
                    className="animate-modal-spring absolute right-0 top-full mt-2 z-[70] w-72 max-w-[calc(100vw-2rem)] rounded-2xl bg-brand-card border border-slate-700/80 shadow-2xl overflow-hidden p-2"
                    style={{ transformOrigin: 'top right' }}
                  >
                    {MORE_NAV.map((item) => {
                      const Icon = item.Icon;
                      if (!Icon) return null;
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          role="menuitem"
                          aria-current={item.match(location.pathname) ? 'page' : undefined}
                          onClick={() => setShowMoreMenu(false)}
                          className="touch-target flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold sg-text-ink hover:bg-[var(--sg-chip-bg)] transition-colors"
                        >
                          <Icon className={`w-4 h-4 shrink-0 ${item.iconClass}`} aria-hidden="true" />
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </nav>

          {/* Desktop Right Controls */}
          <div className="hidden lg:flex items-center gap-2 xl:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle Menu"
              aria-expanded={mobileMenuOpen}
              className="touch-target xl:hidden flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-slate-800"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <ThemeToggle className="hidden xl:flex" />
            <NotificationBell />

            <button
              type="button"
              onClick={() => setShowCreateSheet(true)}
              className="touch-target sg-btn-primary hidden xl:inline-flex shadow-sm whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" /> Create
            </button>

            <Link
              to="/list-your-academy"
              className="touch-target hidden 2xl:inline-flex items-center gap-1 text-xs font-bold sg-primary-text sg-chip-neutral px-2.5 py-2 rounded-xl transition-all whitespace-nowrap shrink-0"
            >
              <PlusCircle className="w-3.5 h-3.5 shrink-0" />
              List Academy
            </Link>

            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => setShowUserDrawer(true)}
                className="touch-target h-11 pl-2 pr-3.5 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700 flex items-center gap-2 transition-colors"
                title="Open Account Navigation"
              >
                <span className="w-7 h-7 rounded-lg sg-avatar-grad text-white font-black text-xs flex items-center justify-center">
                  {(user?.fullName || 'SG').slice(0, 1).toUpperCase()}
                </span>
                <div className="hidden min-[1680px]:block text-left leading-tight">
                  <div className="text-xs font-bold text-white max-w-[90px] truncate">
                    {user?.fullName?.split(' ')[0] || 'Account'}
                  </div>
                  <div className="text-xs text-emerald-400 font-semibold">
                    {user?.role === 'PARENT' ? 'Athlete' : String(user?.role || '').toLowerCase().replace('_', ' ')}
                  </div>
                </div>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <Link
                  to="/login"
                  className="touch-target px-3 py-2 text-xs font-bold text-slate-200 hover:text-white hidden xl:inline-flex items-center"
                >
                  Log In
                </Link>
                <Link
                  to="/register"
                  className="touch-target px-3.5 py-2 text-xs font-black bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl inline-flex items-center"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Compact Header Actions (< lg) */}
          <div className="flex lg:hidden items-center gap-1 sm:gap-1.5 shrink-0">
            <ThemeToggle className="hidden min-[400px]:flex" />
            <NotificationBell />
            <button
              type="button"
              onClick={() => setShowUserDrawer(true)}
              aria-label="Open Profile Menu"
              className="touch-target flex items-center justify-center rounded-xl bg-slate-900 border border-slate-800 text-slate-200 hover:text-white"
            >
              {isAuthenticated ? (
                <span className="w-7 h-7 rounded-lg sg-avatar-grad text-white font-black text-xs flex items-center justify-center">
                  {(user?.fullName || 'S').slice(0, 1).toUpperCase()}
                </span>
              ) : (
                <User className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle Menu"
              aria-expanded={mobileMenuOpen}
              className="touch-target flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-slate-800"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Sub-bar with Sports Categories */}
      {/* Sports shortcut strip: desktop/tablet only — on phones it pushed
          content ~180px down the viewport under ticker + header. */}
      <div className="hidden md:block border-t border-[var(--border)] px-3 sm:px-6 lg:px-8 xl:px-10 py-2 overflow-x-auto no-scrollbar" style={{ background: 'var(--sg-sports-row-bg)' }}>
        <div className="max-w-[1600px] mx-auto flex items-center gap-3 xl:gap-6 text-[13px] font-semibold">
          <span className="sg-muted-text uppercase tracking-wider text-xs shrink-0">Sports:</span>
          <Link
            to="/news?sport=GIRLS_SPORTS"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full sg-women-chip hover:opacity-85 whitespace-nowrap text-xs font-bold shadow-sm transition-all min-h-[32px]"
          >
            Women &amp; Girls Sports
          </Link>
          {[
            { label: 'Cricket', path: '/scores?sport=Cricket' },
            { label: 'Football', path: '/scores?sport=Football' },
            { label: 'Basketball', path: '/scores?sport=Basketball' },
            { label: 'Volleyball', path: '/scores?sport=Volleyball' },
            { label: 'Kabaddi', path: '/scores?sport=Kabaddi' },
            { label: 'Badminton', path: '/scores?sport=Badminton' },
            { label: 'Tennis', path: '/scores?sport=Tennis' },
            { label: 'Silambam', path: '/news?sport=Silambam' },
            { label: 'Sports News', path: '/news' },
          ].map((cat) => (
            <Link
              key={cat.label}
              to={cat.path}
              className="whitespace-nowrap sg-text-ink hover:text-[var(--primary)] transition-colors shrink-0 py-1"
            >
              {cat.label}
            </Link>
          ))}
        </div>
      </div>

      {/* Secondary Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden border-t border-[var(--border)] px-4 pt-3 pb-6 space-y-1.5 max-h-[75vh] overflow-y-auto md:w-[380px] md:ml-auto md:border-l md:shadow-2xl" style={{ background: 'var(--sg-header-bg)' }}>
          {[
            { label: 'Match Center & Live Scoring', to: '/matches', accent: 'sg-text-ink' },
            { label: 'Sports News & Updates', to: '/news', accent: 'sg-text-ink' },
            { label: 'Tournaments & Cups', to: '/tournaments', accent: 'sg-text-ink' },
            { label: 'Competitions & Events', to: '/events', accent: 'sg-text-ink' },
            { label: 'Academies & Free Trials', to: '/academies', accent: 'sg-text-ink' },
            { label: 'Certified Coaches', to: '/coaches', accent: 'sg-text-ink' },
            { label: 'Turfs & Facilities', to: '/facilities', accent: 'sg-text-ink' },
            { label: 'Holiday Camps', to: '/camps', accent: 'sg-text-ink' },
            { label: 'Leaderboards', to: '/leaderboards', accent: 'sg-text-ink' },
            { label: 'Home', to: '/', accent: 'sg-text-ink' },
            { label: 'Live Score Center', to: '/scores', accent: 'sg-text-ink' },
            { label: 'Athletes', to: '/athletes', accent: 'sg-text-ink' },
            { label: 'Player Comparison Studio', to: '/athletes/compare', accent: 'sg-text-ink' },
            { label: 'List Your Academy', to: '/list-your-academy', accent: 'sg-text-ink' },
          ].map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className={`touch-target flex items-center px-3 py-2.5 text-sm font-bold ${item.accent} hover:bg-[var(--sg-chip-bg)] rounded-xl`}
            >
              {item.label}
            </Link>
          ))}

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setShowCreateSheet(true);
            }}
            className="touch-target sg-btn-primary w-full justify-start"
          >
            <Plus className="w-4 h-4" /> Create Match, Team, Tournament…
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setShowPersonalize(true);
            }}
            className="touch-target w-full text-left px-3 py-2.5 text-sm font-bold sg-text-ink hover:bg-[var(--sg-chip-bg)] rounded-xl flex items-center gap-2"
          >
            <SlidersHorizontal className="w-4 h-4 sg-primary-text" /> Personalize Area &amp; Sports
          </button>
        </div>
      )}

      <PersonalizeModal isOpen={showPersonalize} onClose={() => setShowPersonalize(false)} />
      <CreateActionSheet isOpen={showCreateSheet} onClose={() => setShowCreateSheet(false)} placement="dropdown" />
      <UserDrawer
        isOpen={showUserDrawer}
        onClose={() => setShowUserDrawer(false)}
        onOpenSettings={() => setShowPersonalize(true)}
      />
    </header>
  );
};
