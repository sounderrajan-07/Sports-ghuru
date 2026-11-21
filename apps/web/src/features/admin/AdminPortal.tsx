import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { Badge } from '../../components/common/Badge.js';
import { Modal } from '../../components/common/Modal.js';
import { AdminLoginPage } from './AdminLoginPage.js';
import {
  Shield,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Building,
  Users,
  DollarSign,
  Calendar,
  Search,
  ExternalLink,
  Newspaper,
  Radio,
  Trophy,
  Flame,
  Plus,
  Trash2,
  Edit,
  Eye,
  Star,
  Activity,
  LogOut,
  RefreshCw,
  Globe,
} from 'lucide-react';

export const AdminPortal: React.FC = () => {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const navigate = useNavigate();

  // Navigation tab
  const [activeTab, setActiveTab] = useState<
    'news' | 'scores' | 'events' | 'academies' | 'users' | 'stats'
  >('news');

  const [loading, setLoading] = useState<boolean>(true);

  // Stats & Core Data
  const [stats, setStats] = useState<any | null>(null);
  const [newsList, setNewsList] = useState<any[]>([]);
  const [scoresList, setScoresList] = useState<any[]>([]);
  const [eventsList, setEventsList] = useState<any[]>([]);
  const [pendingAcademies, setPendingAcademies] = useState<any[]>([]);
  const [allAcademies, setAllAcademies] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<any[]>([]);

  // Modals state
  const [showNewsModal, setShowNewsModal] = useState<boolean>(false);
  const [newsForm, setNewsForm] = useState({
    title: '',
    sport: 'Cricket',
    category: 'GENERAL',
    summary: '',
    content: '',
    authorName: 'Sports Ghuru Desk',
    imageUrl: '',
    isBreaking: false,
    isTrending: false,
    tags: '',
  });

  const [showEventModal, setShowEventModal] = useState<boolean>(false);
  const [eventForm, setEventForm] = useState({
    title: '',
    sport: 'Cricket',
    eventType: 'TOURNAMENT',
    description: '',
    venue: '',
    city: 'Chennai',
    startDate: '',
    endDate: '',
    prizePool: '',
    entryFee: 0,
    bannerUrl: '',
    ageCategory: 'Open',
  });

  const [showScoreModal, setShowScoreModal] = useState<boolean>(false);
  const [editingScore, setEditingScore] = useState<any | null>(null);
  const [scoreForm, setScoreForm] = useState({
    sport: 'Cricket',
    tournamentName: '',
    team1Name: '',
    team1Score: '',
    team2Name: '',
    team2Score: '',
    status: 'LIVE',
    statusDetail: '',
    venue: 'Chennai',
  });

  // Rejection / Changes Modal
  const [modalAcademy, setModalAcademy] = useState<any | null>(null);
  const [modalAction, setModalAction] = useState<'reject' | 'changes'>('reject');
  const [feedbackReason, setFeedbackReason] = useState<string>('');

  // Remove redirect; unauthenticated state renders AdminLoginPage directly in-place on /admin

  const loadAllAdminData = async () => {
    setLoading(true);
    try {
      const [
        statsRes,
        newsRes,
        scoresRes,
        eventsRes,
        pendingRes,
        allAcademiesRes,
        usersRes,
      ] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/news'),
        api.get('/admin/scores'),
        api.get('/admin/events'),
        api.get('/admin/academies/pending'),
        api.get('/admin/academies/all'),
        api.get('/admin/users'),
      ]);

      if (statsRes.data.success) setStats(statsRes.data.data);
      if (newsRes.data.success) setNewsList(newsRes.data.data || []);
      if (scoresRes.data.success) setScoresList(scoresRes.data.data || []);
      if (eventsRes.data.success) setEventsList(eventsRes.data.data || []);
      if (pendingRes.data.success) setPendingAcademies(pendingRes.data.data || []);
      if (allAcademiesRes.data.success) setAllAcademies(allAcademiesRes.data.data || []);
      if (usersRes.data.success) setUsersList(usersRes.data.data || []);
    } catch (err) {
      console.error('Failed to load admin management data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && (user?.role === 'SUPER_ADMIN' || user?.role === 'SPORTS_ADMIN')) {
      loadAllAdminData();
    }
  }, [isAuthenticated, user]);

  // --- NEWS ACTIONS ---
  const handleCreateNews = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const tagsArray = newsForm.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      await api.post('/admin/news', {
        ...newsForm,
        tags: tagsArray,
      });

      setShowNewsModal(false);
      setNewsForm({
        title: '',
        sport: 'Cricket',
        category: 'GENERAL',
        summary: '',
        content: '',
        authorName: 'Sports Ghuru Desk',
        imageUrl: '',
        isBreaking: false,
        isTrending: false,
        tags: '',
      });
      loadAllAdminData();
    } catch (err) {
      console.error('Create news error', err);
    }
  };

  const handleToggleNewsBreaking = async (id: string, current: boolean) => {
    try {
      await api.patch(`/admin/news/${id}`, { isBreaking: !current });
      loadAllAdminData();
    } catch (err) {
      console.error('Toggle breaking error', err);
    }
  };

  const handleToggleNewsTrending = async (id: string, current: boolean) => {
    try {
      await api.patch(`/admin/news/${id}`, { isTrending: !current });
      loadAllAdminData();
    } catch (err) {
      console.error('Toggle trending error', err);
    }
  };

  const handleDeleteNews = async (id: string) => {
    if (!confirm('Are you sure you want to delete this article?')) return;
    try {
      await api.delete(`/admin/news/${id}`);
      loadAllAdminData();
    } catch (err) {
      console.error('Delete news error', err);
    }
  };

  // --- EVENT ACTIONS ---
  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/events', eventForm);
      setShowEventModal(false);
      setEventForm({
        title: '',
        sport: 'Cricket',
        eventType: 'TOURNAMENT',
        description: '',
        venue: '',
        city: 'Chennai',
        startDate: '',
        endDate: '',
        prizePool: '',
        entryFee: 0,
        bannerUrl: '',
        ageCategory: 'Open',
      });
      loadAllAdminData();
    } catch (err) {
      console.error('Create event error', err);
    }
  };

  const handleDeleteEvent = async (id: string) => {
    if (!confirm('Are you sure you want to remove this event?')) return;
    try {
      await api.delete(`/admin/events/${id}`);
      loadAllAdminData();
    } catch (err) {
      console.error('Delete event error', err);
    }
  };

  // --- SCORE ACTIONS ---
  const handleSaveScore = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingScore) {
        await api.patch(`/admin/scores/${editingScore.id}`, scoreForm);
      } else {
        await api.post('/admin/scores', scoreForm);
      }
      setShowScoreModal(false);
      setEditingScore(null);
      loadAllAdminData();
    } catch (err) {
      console.error('Save score error', err);
    }
  };

  const handleOpenEditScore = (match: any) => {
    setEditingScore(match);
    setScoreForm({
      sport: match.sport,
      tournamentName: match.tournamentName,
      team1Name: match.team1Name,
      team1Score: match.team1Score || '',
      team2Name: match.team2Name,
      team2Score: match.team2Score || '',
      status: match.status,
      statusDetail: match.statusDetail,
      venue: match.venue,
    });
    setShowScoreModal(true);
  };

  const handleDeleteScore = async (id: string) => {
    if (!confirm('Are you sure you want to remove this match?')) return;
    try {
      await api.delete(`/admin/scores/${id}`);
      loadAllAdminData();
    } catch (err) {
      console.error('Delete match error', err);
    }
  };

  // --- ACADEMY ACTIONS ---
  const handleApproveAcademy = async (academyId: string) => {
    try {
      await api.post(`/admin/academies/${academyId}/verify`);
      loadAllAdminData();
    } catch (err) {
      console.error('Approve error', err);
    }
  };

  const handleToggleFeaturedAcademy = async (academyId: string, current: boolean) => {
    try {
      await api.patch(`/admin/academies/${academyId}/featured`, { isFeatured: !current });
      loadAllAdminData();
    } catch (err) {
      console.error('Toggle featured error', err);
    }
  };

  const handleRejectOrChanges = async () => {
    if (!modalAcademy || !feedbackReason.trim()) return;
    try {
      if (modalAction === 'reject') {
        await api.post(`/admin/academies/${modalAcademy.id}/reject`, { reason: feedbackReason });
      } else {
        await api.post(`/admin/academies/${modalAcademy.id}/request-changes`, { instructions: feedbackReason });
      }
      setModalAcademy(null);
      setFeedbackReason('');
      loadAllAdminData();
    } catch (err) {
      console.error('Admin action error', err);
    }
  };

  // --- USER ACTIONS ---
  const handleToggleUserStatus = async (userId: string, currentStatus: string) => {
    try {
      const newStatus = currentStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
      await api.patch(`/admin/users/${userId}/status`, { status: newStatus });
      loadAllAdminData();
    } catch (err) {
      console.error('Toggle status error', err);
    }
  };

  const handleChangeUserRole = async (userId: string, role: string) => {
    try {
      await api.patch(`/admin/users/${userId}/role`, { role });
      loadAllAdminData();
    } catch (err) {
      console.error('Change role error', err);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-400" />
      </div>
    );
  }

  // Amaze Times pattern: Unauthenticated visits directly render the secure Admin Login form on /admin
  if (!isAuthenticated || (user?.role !== 'SUPER_ADMIN' && user?.role !== 'SPORTS_ADMIN')) {
    return <AdminLoginPage onLoginSuccess={loadAllAdminData} />;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-20">
      {/* 1. Header Bar */}
      <header className="bg-slate-900 border-b border-slate-800 px-6 py-4 sticky top-0 z-40 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/40">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-black text-white">
                  Sports Ghuru Master Administration
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  SUPER ADMIN
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Manage News, Live Scores, Competitions, Academies & Users
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold border border-slate-700 transition-colors"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>View Website</span>
            </Link>

            <button
              onClick={loadAllAdminData}
              title="Refresh Data"
              className="p-2 text-slate-400 hover:text-white bg-slate-800 rounded-lg transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            <div className="text-right text-xs text-slate-400 hidden sm:block">
              <span>Logged as: </span>
              <strong className="text-white">{user?.fullName}</strong>
            </div>

            <button
              onClick={async () => {
                await logout();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900/60 text-red-300 border border-red-800/60 text-xs font-bold transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* KPI Strip */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-8">
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
              <span className="text-[10px] font-bold uppercase text-slate-400">Sports News</span>
              <p className="text-xl font-black text-white mt-1">{newsList.length}</p>
            </div>

            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
              <span className="text-[10px] font-bold uppercase text-slate-400">Live Matches</span>
              <p className="text-xl font-black text-white mt-1">{scoresList.length}</p>
            </div>

            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
              <span className="text-[10px] font-bold uppercase text-slate-400">Competitions</span>
              <p className="text-xl font-black text-white mt-1">{eventsList.length}</p>
            </div>

            <div className="bg-slate-900/90 border border-emerald-500/30 rounded-2xl p-4">
              <span className="text-[10px] font-bold uppercase text-emerald-400">Live Academies</span>
              <p className="text-xl font-black text-emerald-400 mt-1">{stats.approvedAcademies}</p>
            </div>

            <div className="bg-slate-900/90 border border-amber-500/30 rounded-2xl p-4">
              <span className="text-[10px] font-bold uppercase text-amber-400">Pending Review</span>
              <p className="text-xl font-black text-amber-400 mt-1">{stats.pendingAcademies}</p>
            </div>

            <div className="bg-slate-900/90 border border-blue-500/30 rounded-2xl p-4">
              <span className="text-[10px] font-bold uppercase text-blue-400">Total Users</span>
              <p className="text-xl font-black text-blue-400 mt-1">{stats.totalUsers}</p>
            </div>
          </div>
        )}

        {/* Tab Selection */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 border-b border-slate-800 mb-8">
          {[
            { id: 'news', label: '📰 Sports News & Editorial', count: newsList.length },
            { id: 'scores', label: '🔴 Live Scores Engine', count: scoresList.length },
            { id: 'events', label: '🏆 Competitions & Events', count: eventsList.length },
            { id: 'academies', label: '🛡️ Academies & Verifications', count: pendingAcademies.length },
            { id: 'users', label: '👥 Registered Users', count: usersList.length },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-2 ${
                activeTab === tab.id
                  ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30'
                  : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
              }`}
            >
              <span>{tab.label}</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-950/60 font-semibold">
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* TAB 1: NEWS MANAGEMENT */}
        {activeTab === 'news' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-white">Sports Editorial News Articles</h3>
                <p className="text-xs text-slate-400">Publish breaking stories, match reports, and player profiles</p>
              </div>
              <button
                onClick={() => setShowNewsModal(true)}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-md shadow-emerald-500/20"
              >
                <Plus className="w-4 h-4" />
                <span>Publish New Story</span>
              </button>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
              <div className="divide-y divide-slate-800">
                {newsList.map((item) => (
                  <div key={item.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-850/50 transition-colors">
                    <div className="flex items-start gap-4">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-20 h-16 rounded-xl object-cover shrink-0"
                      />
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-slate-800 text-emerald-400">
                            {item.sport}
                          </span>
                          {item.isBreaking && (
                            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-red-600 text-white animate-pulse">
                              BREAKING
                            </span>
                          )}
                          {item.isTrending && (
                            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-amber-500 text-slate-950">
                              TRENDING
                            </span>
                          )}
                        </div>
                        <h4 className="font-bold text-sm text-white leading-snug line-clamp-1">{item.title}</h4>
                        <div className="flex items-center gap-3 text-[11px] text-slate-400 mt-1">
                          <span>By {item.authorName}</span>
                          <span>•</span>
                          <span>{item.viewsCount} reads</span>
                          <span>•</span>
                          <span>{new Date(item.publishedAt).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleToggleNewsBreaking(item.id, item.isBreaking)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                          item.isBreaking
                            ? 'bg-red-600/20 text-red-400 border border-red-500/40'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {item.isBreaking ? 'Breaking: ON' : 'Make Breaking'}
                      </button>

                      <button
                        onClick={() => handleToggleNewsTrending(item.id, item.isTrending)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                          item.isTrending
                            ? 'bg-amber-600/20 text-amber-400 border border-amber-500/40'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {item.isTrending ? 'Trending: ON' : 'Make Trending'}
                      </button>

                      <button
                        onClick={() => handleDeleteNews(item.id)}
                        className="p-2 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-colors"
                        title="Delete Article"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: LIVE SCORES MANAGEMENT */}
        {activeTab === 'scores' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-white">Live Match Scoreboard Management</h3>
                <p className="text-xs text-slate-400">Update scores, overs, points, and status in real time</p>
              </div>
              <button
                onClick={() => {
                  setEditingScore(null);
                  setScoreForm({
                    sport: 'Cricket',
                    tournamentName: '',
                    team1Name: '',
                    team1Score: '',
                    team2Name: '',
                    team2Score: '',
                    status: 'LIVE',
                    statusDetail: '',
                    venue: 'Chennai',
                  });
                  setShowScoreModal(true);
                }}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-md"
              >
                <Plus className="w-4 h-4" />
                <span>Create Live Match</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {scoresList.map((match) => (
                <div key={match.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-slate-800 text-emerald-400">
                        {match.sport} • {match.tournamentName}
                      </span>
                      <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${
                        match.status === 'LIVE' ? 'bg-red-600 text-white animate-pulse' : 'bg-slate-800 text-slate-300'
                      }`}>
                        {match.status}
                      </span>
                    </div>

                    <div className="space-y-2 my-3">
                      <div className="flex items-center justify-between text-sm font-bold">
                        <span>{match.team1Name}</span>
                        <span className="text-emerald-400 font-black">{match.team1Score || '-'}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm font-bold">
                        <span>{match.team2Name}</span>
                        <span className="text-slate-300 font-black">{match.team2Score || '-'}</span>
                      </div>
                    </div>

                    <p className="text-xs text-blue-300 bg-blue-950/30 p-2.5 rounded-lg border border-blue-900/40">
                      {match.statusDetail}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">{match.venue}</span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleOpenEditScore(match)}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>Update Score</span>
                      </button>
                      <button
                        onClick={() => handleDeleteScore(match.id)}
                        className="p-1.5 text-slate-400 hover:text-red-400 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: EVENTS & COMPETITIONS */}
        {activeTab === 'events' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-white">Competitions, Tournaments & Marathons</h3>
                <p className="text-xs text-slate-400">Publish open trials, prize-money cups, and athletic championships</p>
              </div>
              <button
                onClick={() => setShowEventModal(true)}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-md"
              >
                <Plus className="w-4 h-4" />
                <span>Add Competition</span>
              </button>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
              <div className="divide-y divide-slate-800">
                {eventsList.map((ev) => (
                  <div key={ev.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-850/50">
                    <div className="flex items-start gap-4">
                      <img
                        src={ev.bannerUrl}
                        alt={ev.title}
                        className="w-20 h-16 rounded-xl object-cover shrink-0"
                      />
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-slate-800 text-emerald-400">
                            {ev.sport}
                          </span>
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-blue-600/30 text-blue-300">
                            {ev.eventType}
                          </span>
                          {ev.prizePool && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
                              🏆 {ev.prizePool}
                            </span>
                          )}
                        </div>
                        <h4 className="font-bold text-sm text-white">{ev.title}</h4>
                        <p className="text-xs text-slate-400 mt-1">
                          {ev.venue}, {ev.city} • {new Date(ev.startDate).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs font-bold text-white">
                        {ev.entryFee ? `₹${ev.entryFee}` : 'Free Entry'}
                      </span>
                      <button
                        onClick={() => handleDeleteEvent(ev.id)}
                        className="p-2 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: ACADEMIES MANAGEMENT & VERIFICATION */}
        {activeTab === 'academies' && (
          <div className="space-y-8">
            {/* 1. Pending Verification Queue */}
            <div>
              <h3 className="text-lg font-black text-white mb-1">
                Verification Queue ({pendingAcademies.length})
              </h3>
              <p className="text-xs text-slate-400 mb-4">
                Verify licenses, physical addresses, and approve new academies for public discovery
              </p>

              {pendingAcademies.length === 0 ? (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                  All academy verification requests have been cleared!
                </div>
              ) : (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl divide-y divide-slate-800">
                  {pendingAcademies.map((ac) => (
                    <div key={ac.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-bold text-white text-base">{ac.name}</h4>
                          <Badge variant="warning">{ac.verificationStatus}</Badge>
                        </div>
                        <p className="text-xs text-slate-300 line-clamp-1">{ac.description}</p>
                        <div className="flex gap-4 text-xs text-slate-400 mt-2">
                          <span>Owner: <strong className="text-slate-300">{ac.owner?.fullName}</strong></span>
                          <span>Phone: {ac.primaryPhone}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleApproveAcademy(ac.id)}
                          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl"
                        >
                          Approve & Publish
                        </button>
                        <button
                          onClick={() => {
                            setModalAcademy(ac);
                            setModalAction('changes');
                          }}
                          className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-amber-400 font-semibold text-xs rounded-xl"
                        >
                          Request Changes
                        </button>
                        <button
                          onClick={() => {
                            setModalAcademy(ac);
                            setModalAction('reject');
                          }}
                          className="px-3.5 py-2 bg-red-600/20 text-red-400 font-semibold text-xs rounded-xl"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 2. All Academies Directory */}
            <div>
              <h3 className="text-lg font-black text-white mb-1">All Registered Academies ({allAcademies.length})</h3>
              <p className="text-xs text-slate-400 mb-4">Toggle featured placement and review status</p>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-950/60 text-slate-400 uppercase tracking-wider font-bold border-b border-slate-800">
                    <tr>
                      <th className="px-5 py-3">Academy Name</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Featured on Home</th>
                      <th className="px-5 py-3">Owner Contact</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {allAcademies.map((ac) => (
                      <tr key={ac.id} className="hover:bg-slate-800/40">
                        <td className="px-5 py-4 font-bold text-white">{ac.name}</td>
                        <td className="px-5 py-4">
                          <Badge variant={ac.verificationStatus === 'APPROVED' ? 'success' : 'warning'}>
                            {ac.verificationStatus}
                          </Badge>
                        </td>
                        <td className="px-5 py-4">
                          <button
                            onClick={() => handleToggleFeaturedAcademy(ac.id, ac.isFeatured)}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                              ac.isFeatured
                                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                                : 'bg-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            {ac.isFeatured ? '⭐ Featured' : 'Feature'}
                          </button>
                        </td>
                        <td className="px-5 py-4 text-slate-400">
                          {ac.owner?.fullName} ({ac.primaryPhone})
                        </td>
                        <td className="px-5 py-4 text-right">
                          <a
                            href={`/academies/${ac.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-blue-400 font-semibold hover:underline"
                          >
                            View Page ↗
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: REGISTERED USERS MANAGEMENT */}
        {activeTab === 'users' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-black text-white">Registered Users & Role Management</h3>
              <p className="text-xs text-slate-400">Suspend, activate, or elevate permissions across Sports Ghuru</p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-950/60 text-slate-400 uppercase tracking-wider font-bold border-b border-slate-800">
                  <tr>
                    <th className="px-6 py-4">Full Name</th>
                    <th className="px-6 py-4">Role & Permissions</th>
                    <th className="px-6 py-4">Email / Phone</th>
                    <th className="px-6 py-4">Account Status</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {usersList.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-800/40">
                      <td className="px-6 py-4 font-bold text-white text-sm">{u.fullName}</td>
                      <td className="px-6 py-4">
                        <select
                          value={u.role}
                          onChange={(e) => handleChangeUserRole(u.id, e.target.value)}
                          className="bg-slate-800 border border-slate-700 text-white rounded-lg px-2.5 py-1 text-xs font-semibold focus:outline-none"
                        >
                          <option value="CUSTOMER">CUSTOMER (Athlete)</option>
                          <option value="ACADEMY_OWNER">ACADEMY_OWNER</option>
                          <option value="SPORTS_ADMIN">SPORTS_ADMIN</option>
                          <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                        </select>
                      </td>
                      <td className="px-6 py-4">
                        <span className="block text-slate-300">{u.email}</span>
                        <span className="text-slate-500">{u.phone}</span>
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant={u.status === 'ACTIVE' ? 'success' : 'danger'}>
                          {u.status}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => handleToggleUserStatus(u.id, u.status)}
                          className={`px-3 py-1.5 rounded-lg font-semibold text-xs transition-colors ${
                            u.status === 'ACTIVE'
                              ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20'
                              : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                          }`}
                        >
                          {u.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* CREATE NEWS MODAL */}
      <Modal
        isOpen={showNewsModal}
        onClose={() => setShowNewsModal(false)}
        title="Publish Sports News Article"
      >
        <form onSubmit={handleCreateNews} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-300 mb-1">Headline *</label>
            <input
              type="text"
              required
              value={newsForm.title}
              onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })}
              placeholder="e.g., Chennai Super Kings Announce New Academy Center"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">Sport *</label>
              <select
                value={newsForm.sport}
                onChange={(e) => setNewsForm({ ...newsForm, sport: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              >
                <option value="Cricket">Cricket</option>
                <option value="Silambam">Silambam (சிலம்பம்)</option>
                <option value="Boxing">Boxing</option>
                <option value="Hockey">Hockey</option>
                <option value="Football">Football</option>
                <option value="Kabaddi">Kabaddi</option>
                <option value="Badminton">Badminton</option>
                <option value="Chess">Chess</option>
                <option value="Athletics">Athletics</option>
                <option value="Basketball">Basketball</option>
                <option value="Skating">Skating</option>
                <option value="General">General / Multi-Sport</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-300 mb-1">Category *</label>
              <select
                value={newsForm.category}
                onChange={(e) => setNewsForm({ ...newsForm, category: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              >
                <option value="BREAKING">BREAKING</option>
                <option value="GRASSROOTS">GRASSROOTS</option>
                <option value="TOURNAMENT">TOURNAMENT</option>
                <option value="ACADEMY">ACADEMY</option>
                <option value="GENERAL">GENERAL</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-300 mb-1">Short Excerpt / Summary *</label>
            <textarea
              rows={2}
              required
              value={newsForm.summary}
              onChange={(e) => setNewsForm({ ...newsForm, summary: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-300 mb-1">Full Article Content *</label>
            <textarea
              rows={5}
              required
              value={newsForm.content}
              onChange={(e) => setNewsForm({ ...newsForm, content: e.target.value })}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">Author Name</label>
              <input
                type="text"
                value={newsForm.authorName}
                onChange={(e) => setNewsForm({ ...newsForm, authorName: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Image URL</label>
              <input
                type="url"
                value={newsForm.imageUrl}
                onChange={(e) => setNewsForm({ ...newsForm, imageUrl: e.target.value })}
                placeholder="https://..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-300 mb-1">Tags (comma separated)</label>
            <input
              type="text"
              value={newsForm.tags}
              onChange={(e) => setNewsForm({ ...newsForm, tags: e.target.value })}
              placeholder="IPL, CSK, Chennai, Cricket"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
            />
          </div>

          <div className="flex items-center gap-6 pt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={newsForm.isBreaking}
                onChange={(e) => setNewsForm({ ...newsForm, isBreaking: e.target.checked })}
                className="rounded"
              />
              <span className="font-bold text-white">Mark as Breaking News</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={newsForm.isTrending}
                onChange={(e) => setNewsForm({ ...newsForm, isTrending: e.target.checked })}
                className="rounded"
              />
              <span className="font-bold text-white">Feature in Trending Desk</span>
            </label>
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs transition-all mt-4"
          >
            Publish Article
          </button>
        </form>
      </Modal>

      {/* CREATE EVENT MODAL */}
      <Modal
        isOpen={showEventModal}
        onClose={() => setShowEventModal(false)}
        title="Add Sports Competition or Event"
      >
        <form onSubmit={handleCreateEvent} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-300 mb-1">Event Title *</label>
            <input
              type="text"
              required
              value={eventForm.title}
              onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
              placeholder="e.g. Chennai Open Youth Badminton Cup"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">Sport *</label>
              <select
                value={eventForm.sport}
                onChange={(e) => setEventForm({ ...eventForm, sport: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              >
                <option value="Cricket">Cricket</option>
                <option value="Silambam">Silambam (சிலம்பம்)</option>
                <option value="Boxing">Boxing</option>
                <option value="Hockey">Hockey</option>
                <option value="Football">Football</option>
                <option value="Athletics">Athletics</option>
                <option value="Badminton">Badminton</option>
                <option value="Basketball">Basketball</option>
                <option value="Skating">Skating</option>
                <option value="Kabaddi">Kabaddi</option>
                <option value="Chess">Chess</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-300 mb-1">Event Type *</label>
              <select
                value={eventForm.eventType}
                onChange={(e) => setEventForm({ ...eventForm, eventType: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              >
                <option value="TOURNAMENT">TOURNAMENT</option>
                <option value="MARATHON">MARATHON</option>
                <option value="SELECTION_TRIALS">SELECTION_TRIALS</option>
                <option value="LEAGUE">LEAGUE</option>
                <option value="CAMP">CAMP</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">Venue *</label>
              <input
                type="text"
                required
                value={eventForm.venue}
                onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                placeholder="e.g. Jawaharlal Nehru Stadium"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">City *</label>
              <input
                type="text"
                required
                value={eventForm.city}
                onChange={(e) => setEventForm({ ...eventForm, city: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">Start Date *</label>
              <input
                type="date"
                required
                value={eventForm.startDate}
                onChange={(e) => setEventForm({ ...eventForm, startDate: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">End Date *</label>
              <input
                type="date"
                required
                value={eventForm.endDate}
                onChange={(e) => setEventForm({ ...eventForm, endDate: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">Prize Pool (Optional)</label>
              <input
                type="text"
                value={eventForm.prizePool}
                onChange={(e) => setEventForm({ ...eventForm, prizePool: e.target.value })}
                placeholder="e.g. ₹5,00,000"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Entry Fee (INR)</label>
              <input
                type="number"
                value={eventForm.entryFee}
                onChange={(e) => setEventForm({ ...eventForm, entryFee: Number(e.target.value) })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs transition-all mt-4"
          >
            Create Competition / Event
          </button>
        </form>
      </Modal>

      {/* CREATE / EDIT LIVE SCORE MODAL */}
      <Modal
        isOpen={showScoreModal}
        onClose={() => setShowScoreModal(false)}
        title={editingScore ? `Update Match Scoreboard` : `Create Live Match`}
      >
        <form onSubmit={handleSaveScore} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">Sport *</label>
              <select
                value={scoreForm.sport}
                onChange={(e) => setScoreForm({ ...scoreForm, sport: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              >
                <option value="Cricket">Cricket</option>
                <option value="Silambam">Silambam (சிலம்பம்)</option>
                <option value="Boxing">Boxing</option>
                <option value="Hockey">Hockey</option>
                <option value="Football">Football</option>
                <option value="Kabaddi">Kabaddi</option>
                <option value="Badminton">Badminton</option>
                <option value="Basketball">Basketball</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Tournament / League *</label>
              <input
                type="text"
                required
                value={scoreForm.tournamentName}
                onChange={(e) => setScoreForm({ ...scoreForm, tournamentName: e.target.value })}
                placeholder="IPL 2026, ISL, PKL..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>

          {/* Team 1 */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">Team 1 Name *</label>
              <input
                type="text"
                required
                value={scoreForm.team1Name}
                onChange={(e) => setScoreForm({ ...scoreForm, team1Name: e.target.value })}
                placeholder="Chennai Super Kings"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Team 1 Score</label>
              <input
                type="text"
                value={scoreForm.team1Score}
                onChange={(e) => setScoreForm({ ...scoreForm, team1Score: e.target.value })}
                placeholder="195/6 (19.4 ov)"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>

          {/* Team 2 */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">Team 2 Name *</label>
              <input
                type="text"
                required
                value={scoreForm.team2Name}
                onChange={(e) => setScoreForm({ ...scoreForm, team2Name: e.target.value })}
                placeholder="Mumbai Indians"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Team 2 Score</label>
              <input
                type="text"
                value={scoreForm.team2Score}
                onChange={(e) => setScoreForm({ ...scoreForm, team2Score: e.target.value })}
                placeholder="192/8 (20.0 ov)"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">Match Status *</label>
              <select
                value={scoreForm.status}
                onChange={(e) => setScoreForm({ ...scoreForm, status: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              >
                <option value="LIVE">LIVE</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="SCHEDULED">SCHEDULED</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">Venue</label>
              <input
                type="text"
                value={scoreForm.venue}
                onChange={(e) => setScoreForm({ ...scoreForm, venue: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-300 mb-1">Match Commentary / Status Detail *</label>
            <input
              type="text"
              required
              value={scoreForm.statusDetail}
              onChange={(e) => setScoreForm({ ...scoreForm, statusDetail: e.target.value })}
              placeholder="e.g. CSK won by 4 wickets"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs transition-all mt-4"
          >
            {editingScore ? 'Save Scoreboard Updates' : 'Publish Live Match'}
          </button>
        </form>
      </Modal>

      {/* FEEDBACK MODAL FOR ACADEMY REJECTION/CHANGES */}
      <Modal
        isOpen={!!modalAcademy}
        onClose={() => setModalAcademy(null)}
        title={modalAction === 'reject' ? 'Reject Academy Registration' : 'Request Corrections from Owner'}
        subtitle={`Academy: ${modalAcademy?.name}`}
      >
        <div className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-300 mb-1">
              {modalAction === 'reject' ? 'Mandatory Rejection Reason' : 'Correction Instructions'}
            </label>
            <textarea
              rows={4}
              required
              value={feedbackReason}
              onChange={(e) => setFeedbackReason(e.target.value)}
              placeholder="Provide clear reasons..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white text-xs"
            />
          </div>

          <button
            onClick={handleRejectOrChanges}
            disabled={!feedbackReason.trim()}
            className={`w-full py-2.5 font-bold rounded-xl transition-colors disabled:opacity-50 ${
              modalAction === 'reject'
                ? 'bg-red-600 hover:bg-red-500 text-white'
                : 'bg-amber-600 hover:bg-amber-500 text-white'
            }`}
          >
            {modalAction === 'reject' ? 'Confirm Rejection' : 'Send Correction Request'}
          </button>
        </div>
      </Modal>
    </div>
  );
};
