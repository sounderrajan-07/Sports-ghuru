import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Award,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  FileText,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  Megaphone,
  Radio,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { api } from '../../lib/api.js';
import { ThemeToggle } from '../../components/common/ThemeToggle.js';
import { ConceptCSpeedBallLogo } from './ConceptCSpeedBallLogo.js';

export type AdminSectionId =
  | 'overview'
  | 'growth-trust'
  | 'news'
  | 'media'
  | 'banners'
  | 'scores'
  | 'tournaments'
  | 'events'
  | 'verification'
  | 'users'
  | 'academies'
  | 'coaches'
  | 'officials'
  | 'programs'
  | 'athletes'
  | 'trials'
  | 'settings'
  | 'roles'
  | 'audit-logs';

export interface AdminNavItem {
  id: AdminSectionId;
  label: string;
  count?: number;
  icon: React.FC<{ className?: string }>;
}

export interface AdminNavGroup {
  title: string;
  items: AdminNavItem[];
}

interface AdminShellProps {
  activeSection: AdminSectionId;
  onSelectSection: (section: AdminSectionId) => void;
  counts: Partial<Record<AdminSectionId, number>>;
  userFullName?: string;
  userRole?: string;
  onRefresh: () => void;
  onLogout: () => Promise<void>;
  children: React.ReactNode;
}

export const AdminShell: React.FC<AdminShellProps> = ({
  activeSection,
  onSelectSection,
  counts,
  userFullName,
  userRole,
  onRefresh,
  onLogout,
  children,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{
    users: any[];
    tournaments: any[];
    articles: any[];
    academies: any[];
  } | null>(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults(null);
      return;
    }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.get(`/admin/search?q=${encodeURIComponent(q)}`);
        if (res.data?.success) setSearchResults(res.data.data);
      } catch {
        // ignore transient search errors
      } finally {
        setSearching(false);
      }
    }, 220);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const allNavGroups: AdminNavGroup[] = [
    {
      title: 'Overview',
      items: [
        { id: 'overview', label: 'Command Centre', icon: LayoutDashboard },
        { id: 'growth-trust', label: 'Growth & Trust', icon: ShieldAlert },
      ],
    },
    {
      title: 'Content',
      items: [
        { id: 'news', label: 'Articles & News', count: counts.news, icon: FileText },
        { id: 'media', label: 'Media Library', icon: ImageIcon },
        { id: 'banners', label: 'Homepage & Banners', icon: Megaphone },
      ],
    },
    {
      title: 'Sports',
      items: [
        { id: 'scores', label: 'Live Matches', count: counts.scores, icon: Radio },
        { id: 'tournaments', label: 'Tournaments', count: counts.tournaments, icon: Trophy },
        { id: 'events', label: 'Competitions', count: counts.events, icon: Award },
        { id: 'verification', label: 'Results & Verify', count: counts.verification, icon: CheckCircle2 },
      ],
    },
    {
      title: 'People',
      items: [
        { id: 'users', label: 'Users', count: counts.users, icon: Users },
        { id: 'academies', label: 'Academies', count: counts.academies, icon: Building2 },
        { id: 'coaches', label: 'Coaches', count: counts.coaches, icon: GraduationCap },
        { id: 'officials', label: 'Officials & Scorers', icon: ShieldCheck },
        { id: 'programs', label: 'Camps, Courses & Venues', icon: Building2 },
        { id: 'athletes', label: 'Athletes & Claims', count: counts.athletes, icon: UserCheck },
        { id: 'trials', label: 'Trial Bookings', count: counts.trials, icon: CalendarCheck },
      ],
    },
    {
      title: 'System',
      items: [
        { id: 'settings', label: 'Settings', icon: Settings },
        { id: 'roles', label: 'Roles & RBAC', icon: Shield },
        { id: 'audit-logs', label: 'Audit Logs', icon: ClipboardList },
      ],
    },
  ];

  const navGroups: AdminNavGroup[] =
    userRole === 'EDITOR'
      ? [{ title: 'Content', items: [{ id: 'news', label: 'Articles & News', count: counts.news, icon: FileText }] }]
      : userRole === 'MODERATOR'
        ? [
            { title: 'Overview', items: [{ id: 'overview', label: 'Command Centre', icon: LayoutDashboard }] },
            { title: 'Moderation', items: [{ id: 'verification', label: 'Queues & Verify', count: counts.verification, icon: CheckCircle2 }] },
          ]
        : allNavGroups;

  const hasSearchHits =
    searchResults &&
    (searchResults.users.length > 0 ||
      searchResults.tournaments.length > 0 ||
      searchResults.articles.length > 0 ||
      searchResults.academies.length > 0);

  const renderSidebarLinks = (onPick?: () => void) => (
    <nav className="space-y-5 px-3 py-4" aria-label="Admin Navigation">
      {navGroups.map((group) => (
        <div key={group.title}>
          <div className="px-3 mb-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400">
            {group.title}
          </div>
          <div className="space-y-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectSection(item.id);
                    onPick?.();
                  }}
                  className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
                    active
                      ? 'bg-[#064E3B] text-white border border-[#10B981]/50 shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#A3E635]' : 'text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                        active ? 'bg-[#10B981]/25 text-[#A3E635]' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#060B19] text-slate-100 flex flex-col lg:flex-row pb-20 lg:pb-0">
      {/* Desktop Grouped Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-slate-900/95 border-r border-slate-800 sticky top-0 h-screen overflow-y-auto">
        <div className="px-4 py-4 border-b border-slate-800 flex items-center justify-between">
          <ConceptCSpeedBallLogo />
        </div>
        <div className="flex-1 overflow-y-auto">{renderSidebarLinks()}</div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar with Global Search */}
        <header className="sticky top-0 z-40 bg-slate-900/95 border-b border-slate-800 backdrop-blur-md px-3 sm:px-6 py-3">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2 min-w-0 lg:hidden">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open admin menu"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-800 border border-slate-700 text-white"
              >
                <Menu className="w-5 h-5" />
              </button>
              <ConceptCSpeedBallLogo compact />
            </div>

            {/* Global Search */}
            <div className="relative flex-1 max-w-xl">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search users, tournaments, articles, academies..."
                aria-label="Global admin search"
                className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#10B981]"
              />
              {searchQuery.trim().length >= 2 && (
                <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-3 z-50 max-h-80 overflow-y-auto space-y-3 text-xs">
                  {searching ? (
                    <div className="text-slate-400 py-2 text-center">Searching platform...</div>
                  ) : !hasSearchHits ? (
                    <div className="text-slate-400 py-2 text-center">No matching records for &ldquo;{searchQuery}&rdquo;</div>
                  ) : (
                    <>
                      {searchResults!.academies.length > 0 && (
                        <div>
                          <div className="text-[10px] font-black uppercase text-[#10B981] mb-1">Academies</div>
                          {searchResults!.academies.map((a) => (
                            <button
                              key={a.id}
                              type="button"
                              onClick={() => {
                                onSelectSection('academies');
                                setSearchQuery('');
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-800 flex items-center justify-between"
                            >
                              <span className="font-bold text-white truncate">{a.name}</span>
                              <span className="text-[10px] text-slate-400">{a.verificationStatus}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults!.tournaments.length > 0 && (
                        <div>
                          <div className="text-[10px] font-black uppercase text-amber-400 mb-1">Tournaments</div>
                          {searchResults!.tournaments.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => {
                                onSelectSection('tournaments');
                                setSearchQuery('');
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-800 flex items-center justify-between"
                            >
                              <span className="font-bold text-white truncate">{t.title}</span>
                              <span className="text-[10px] text-slate-400">{t.sport} • {t.status}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults!.articles.length > 0 && (
                        <div>
                          <div className="text-[10px] font-black uppercase text-blue-400 mb-1">Articles</div>
                          {searchResults!.articles.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => {
                                onSelectSection('news');
                                setSearchQuery('');
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-800 flex items-center justify-between"
                            >
                              <span className="font-bold text-white truncate">{n.title}</span>
                              <span className="text-[10px] text-slate-400">{n.sport}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults!.users.length > 0 && (
                        <div>
                          <div className="text-[10px] font-black uppercase text-cyan-400 mb-1">Users</div>
                          {searchResults!.users.map((u) => (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => {
                                onSelectSection('users');
                                setSearchQuery('');
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-800 flex items-center justify-between"
                            >
                              <span className="font-bold text-white truncate">{u.fullName}</span>
                              <span className="text-[10px] text-slate-400">{u.role}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-2 shrink-0">
              <ThemeToggle />
              <button
                type="button"
                onClick={onRefresh}
                title="Refresh Command Centre"
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <Link
                to="/"
                className="hidden sm:inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Site</span>
              </Link>
              <div className="hidden md:block text-right text-xs leading-tight px-1">
                <div className="font-bold text-white">{userFullName || 'Admin'}</div>
                <div className="text-[10px] font-bold text-[#10B981] uppercase">{userRole || 'SUPER_ADMIN'}</div>
              </div>
              <button
                type="button"
                onClick={onLogout}
                title="Sign Out"
                className="min-h-[42px] px-3 rounded-xl bg-red-950/60 hover:bg-red-900/60 text-red-300 border border-red-800/60 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 p-3 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      {/* Mobile Drawer (360px+) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-72 max-w-[85vw] bg-slate-900 border-r border-slate-800 h-full overflow-y-auto z-10 flex flex-col">
            <div className="px-4 py-4 border-b border-slate-800 flex items-center justify-between">
              <ConceptCSpeedBallLogo />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close admin menu"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderSidebarLinks(() => setDrawerOpen(false))}</div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Nav at 360px */}
      <nav
        aria-label="Mobile Admin Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-slate-900/95 border-t border-slate-800 backdrop-blur-md grid grid-cols-5 px-1 py-1"
      >
        {[
          { id: 'overview' as AdminSectionId, label: 'Overview', Icon: LayoutDashboard },
          { id: 'news' as AdminSectionId, label: 'Articles', Icon: FileText },
          { id: 'scores' as AdminSectionId, label: 'Sports', Icon: Activity },
          { id: 'users' as AdminSectionId, label: 'People', Icon: Users },
        ].map(({ id, label, Icon }) => {
          const active = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectSection(id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-bold ${
                active ? 'text-[#10B981]' : 'text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-bold text-slate-400"
        >
          <Menu className="w-4 h-4" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
};
