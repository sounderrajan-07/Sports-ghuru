import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { MatchVerificationQueuePanel } from '../../components/matches/MatchVerificationQueuePanel.js';
import { useAuth } from '../../context/AuthContext.js';
import { Badge } from '../../components/common/Badge.js';
import { Modal } from '../../components/common/Modal.js';
import { AdminLoginPage } from './AdminLoginPage.js';
import { AdminShell, AdminSectionId } from './AdminShell.js';
import { AdminCommandDashboard, CommandCenterData } from './AdminCommandDashboard.js';
import { AdminGrowthTrustPanel } from './AdminGrowthTrustPanel.js';
import { ArticlesCmsPanel } from './ArticlesCmsPanel.js';
import { MediaLibraryPanel } from './MediaLibraryPanel.js';
import { AdminQueuesPanel } from './AdminQueuesPanel.js';
import { EntityManagerPanel } from './EntityManagerPanel.js';
import { AdminCurationPanel } from './AdminCurationPanel.js';
import { AdminSettingsPanel } from './AdminSettingsPanel.js';
import { AdminRbacPanel, AdminAuditLogsPanel } from './AdminRbacPanel.js';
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
  const [activeTab, setActiveTab] = useState<AdminSectionId>('overview');
  const [commandCenter, setCommandCenter] = useState<CommandCenterData | null>(null);
  const [drillFilter, setDrillFilter] = useState<string | null>(null);

  const [loading, setLoading] = useState<boolean>(true);

  // Stats & Core Data
  const [stats, setStats] = useState<any | null>(null);
  const [newsList, setNewsList] = useState<any[]>([]);
  const [scoresList, setScoresList] = useState<any[]>([]);
  const [eventsList, setEventsList] = useState<any[]>([]);
  const [pendingAcademies, setPendingAcademies] = useState<any[]>([]);
  const [allAcademies, setAllAcademies] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [athletesList, setAthletesList] = useState<any[]>([]);
  const [claimsList, setClaimsList] = useState<any[]>([]);
  const [coachesList, setCoachesList] = useState<any[]>([]);
  const [tournamentsList, setTournamentsList] = useState<any[]>([]);
  const [tournamentMediaList, setTournamentMediaList] = useState<any[]>([]);
  const [trialsList, setTrialsList] = useState<any[]>([]);
  const [suspendTarget, setSuspendTarget] = useState<any | null>(null);
  const [suspendReasonText, setSuspendReasonText] = useState<string>('');
  const [athleteSearch, setAthleteSearch] = useState<string>('');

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
      if (user?.role === 'EDITOR') {
        const newsRes = await api.get('/admin/news');
        if (newsRes.data.success) setNewsList(newsRes.data.data || []);
        setActiveTab('news');
        return;
      }
      if (user?.role === 'MODERATOR') {
        const commandRes = await api.get('/admin/command-center').catch(() => ({ data: { success: false, data: null } }));
        if (commandRes.data?.success && commandRes.data.data) setCommandCenter(commandRes.data.data);
        setActiveTab((prev) => (prev === 'overview' ? 'overview' : 'verification'));
        return;
      }
      if (user?.role === 'VIEWER') {
        setActiveTab((prev) => (prev === 'overview' ? 'users' : prev));
        return;
      }
      const [
        statsRes,
        commandRes,
        newsRes,
        scoresRes,
        eventsRes,
        pendingRes,
        allAcademiesRes,
        usersRes,
        athletesRes,
        claimsRes,
        coachesRes,
        tournamentsRes,
        tournamentMediaRes,
        trialsRes,
      ] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/command-center').catch(() => ({ data: { success: false, data: null } })),
        api.get('/admin/news'),
        api.get('/admin/scores'),
        api.get('/admin/events'),
        api.get('/admin/academies/pending'),
        api.get('/admin/academies/all'),
        api.get('/admin/users'),
        api.get('/admin/athletes'),
        api.get('/admin/athlete-claims'),
        api.get('/admin/coaches'),
        api.get('/admin/tournaments'),
        api.get('/admin/tournament-media').catch(() => ({ data: { success: false, data: [] } })),
        api.get('/admin/trials').catch(() => ({ data: { success: false, data: [] } })),
      ]);

      if (statsRes.data.success) setStats(statsRes.data.data);
      if (commandRes.data?.success && commandRes.data.data) setCommandCenter(commandRes.data.data);
      if (newsRes.data.success) setNewsList(newsRes.data.data || []);
      if (scoresRes.data.success) setScoresList(scoresRes.data.data || []);
      if (eventsRes.data.success) setEventsList(eventsRes.data.data || []);
      if (pendingRes.data.success) setPendingAcademies(pendingRes.data.data || []);
      if (allAcademiesRes.data.success) setAllAcademies(allAcademiesRes.data.data || []);
      if (usersRes.data.success) setUsersList(usersRes.data.data || []);
      if (athletesRes.data.success) setAthletesList(athletesRes.data.data || []);
      if (claimsRes.data.success) setClaimsList(claimsRes.data.data || []);
      if (coachesRes.data.success) setCoachesList(coachesRes.data.data || []);
      if (tournamentsRes.data.success) setTournamentsList(tournamentsRes.data.data || []);
      if (tournamentMediaRes.data?.success) setTournamentMediaList(tournamentMediaRes.data.data || []);
      if (trialsRes.data?.success) setTrialsList(trialsRes.data.data || []);
    } catch (err) {
      console.error('Failed to load admin management data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && ['SUPER_ADMIN', 'SPORTS_ADMIN', 'EDITOR', 'MODERATOR', 'VIEWER'].includes(user?.role || '')) {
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

  // Unauthenticated or non-admin/editor/moderator/viewer visits render the secure Admin Login form on /admin
  if (!isAuthenticated || !['SUPER_ADMIN', 'SPORTS_ADMIN', 'EDITOR', 'MODERATOR', 'VIEWER'].includes(user?.role || '')) {
    return <AdminLoginPage onLoginSuccess={loadAllAdminData} />;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-400" />
      </div>
    );
  }

  const handleDrillDown = (section: AdminSectionId, filterHint?: string) => {
    setDrillFilter(filterHint || null);
    setActiveTab(section);
  };

  return (
    <AdminShell
      activeSection={activeTab}
      onSelectSection={(sec) => {
        setDrillFilter(null);
        setActiveTab(sec);
      }}
      counts={{
        news: newsList.length,
        scores: scoresList.length,
        verification: commandCenter?.actionRequired?.totalActionItems ?? scoresList.filter((s: any) => !s.isVerified).length,
        events: eventsList.length,
        academies: allAcademies.length || pendingAcademies.length,
        athletes: athletesList.length,
        coaches: coachesList.length,
        tournaments: tournamentsList.length,
        trials: trialsList.length,
        users: usersList.length,
      }}
      userFullName={user?.fullName}
      userRole={user?.role}
      onRefresh={loadAllAdminData}
      onLogout={logout}
    >
      <div className="space-y-6">
        {drillFilter && (
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#064E3B]/40 border border-[#10B981]/40 text-xs">
            <span className="font-bold text-[#A3E635]">
              Filtered view from Command Centre: <strong className="text-white">{drillFilter}</strong>
            </span>
            <button
              type="button"
              onClick={() => setDrillFilter(null)}
              className="text-xs font-bold text-slate-300 hover:text-white underline"
            >
              Clear Filter
            </button>
          </div>
        )}

        {activeTab === 'overview' && commandCenter && (
          <AdminCommandDashboard data={commandCenter} onDrillDown={handleDrillDown} />
        )}

        {activeTab === 'growth-trust' && (
          <AdminGrowthTrustPanel onDrillDown={handleDrillDown} />
        )}

        {/* TAB 1: NEWS MANAGEMENT */}
        {activeTab === 'news' && (
          <ArticlesCmsPanel initialArticles={newsList} onChanged={loadAllAdminData} />
        )}

        {/* TAB: RESULT VERIFICATION & UNIFIED QUEUES */}
        {activeTab === 'verification' && (
          <div className="space-y-6">
            <AdminQueuesPanel initialTab={drillFilter} onChanged={loadAllAdminData} />
            <MatchVerificationQueuePanel />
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
                      <span className="text-xs font-extrabold uppercase px-2 py-0.5 rounded bg-slate-800 text-emerald-400">
                        {match.sport} • {match.tournamentName}
                      </span>
                      <span className={`text-xs font-black uppercase px-2 py-0.5 rounded ${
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
                    <span className="text-xs text-slate-400">{match.venue}</span>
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
            <EntityManagerPanel
              entityType="events"
              title="Competitions & Events Control"
              subtitle="Direct creation, full profile, edit, feature, hide, suspend & CSV export"
              userRole={user?.role}
              onChanged={loadAllAdminData}
            />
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
                        className="w-20 h-16 rounded-xl object-cover shrink-0" loading="lazy" decoding="async" />
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-extrabold uppercase px-2 py-0.5 rounded bg-slate-800 text-emerald-400">
                            {ev.sport}
                          </span>
                          <span className="text-xs font-bold uppercase px-2 py-0.5 rounded bg-blue-600/30 text-blue-300">
                            {ev.eventType}
                          </span>
                          {ev.prizePool && (
                            <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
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
            <EntityManagerPanel
              entityType="academies"
              title="Academies Control Centre"
              subtitle="Create academies directly, inspect full profiles & audit history, edit, verify, feature, suspend & export CSV"
              userRole={user?.role}
              onChanged={loadAllAdminData}
            />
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

              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-x-auto">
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
            <EntityManagerPanel
              entityType="users"
              title="Users & Roles Control"
              subtitle="Create users, assign roles, trigger password resets, view last-login & linked profiles, suspend/reactivate, reveal PII (audit-logged) & export CSV"
              userRole={user?.role}
              onChanged={loadAllAdminData}
            />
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
                    <th className="px-6 py-4">Verified Organiser / Scorer</th>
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
                          <option value="ATHLETE">ATHLETE</option>
                          <option value="TOURNAMENT_ORGANISER">TOURNAMENT_ORGANISER</option>
                          <option value="ACADEMY_OWNER">ACADEMY_OWNER</option>
                          <option value="COACH">COACH</option>
                          <option value="SPORTS_ADMIN">SPORTS_ADMIN</option>
                          <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                        </select>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await api.patch(`/admin/users/${u.id}/verify-roles`, {
                                isOrganiserVerified: !u.isOrganiserVerified,
                              });
                              loadAllAdminData();
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                              u.isOrganiserVerified
                                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                                : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                            }`}
                          >
                            {u.isOrganiserVerified ? '✓ Verified Organiser' : 'Verify Organiser'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.patch(`/admin/users/${u.id}/verify-roles`, {
                                isScorerVerified: !u.isScorerVerified,
                              });
                              loadAllAdminData();
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                              u.isScorerVerified
                                ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300'
                                : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                            }`}
                          >
                            {u.isScorerVerified ? '✓ Verified Scorer' : 'Verify Scorer'}
                          </button>
                        </div>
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

        {/* TAB: ATHLETES & CLAIMS */}
        {activeTab === 'athletes' && (
          <div className="space-y-6">
            <EntityManagerPanel
              entityType="athletes"
              title="Athletes Directory Control"
              subtitle="Create athlete profiles directly, inspect full profile & history, edit, verify, feature, hide & export CSV"
              userRole={user?.role}
              onChanged={loadAllAdminData}
            />
            {claimsList.filter((c) => c.status === 'PENDING').length > 0 && (
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-black text-amber-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" /> Pending Athlete Verification & Claim Requests
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {claimsList
                    .filter((c) => c.status === 'PENDING')
                    .map((c) => (
                      <div key={c.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-start justify-between gap-3 text-xs">
                        <div>
                          <div className="font-black text-white">
                            {c.athleteProfile?.displayName || 'Athlete'}{' '}
                            <span className="text-xs text-amber-300">({c.requestType})</span>
                          </div>
                          <div className="text-slate-400 mt-0.5">{c.details}</div>
                          <div className="text-xs text-slate-500 mt-1">
                            Region: {c.athleteProfile?.playerRegion || c.athleteProfile?.city || '—'}
                          </div>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                          <button
                            onClick={async () => {
                              await api.patch(`/admin/athlete-claims/${c.id}`, { status: 'APPROVED' });
                              loadAllAdminData();
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-black"
                          >
                            Approve
                          </button>
                          <button
                            onClick={async () => {
                              await api.patch(`/admin/athlete-claims/${c.id}`, { status: 'REJECTED' });
                              loadAllAdminData();
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 font-bold"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-white">Athlete Profiles & Verification</h3>
                <p className="text-xs text-slate-400">Verify player identities, stats, visibility, and inspect private support contacts</p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search athlete, ID, region..."
                  value={athleteSearch}
                  onChange={(e) => setAthleteSearch(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/60 text-slate-400 uppercase text-xs">
                  <tr>
                    <th className="px-4 py-3">Athlete</th>
                    <th className="px-4 py-3">Region & Sports</th>
                    <th className="px-4 py-3">Private Contact</th>
                    <th className="px-4 py-3">Verification</th>
                    <th className="px-4 py-3">Visibility</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {athletesList
                    .filter((a) => {
                      const q = athleteSearch.toLowerCase();
                      return (
                        !q ||
                        a.displayName?.toLowerCase().includes(q) ||
                        a.athleteCode?.toLowerCase().includes(q) ||
                        a.playerRegion?.toLowerCase().includes(q)
                      );
                    })
                    .map((a) => (
                      <tr key={a.id} className="hover:bg-slate-800/30">
                        <td className="px-4 py-3">
                          <Link to={`/athletes/${a.shareSlug}`} className="font-black text-white hover:text-emerald-400 flex items-center gap-1">
                            {a.displayName} <ExternalLink className="w-3 h-3" />
                          </Link>
                          <div className="text-xs text-slate-400">
                            {a.athleteCode} {a.jerseyNumber ? `• #${a.jerseyNumber}` : ''} {a.isMinor ? '• MINOR' : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-200">{a.playerRegion || a.city}</div>
                          <div className="text-xs text-emerald-300">
                            {(a.interestedSports || []).slice(0, 3).join(', ') || 'No sports set'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-300">
                          <div>{a.contactPhone || a.user?.phone || '—'}</div>
                          <div className="text-slate-400">{a.contactEmail || a.user?.email || '—'}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              onClick={async () => {
                                await api.patch(`/admin/athletes/${a.id}/verify`, {
                                  identityVerified: !a.identityVerified,
                                  isVerified: !a.identityVerified,
                                });
                                loadAllAdminData();
                              }}
                              className={`px-2 py-1 rounded-lg text-xs font-black border ${
                                a.identityVerified
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                  : 'bg-slate-800 text-slate-400 border-slate-700'
                              }`}
                            >
                              {a.identityVerified ? '✓ Identity' : 'Verify ID'}
                            </button>
                            <button
                              onClick={async () => {
                                await api.patch(`/admin/athletes/${a.id}/verify`, {
                                  statsVerified: !a.statsVerified,
                                });
                                loadAllAdminData();
                              }}
                              className={`px-2 py-1 rounded-lg text-xs font-black border ${
                                a.statsVerified
                                  ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                                  : 'bg-slate-800 text-slate-400 border-slate-700'
                              }`}
                            >
                              {a.statsVerified ? '✓ Stats' : 'Verify Stats'}
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={async () => {
                              await api.patch(`/admin/athletes/${a.id}/visibility`, { isPublic: !a.isPublic });
                              loadAllAdminData();
                            }}
                            className={`px-2.5 py-1 rounded-lg text-xs font-black ${
                              a.isPublic ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {a.isPublic ? 'Public' : 'Private'}
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: SPORTS COACHES */}
        {activeTab === 'coaches' && (
          <div className="space-y-4">
            <EntityManagerPanel
              entityType="coaches"
              title="Coaches Control Centre"
              subtitle="Create coaches directly, inspect full profile & history, edit, verify, feature, hide, suspend & export CSV"
              userRole={user?.role}
              onChanged={loadAllAdminData}
            />
            <div>
              <h3 className="text-lg font-black text-white">Sports Coaches Governance</h3>
              <p className="text-xs text-slate-400">Verify certified coaches and moderate public directory profiles</p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/60 text-slate-400 uppercase text-xs">
                  <tr>
                    <th className="px-4 py-3">Coach</th>
                    <th className="px-4 py-3">Sport & Specialisation</th>
                    <th className="px-4 py-3">Location & Rate</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {coachesList.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-800/30">
                      <td className="px-4 py-3 font-black text-white">{c.fullName}</td>
                      <td className="px-4 py-3">
                        <div className="text-emerald-300 font-bold">{c.sport}</div>
                        <div className="text-xs text-slate-400">{c.specialisation} ({c.experienceYears} yrs)</div>
                      </td>
                      <td className="px-4 py-3 text-slate-300">
                        {c.locality}, {c.city} • ₹{c.hourlyRateInr}/hr
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-400">
                        <div>{c.contactPhone}</div>
                        <div>{c.contactEmail}</div>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={async () => {
                            await api.patch(`/admin/coaches/${c.id}/verify`, { isVerified: !c.isVerified });
                            loadAllAdminData();
                          }}
                          className={`px-3 py-1 rounded-lg text-xs font-black border ${
                            c.isVerified
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                              : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          }`}
                        >
                          {c.isVerified ? '✓ Verified Coach' : 'Verify Coach'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: TOURNAMENTS & ORGANISERS */}
        {activeTab === 'tournaments' && (
          <div className="space-y-6">
            <EntityManagerPanel
              entityType="tournaments"
              title="Tournaments Control Centre"
              subtitle="Create tournaments directly, inspect full profile & history, edit, feature, hide, suspend & export CSV"
              userRole={user?.role}
              onChanged={loadAllAdminData}
            />
            <div>
              <h3 className="text-lg font-black text-white">Tournaments, Featuring &amp; Moderation</h3>
              <p className="text-xs text-slate-400">
                Pin featured tournaments with custom homepage order, hide/unhide, suspend with reason, and moderate uploaded gallery photos.
              </p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/60 text-slate-400 uppercase text-xs">
                  <tr>
                    <th className="px-4 py-3">Tournament</th>
                    <th className="px-4 py-3">Organiser</th>
                    <th className="px-4 py-3">Dates & Venue</th>
                    <th className="px-4 py-3">Featured / Order</th>
                    <th className="px-4 py-3">Visibility & Suspend</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {tournamentsList.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-800/30">
                      <td className="px-4 py-3">
                        <div className="font-black text-white flex items-center gap-1.5">
                          {t.title}
                          {t.isHidden && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">HIDDEN</span>
                          )}
                        </div>
                        <div className="text-xs text-emerald-300">{t.sport} • ₹{t.entryFeeInr} • {t._count?.registrations ?? t.registeredCount}/{t.maxParticipants}</div>
                        {t.suspendedReason && (
                          <div className="text-[11px] text-rose-300 mt-0.5">Reason: {t.suspendedReason}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-300">
                        <div>{t.organizerName}</div>
                        {t.organizerId && (
                          <span className={`text-[10px] font-bold ${t.creatorVerifiedSnapshot ? 'text-emerald-400' : 'text-amber-300'}`}>
                            {t.creatorVerifiedSnapshot ? '✓ Verified Organiser' : 'Unverified'}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-300">
                        <div>{t.startDate} → {t.endDate}</div>
                        <div className="text-xs text-slate-400">{t.venue}, {t.city}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await api.patch(`/admin/tournaments/${t.id}/moderate`, {
                                isFeatured: !t.isFeatured,
                              });
                              loadAllAdminData();
                            }}
                            className={`px-2.5 py-1 rounded-lg font-black text-[11px] border ${
                              t.isFeatured
                                ? 'bg-amber-400 text-slate-950 border-amber-400'
                                : 'bg-slate-950 border-slate-700 text-slate-300 hover:text-white'
                            }`}
                          >
                            {t.isFeatured ? '★ Featured' : 'Feature'}
                          </button>
                          <input
                            type="number"
                            min={0}
                            max={999}
                            defaultValue={t.featuredOrder ?? 0}
                            title="Featured homepage order (lower = higher)"
                            onBlur={async (e) => {
                              const nextOrder = Number(e.target.value) || 0;
                              if (nextOrder !== (t.featuredOrder ?? 0)) {
                                await api.patch(`/admin/tournaments/${t.id}/moderate`, {
                                  featuredOrder: nextOrder,
                                });
                                loadAllAdminData();
                              }
                            }}
                            className="w-14 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await api.patch(`/admin/tournaments/${t.id}/moderate`, {
                                isHidden: !t.isHidden,
                              });
                              loadAllAdminData();
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                              t.isHidden
                                ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                                : 'bg-slate-950 border-slate-700 text-slate-300 hover:text-white'
                            }`}
                          >
                            {t.isHidden ? 'Unhide' : 'Hide'}
                          </button>
                          {t.status !== 'SUSPENDED' ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSuspendTarget(t);
                                setSuspendReasonText(t.suspendedReason || '');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 hover:bg-rose-500/25 text-[11px] font-bold"
                            >
                              Suspend
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={async () => {
                                await api.patch(`/admin/tournaments/${t.id}/moderate`, {
                                  status: 'UPCOMING',
                                  suspendedReason: null,
                                });
                                loadAllAdminData();
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold"
                            >
                              Restore
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              await api.patch(`/admin/tournaments/${t.id}/moderate`, {
                                status: 'CANCELLED',
                                isHidden: true,
                              });
                              loadAllAdminData();
                            }}
                            className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[11px] font-bold"
                          >
                            Archive
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm(`Permanently delete tournament "${t.title}"? This removes its fixtures and registrations.`)) return;
                              await api.delete(`/admin/tournaments/${t.id}`);
                              loadAllAdminData();
                            }}
                            className="px-2.5 py-1 rounded-lg bg-red-500/20 border border-red-500/40 text-red-300 text-[11px] font-bold"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={t.status}
                          onChange={async (e) => {
                            await api.patch(`/admin/tournaments/${t.id}/status`, { status: e.target.value });
                            loadAllAdminData();
                          }}
                          className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white"
                        >
                          <option value="DRAFT">DRAFT</option>
                          <option value="UPCOMING">UPCOMING</option>
                          <option value="ONGOING">ONGOING</option>
                          <option value="COMPLETED">COMPLETED</option>
                          <option value="SUSPENDED">SUSPENDED</option>
                          <option value="CANCELLED">CANCELLED</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {suspendTarget && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await api.patch(`/admin/tournaments/${suspendTarget.id}/moderate`, {
                    status: 'SUSPENDED',
                    suspendedReason: suspendReasonText.trim() || 'Suspended by Main Admin moderation',
                  });
                  setSuspendTarget(null);
                  setSuspendReasonText('');
                  loadAllAdminData();
                }}
                className="bg-rose-950/25 border border-rose-500/40 rounded-2xl p-4 space-y-3 text-xs"
              >
                <div className="font-black text-rose-300">
                  Suspend &quot;{suspendTarget.title}&quot; (Reason shown to organiser)
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    required
                    value={suspendReasonText}
                    onChange={(e) => setSuspendReasonText(e.target.value)}
                    placeholder="Reason for suspension (e.g., Unverified entry fee details)"
                    className="flex-1 min-w-0 w-full sm:min-w-[240px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  />
                  <button type="submit" className="px-4 py-2 rounded-xl bg-rose-600 text-white font-black">
                    Confirm Suspend
                  </button>
                  <button
                    type="button"
                    onClick={() => setSuspendTarget(null)}
                    className="px-3 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* Uploaded Tournament Gallery Moderation */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <h4 className="text-sm font-black text-white">
                Tournament Gallery &amp; Media Moderation ({tournamentMediaList.length})
              </h4>
              {tournamentMediaList.length === 0 ? (
                <p className="text-xs text-slate-400">No tournament gallery photos uploaded yet.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  {tournamentMediaList.map((m) => (
                    <div key={m.id} className="rounded-xl border border-slate-800 bg-slate-950 overflow-hidden">
                      <img src={m.url} alt={m.title || 'Tournament media'} className="w-full h-32 object-cover" />
                      <div className="p-3 space-y-2">
                        <div className="font-bold text-white truncate">{m.title || 'Untitled Moment'}</div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {m.tournament?.title || m.tournamentId} • <strong className="text-amber-300">{m.moderationStatus}</strong>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {m.moderationStatus !== 'APPROVED' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await api.patch(`/tournament-os/${m.tournamentId}/media/${m.id}/moderate`, {
                                  moderationStatus: 'APPROVED',
                                });
                                loadAllAdminData();
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-bold"
                            >
                              Approve
                            </button>
                          )}
                          {m.moderationStatus !== 'HIDDEN' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await api.patch(`/tournament-os/${m.tournamentId}/media/${m.id}/moderate`, {
                                  moderationStatus: 'HIDDEN',
                                });
                                loadAllAdminData();
                              }}
                              className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 font-bold"
                            >
                              Hide
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              await api.delete(`/tournament-os/${m.tournamentId}/media/${m.id}`);
                              loadAllAdminData();
                            }}
                            className="ml-auto px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 font-bold"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'trials' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-white">Trial Bookings &amp; Enquiries ({trialsList.length})</h3>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 uppercase tracking-wider">
                    <th className="px-4 py-3">Applicant</th>
                    <th className="px-4 py-3">Academy / Sport</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Submitted</th>
                    <th className="px-4 py-3 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {trialsList.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        No trial bookings found.
                      </td>
                    </tr>
                  ) : (
                    trialsList.map((tr: any) => (
                      <tr key={tr.id} className="hover:bg-slate-950/60">
                        <td className="px-4 py-3">
                          <div className="font-bold text-white">{tr.participantName || 'Applicant'}</div>
                          <div className="text-[11px] text-slate-400">{tr.guardianName ? `Guardian: ${tr.guardianName}` : ''}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-200">{tr.academy?.name || 'Academy'}</div>
                          <div className="text-[11px] text-slate-400">{tr.sport || tr.academy?.sport || 'Multi-Sport'}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-200 font-bold text-[10px]">
                            {tr.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-400">
                          {tr.createdAt ? new Date(tr.createdAt).toLocaleDateString() : '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {tr.status !== 'ARCHIVED' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await api.patch(`/admin/trials/${tr.id}/archive`);
                                  loadAllAdminData();
                                }}
                                className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[11px] font-bold"
                              >
                                Archive
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={async () => {
                                if (!window.confirm('Permanently delete this trial booking?')) return;
                                await api.delete(`/admin/trials/${tr.id}`);
                                loadAllAdminData();
                              }}
                              className="px-2.5 py-1 rounded-lg bg-red-500/20 border border-red-500/40 text-red-300 text-[11px] font-bold"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'audit-logs' && <AdminAuditLogsPanel />}

        {activeTab === 'media' && <MediaLibraryPanel />}

        {activeTab === 'officials' && (
          <EntityManagerPanel
            entityType="officials"
            title="Officials & Scorers Directory"
            subtitle="Create, edit, verify, feature, suspend, inspect audit history, and export CSV"
            userRole={user?.role}
            switcherTypes={[
              { type: 'officials', label: 'Match Officials' },
              { type: 'scorers', label: 'Certified Scorers' },
            ]}
            onChanged={loadAllAdminData}
          />
        )}

        {activeTab === 'programs' && (
          <EntityManagerPanel
            entityType="camps"
            title="Camps, Courses & Facilities"
            subtitle="Create, edit, feature, hide, suspend, inspect history, and export CSV"
            userRole={user?.role}
            switcherTypes={[
              { type: 'camps', label: 'Training Camps' },
              { type: 'courses', label: 'Training Courses' },
              { type: 'facilities', label: 'Sports Facilities' },
            ]}
            onChanged={loadAllAdminData}
          />
        )}

        {activeTab === 'banners' && <AdminCurationPanel onChanged={loadAllAdminData} />}

        {activeTab === 'settings' && <AdminSettingsPanel onChanged={loadAllAdminData} />}

        {activeTab === 'roles' && <AdminRbacPanel userRole={user?.role} />}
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
    </AdminShell>
  );
};
