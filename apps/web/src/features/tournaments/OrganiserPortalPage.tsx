import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { PROFILE_THEMES, draftTamilText, getTournamentFormatsForSport } from '@sports-ghuru/shared';
import { TournamentPosterStudio } from '../../components/tournaments/TournamentPosterStudio.js';
import { TournamentCelebrationAndMemories } from '../../components/tournaments/TournamentCelebrationAndMemories.js';
import { OrganiserPowerPackPanel } from '../../components/tournaments/OrganiserPowerPackPanel.js';
import { getProfileTheme } from '../../components/athletes/AthleteTradingCard.js';
import { VerificationPassModal } from '../../components/common/VerificationPassModal.js';
import { CheckInQr } from '../../components/common/CheckInQr.js';
import { MatchVerificationQueuePanel } from '../../components/matches/MatchVerificationQueuePanel.js';
import { TournamentCreationWizard } from '../../components/tournaments/TournamentCreationWizard.js';
import { TournamentLogoBadge } from '../../components/tournaments/TournamentLogoStudio.js';
import {
  FormatBuilderConfig,
  MidTournamentShortenPanel,
  ScheduleConflictAlert,
  TournamentFormatBuilderStep,
  createDefaultFormatConfig,
} from '../../components/tournaments/TournamentFormatBuilderStep.js';
import { TournamentTeamsPanel } from '../../components/tournaments/TournamentTeamsPanel.js';
import { TournamentScorersPanel } from '../../components/tournaments/TournamentScorersPanel.js';
import { AiLogoStudioModal } from '../../components/common/AiLogoStudioModal.js';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Edit3,
  ExternalLink,
  Lock,
  MapPin,
  Plus,
  QrCode,
  Radio,
  Share2,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  QuietActionButton,
  RescueCard,
  RescueSection,
  SelectField,
} from '../../components/ui/RescuePrimitives.js';

const ORGANISER_CRESTS = [
  { id: 'cup', label: 'Championship Cup', emoji: '🏆' },
  { id: 'league', label: 'League Commissioner', emoji: '🏟️' },
  { id: 'grassroots', label: 'Grassroots Host', emoji: '🔥' },
];

export const OrganiserPortalPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [activeDraft, setActiveDraft] = useState<any | null>(null);
  const [orgTheme, setOrgTheme] = useState<string>('GOLD_CHAMPION');
  const [orgCrest, setOrgCrest] = useState<string>('cup');
  const [showQrPass, setShowQrPass] = useState<boolean>(false);
  const [scanInputs, setScanInputs] = useState<Record<string, string>>({});
  const [checkInMsg, setCheckInMsg] = useState<string>('');
  const [openQrFor, setOpenQrFor] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<'events' | 'teams_scorers' | 'venues' | 'fixtures' | 'standings' | 'verification' | 'completion' | 'power_pack'>('events');
  const [mobileSection, setMobileSection] = useState<'home' | 'work'>('home');
  const [mobileFocusSub, setMobileFocusSub] = useState<'teams' | 'scorers' | null>(null);
  const [scorersCount, setScorersCount] = useState<number>(0);
  const [completionForm, setCompletionForm] = useState({
    championTeamName: '',
    championTeamNameTa: '',
    runnerUpTeamName: '',
    finalMvpName: '',
    playerOfTournament: '',
    wishesEn: '',
    wishesTa: '',
    checklist: {
      finalResultConfirmed: true,
      awardsConfirmed: true,
      photosUploaded: true,
      thankYouPrepared: true,
    },
    awards: [] as Array<{ label: string; winnerName: string; prize: string }>,
  });
  const [completionResult, setCompletionResult] = useState<any | null>(null);
  const [completionMedia, setCompletionMedia] = useState<any[]>([]);
  const [completingTournament, setCompletingTournament] = useState(false);
  const [portalPosterOpen, setPortalPosterOpen] = useState(false);
  const [aiLogoOpen, setAiLogoOpen] = useState(false);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>('');
  const [venuesList, setVenuesList] = useState<any[]>([]);
  const [officialsList, setOfficialsList] = useState<any[]>([]);
  const [fixturesList, setFixturesList] = useState<any[]>([]);
  const [standingsList, setStandingsList] = useState<any[]>([]);
  const [venueForm, setVenueForm] = useState({ name: '', courtOrGround: 'Ground 1', capacity: 200 });
  const [officialForm, setOfficialForm] = useState({ fullName: '', role: 'UMPIRE', contactPhone: '', certification: '' });
  const [fixtureFormat, setFixtureFormat] = useState<string>('KNOCKOUT');
  const [customTeamsText, setCustomTeamsText] = useState('');
  const [messageKind, setMessageKind] = useState<'success' | 'error'>('success');
  const [stagesList, setStagesList] = useState<any[]>([]);
  const [teamsList, setTeamsList] = useState<any[]>([]);
  const [rulesList, setRulesList] = useState<any[]>([]);
  const [ruleAcksList, setRuleAcksList] = useState<any[]>([]);
  const [formatSummary, setFormatSummary] = useState<{ summaryEn: string; summaryTa: string } | null>(null);
  const [portalFormatCfg, setPortalFormatCfg] = useState<FormatBuilderConfig>(() => createDefaultFormatConfig('Cricket'));
  const [showAdvancedFormat, setShowAdvancedFormat] = useState<boolean>(false);
  const [scheduleConflicts, setScheduleConflicts] = useState<any[]>([]);
  const [autoSchedForm, setAutoSchedForm] = useState({
    startDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    startTime: '09:00',
    matchDurationMin: 45,
    gapMin: 15,
    groundsText: 'Ground 1, Ground 2',
  });
  const [swapSelection, setSwapSelection] = useState<{ fixtureId: string; slot: 'home' | 'away'; label: string } | null>(null);
  const [reEntryTeamId, setReEntryTeamId] = useState<string>('');
  const [reEntryPayStatus, setReEntryPayStatus] = useState<'PAID' | 'PENDING' | 'WAIVED'>('PAID');
  const [portalNoticeText, setPortalNoticeText] = useState<string>('');

  const loadMyTournaments = async () => {
    setLoading(true);
    try {
      const res = await api.get('/tournaments/my');
      if (res.data.success) {
        const list = res.data.data || [];
        setTournaments(list);
        if (!selectedTournamentId && list.length > 0) {
          setSelectedTournamentId(list[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load organiser tournaments', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) loadMyTournaments();
    else setLoading(false);
  }, [isAuthenticated]);

  const loadTournamentOsData = async (tId: string) => {
    if (!tId) return;
    try {
      const [vRes, oRes, fRes, sRes, stRes, tmRes, rlRes, sumRes, ackRes, medRes, scRes] = await Promise.all([
        api.get(`/tournament-os/${tId}/venues`),
        api.get(`/tournament-os/${tId}/officials`),
        api.get(`/tournament-os/${tId}/fixtures`),
        api.get(`/tournament-os/${tId}/standings`),
        api.get(`/tournament-os/${tId}/stages`),
        api.get(`/tournament-os/${tId}/teams`),
        api.get(`/tournament-os/${tId}/rules`),
        api.get(`/tournament-os/${tId}/summary`),
        api.get(`/tournament-os/${tId}/rules-ack`).catch(() => ({ data: { success: false, data: [] } })),
        api.get(`/tournament-os/${tId}/media`).catch(() => ({ data: { success: false, data: [] } })),
        api.get(`/tournament-os/${tId}/scorers`).catch(() => ({ data: { success: false, data: [] } })),
      ]);
      if (vRes.data.success) setVenuesList(vRes.data.data || []);
      if (oRes.data.success) setOfficialsList(oRes.data.data || []);
      if (fRes.data.success) {
        const fxList = fRes.data.data || [];
        setFixturesList(fxList);
        const finalFx =
          fxList.find((f: any) => /^final$/i.test(String(f.roundName || '')) && f.status === 'COMPLETED') ||
          fxList.filter((f: any) => f.status === 'COMPLETED' && !f.isBye).slice(-1)[0];
        if (finalFx?.winnerName) {
          const runner =
            finalFx.winnerName === finalFx.team1Name ? finalFx.team2Name : finalFx.team1Name;
          setCompletionForm((prev) => ({
            ...prev,
            championTeamName: prev.championTeamName || finalFx.winnerName,
            championTeamNameTa: prev.championTeamNameTa || draftTamilText(finalFx.winnerName),
            runnerUpTeamName: prev.runnerUpTeamName || runner || '',
            finalMvpName: prev.finalMvpName || finalFx.mvpPlayerName || '',
          }));
        }
      }
      if (sRes.data.success) setStandingsList(sRes.data.data || []);
      if (stRes.data.success) setStagesList(stRes.data.data || []);
      if (tmRes.data.success) setTeamsList(tmRes.data.data || []);
      if (rlRes.data.success) setRulesList(rlRes.data.data || []);
      if (sumRes.data.success) setFormatSummary(sumRes.data.data || null);
      if (ackRes.data?.success) setRuleAcksList(ackRes.data.data || []);
      if (medRes.data?.success) setCompletionMedia(medRes.data.data || []);
      if (scRes.data?.success) setScorersCount((scRes.data.data || []).length);
    } catch (err) {
      console.error('Failed to load tournament OS data', err);
    }
  };

  useEffect(() => {
    if (selectedTournamentId) {
      loadTournamentOsData(selectedTournamentId);
      const t = tournaments.find((item) => item.id === selectedTournamentId);
      if (t?.sport) {
        setPortalFormatCfg(createDefaultFormatConfig(t.sport));
      }
      const sportFmts = getTournamentFormatsForSport(t?.sport);
      if (t?.competitionFormat && sportFmts.some((f) => f.code === t.competitionFormat)) {
        setFixtureFormat(t.competitionFormat);
      } else if (sportFmts.length > 0 && !sportFmts.some((f) => f.code === fixtureFormat)) {
        setFixtureFormat(sportFmts[0].code);
      }
    }
  }, [selectedTournamentId, tournaments]);

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center px-4 text-center">
        <Lock className="w-12 h-12 text-amber-400 mb-3" />
        <h2 className="text-2xl font-black text-white">Tournament Organiser Studio</h2>
        <p className="text-sm text-slate-400 mt-2 max-w-md">
          Log in as a Tournament Organiser to launch tournaments, manage team entries, and run live match scoring.
        </p>
        <Link to="/login" className="mt-5 px-6 py-2.5 bg-amber-400 text-slate-950 font-black rounded-xl text-xs">
          Log In
        </Link>
      </div>
    );
  }

  const totalEntries = tournaments.reduce((acc, t) => acc + (t.registrations?.length ?? t.registeredCount ?? 0), 0);
  const selectedTournament = tournaments.find((t) => t.id === selectedTournamentId) || tournaments[0] || null;
  const pendingFeeCount = teamsList.filter(
    (tm) => tm.paymentStatus === 'PENDING' || tm.paymentStatus === 'PARTIAL'
  ).length;
  const liveFixtureCount = fixturesList.filter((fx) => fx.status === 'LIVE').length;
  const scheduledFixtureCount = fixturesList.filter(
    (fx) => fx.status !== 'COMPLETED' && !fx.isBye && fx.team2Name !== 'BYE'
  ).length;

  const openMobileTask = (
    tab: typeof activeTab,
    focusSub: 'teams' | 'scorers' | null = null
  ) => {
    setActiveTab(tab);
    setMobileFocusSub(focusSub);
    setMobileSection('work');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div
      className="min-h-screen w-full overflow-x-hidden py-5 sm:py-8 pb-24"
      style={{ background: 'var(--bg)', color: 'var(--ink)' }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5 sm:space-y-6 min-w-0">
        {/* Desktop Header */}
        <div className="hidden md:flex sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-black text-amber-400 uppercase tracking-widest">ORGANISER STUDIO • EVENT OS</span>
            <h1 className="text-3xl font-black text-white mt-1">Tournament Command Center</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowQrPass(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-slate-900 border border-slate-700 hover:border-amber-400 text-amber-300 font-bold text-xs rounded-xl"
            >
              <QrCode className="w-4 h-4" /> QR Organiser Pass
            </button>
            <Link
              to="/matches"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-bold text-xs rounded-xl"
            >
              <Radio className="w-4 h-4" /> Launch Live Scoring
            </Link>
            <Link
              to="/tournaments"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-slate-900 border border-slate-700 text-white font-bold text-xs rounded-xl"
            >
              <ExternalLink className="w-4 h-4 text-amber-400" /> Public Tournaments
            </Link>
          </div>
        </div>

        {/* Mobile Compact Header */}
        <div className="md:hidden flex items-center justify-between gap-2">
          {mobileSection === 'work' ? (
            <QuietActionButton
              type="button"
              onClick={() => {
                setMobileSection('home');
                setMobileFocusSub(null);
              }}
            >
              <ArrowLeft className="w-4 h-4" /> Portal Home
            </QuietActionButton>
          ) : (
            <div>
              <p className="text-[12px] font-bold text-[#047857] dark:text-emerald-400 uppercase tracking-wider">
                Organiser Portal
              </p>
              <h1 className="sg-title-screen">What do you want to do?</h1>
            </div>
          )}

          <QuietActionButton
            type="button"
            onClick={() => {
              setActiveDraft(null);
              openMobileTask('events');
            }}
          >
            <Plus className="w-4 h-4 text-emerald-400" /> New Event
          </QuietActionButton>
        </div>

        {/* Mobile Task-Based Home */}
        {mobileSection === 'home' && (
          <div className="md:hidden space-y-6">
            {selectedTournament ? (
              <>
                {/* 1. Tournament Selector Card */}
                <RescueCard className="space-y-3">
                  <div className="flex items-center gap-3">
                    <TournamentLogoBadge
                      logoUrl={selectedTournament.logoUrl}
                      logoConfig={selectedTournament.logoConfig}
                      title={selectedTournament.title}
                      sport={selectedTournament.sport}
                      size={48}
                    />
                      <div className="min-w-0 flex-1">
                      <p className="text-[12px] font-bold text-[#047857] dark:text-emerald-400 uppercase tracking-wider">
                        {selectedTournament.sport} · {selectedTournament.status}
                      </p>
                      <p className="text-[17px] font-extrabold truncate">
                        {selectedTournament.title}
                      </p>
                      <p className="sg-helper truncate">
                        {selectedTournament.startDate} · {selectedTournament.venue}
                      </p>
                      <button
                        type="button"
                        onClick={() => setAiLogoOpen(true)}
                        className="mt-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-[11px] font-black inline-flex items-center gap-1"
                      >
                        <Sparkles className="w-3 h-3" /> AI Logo Studio
                      </button>
                    </div>
                  </div>

                  {tournaments.length > 1 && (
                    <SelectField
                      aria-label="Select tournament"
                      value={selectedTournamentId}
                      onChange={(e) => setSelectedTournamentId(e.target.value)}
                    >
                      {tournaments.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                    </SelectField>
                  )}
                </RescueCard>

                {/* 2. Primary Task Actions */}
                <RescueCard>
                  <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                    <button
                      type="button"
                      onClick={() => openMobileTask('teams_scorers', 'teams')}
                      className="w-full py-3.5 first:pt-0 flex items-center justify-between gap-3 text-left min-h-[60px]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Users className="w-5 h-5 text-[#047857] dark:text-emerald-400 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[16px] font-bold">Add Teams</p>
                          {(pendingFeeCount > 0 || teamsList.length === 0) && (
                            <p className="text-[13px] text-amber-500 font-semibold truncate">
                              {pendingFeeCount > 0
                                ? `${pendingFeeCount} teams payment pending`
                                : 'No teams added yet'}
                            </p>
                          )}
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 shrink-0" style={{ color: 'var(--muted)' }} />
                    </button>

                    <button
                      type="button"
                      onClick={() => openMobileTask('fixtures')}
                      className="w-full py-3.5 flex items-center justify-between gap-3 text-left min-h-[60px]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Radio className="w-5 h-5 text-[#047857] dark:text-emerald-400 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[16px] font-bold">
                            Today&apos;s Matches / Start Match
                          </p>
                          {(liveFixtureCount > 0 || scheduledFixtureCount > 0 || fixturesList.length === 0) && (
                            <p
                              className={`text-[13px] font-semibold truncate ${
                                liveFixtureCount > 0 ? 'text-rose-500' : ''
                              }`}
                              style={liveFixtureCount === 0 ? { color: 'var(--muted)' } : undefined}
                            >
                              {liveFixtureCount > 0
                                ? `${liveFixtureCount} live match(es) running`
                                : scheduledFixtureCount > 0
                                ? `${scheduledFixtureCount} match(es) scheduled`
                                : 'Generate fixture draw first'}
                            </p>
                          )}
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 shrink-0" style={{ color: 'var(--muted)' }} />
                    </button>

                    <button
                      type="button"
                      onClick={() => openMobileTask('teams_scorers', 'scorers')}
                      className="w-full py-3.5 flex items-center justify-between gap-3 text-left min-h-[60px]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <UserPlus className="w-5 h-5 text-[#047857] dark:text-emerald-400 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[16px] font-bold">Assign Scorer</p>
                          {scorersCount === 0 && (
                            <p className="text-[13px] text-amber-500 font-semibold truncate">
                              No scorer invited yet
                            </p>
                          )}
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 shrink-0" style={{ color: 'var(--muted)' }} />
                    </button>

                    <button
                      type="button"
                      onClick={() => setPortalPosterOpen(true)}
                      className="w-full py-3.5 flex items-center justify-between gap-3 text-left min-h-[60px]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Share2 className="w-5 h-5 text-[#047857] dark:text-emerald-400 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[16px] font-bold">Share Tournament</p>
                          <p className="sg-helper truncate">
                            WhatsApp invite, poster &amp; QR code
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 shrink-0" style={{ color: 'var(--muted)' }} />
                    </button>

                    <Link
                      to={`/tournaments/${selectedTournament.slug}`}
                      className="w-full py-3.5 last:pb-0 flex items-center justify-between gap-3 text-left min-h-[60px]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ExternalLink className="w-5 h-5 text-[#047857] dark:text-emerald-400 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[16px] font-bold">View Public Page</p>
                          <p className="sg-helper truncate">
                            See live scores &amp; public bracket
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 shrink-0" style={{ color: 'var(--muted)' }} />
                    </Link>
                  </div>
                </RescueCard>
              </>
            ) : (
              <RescueCard className="space-y-3 text-center py-6">
                <Trophy className="w-9 h-9 text-amber-500 mx-auto" />
                <p className="text-[17px] font-extrabold">Launch your first tournament</p>
                <p className="sg-helper">
                  Set sport presets, rules, teams, and scorers in under 3 minutes.
                </p>
                <button
                  type="button"
                  onClick={() => openMobileTask('events')}
                  className="sg-btn-primary w-full"
                >
                  Create Tournament
                </button>
              </RescueCard>
            )}

            {/* 3. Manage List (All 7 areas + QR Check-in, Verification & Completion) */}
            <RescueSection title="Manage">
              <RescueCard>
                <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                  {[
                    {
                      label: 'Create / Resume Tournaments & Drafts',
                      sub: `${tournaments.length} event(s)`,
                      onTap: () => openMobileTask('events'),
                    },
                    {
                      label: 'QR Check-In & Registered Entries',
                      sub: `${totalEntries} total entries`,
                      onTap: () => openMobileTask('events'),
                    },
                    {
                      label: 'Venues & Officials',
                      sub: `${venuesList.length} venues · ${officialsList.length} officials`,
                      onTap: () => openMobileTask('venues'),
                    },
                    {
                      label: 'Points Table & Standings',
                      sub: `${standingsList.length} ranked team(s)`,
                      onTap: () => openMobileTask('standings'),
                    },
                    {
                      label: 'Match Result Verification',
                      sub: 'Approve & lock final scores',
                      onTap: () => openMobileTask('verification'),
                    },
                    {
                      label: 'Completion & Champion Ceremony',
                      sub: 'Crown winner, awards & thank-you message',
                      onTap: () => openMobileTask('completion'),
                    },
                    {
                      label: 'Organiser QR Pass',
                      sub: 'Show credential pass',
                      onTap: () => setShowQrPass(true),
                    },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.onTap}
                      className="w-full py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-left min-h-[52px]"
                    >
                      <div className="min-w-0">
                        <p className="text-[15px] font-bold truncate">{item.label}</p>
                        <p className="sg-helper truncate">{item.sub}</p>
                      </div>
                      <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--muted)' }} />
                    </button>
                  ))}
                </div>
              </RescueCard>
            </RescueSection>
          </div>
        )}

        {/* Organiser Brand Pass (Desktop Only so mobile home stays task-focused) */}
        <div className="hidden md:block">
        {(() => {
          const theme = getProfileTheme(orgTheme);
          const crest = ORGANISER_CRESTS.find((c) => c.id === orgCrest) || ORGANISER_CRESTS[0];
          return (
            <div
              style={{
                background: theme.cardCss,
                borderColor: theme.borderHex,
                boxShadow: `0 20px 50px -12px ${theme.borderHex}40`,
              }}
              className="rounded-3xl border-2 p-4 sm:p-6 text-white shadow-2xl space-y-4 transition-all overflow-hidden"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                  <div
                    style={{ borderColor: theme.borderHex }}
                    className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-black/35 border-2 flex items-center justify-center text-2xl sm:text-3xl shrink-0"
                  >
                    {crest.emoji}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span
                      className="text-[11px] font-black uppercase tracking-wider flex items-center gap-1 flex-wrap"
                      style={{ color: theme.accentHex }}
                    >
                      <Sparkles className="w-3 h-3 shrink-0" /> {crest.label} • Official Organiser Pass
                    </span>
                    <h2 className="text-lg sm:text-2xl font-black truncate">{user?.fullName || 'Tournament Organiser'}</h2>
                    <p className="text-xs text-slate-300">
                      {(user as any)?.isOrganiserVerified ? 'Verified Organiser Account' : 'Sports Ghuru Organiser'}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:flex sm:gap-4 shrink-0">
                  <div className="bg-black/30 border border-white/10 rounded-2xl px-3 sm:px-4 py-2 text-center">
                    <div className="text-lg sm:text-xl font-black" style={{ color: theme.accentHex }}>{tournaments.length}</div>
                    <div className="text-[10px] sm:text-xs uppercase text-slate-300 font-bold">Events Hosted</div>
                  </div>
                  <div className="bg-black/30 border border-white/10 rounded-2xl px-3 sm:px-4 py-2 text-center">
                    <div className="text-lg sm:text-xl font-black text-emerald-300">{totalEntries}</div>
                    <div className="text-[10px] sm:text-xs uppercase text-slate-300 font-bold">Total Entries</div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 pt-3 border-t border-white/10">
                <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-stretch gap-1.5 w-full sm:w-auto">
                  {ORGANISER_CRESTS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setOrgCrest(c.id)}
                      className={`px-2 py-2 sm:px-2.5 sm:py-1 rounded-xl sm:rounded-lg text-[11px] sm:text-xs font-bold border text-center leading-tight min-h-[40px] sm:min-h-0 flex items-center justify-center gap-1 ${
                        orgCrest === c.id ? 'bg-white/20 border-white text-white' : 'bg-black/25 border-white/10 text-slate-300'
                      }`}
                    >
                      <span aria-hidden="true">{c.emoji}</span>
                      <span className="truncate">{c.label}</span>
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  {PROFILE_THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setOrgTheme(t.id)}
                      title={t.name}
                      style={{
                        background: t.swatchCss,
                        borderColor: orgTheme === t.id ? '#ffffff' : t.borderHex,
                      }}
                      className={`w-6 h-6 rounded-full border-2 transition-all ${orgTheme === t.id ? 'scale-110' : 'opacity-75'}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          );
        })()}
        </div>

        <VerificationPassModal
          isOpen={showQrPass}
          onClose={() => setShowQrPass(false)}
          passType="ATHLETE"
          title={user?.fullName || 'Tournament Organiser'}
          subtitle={`${tournaments.length} Tournaments Hosted • ${totalEntries} Entries`}
          codeValue={user?.id ? `SG-ORG-${user.id.slice(0, 8).toUpperCase()}` : 'SG-ORGANISER'}
          badgeText="OFFICIAL ORGANISER"
        />

        {message && (
          <div
            role={messageKind === 'error' ? 'alert' : 'status'}
            className={`px-4 py-3 rounded-xl text-xs font-bold flex items-center gap-2 border ${
              messageKind === 'error'
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
            }`}
          >
            {messageKind === 'error' ? <AlertTriangle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />} {message}
          </div>
        )}

        {/* Desktop Tournament OS Navigation & Selected Tournament */}
        <div className="hidden md:flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {[
              { id: 'events', label: `Tournaments & Entries (${tournaments.length})` },
              { id: 'teams_scorers', label: `Teams & Scorers (${teamsList.length})` },
              { id: 'venues', label: `Venues & Officials (${venuesList.length + officialsList.length})` },
              { id: 'fixtures', label: `Fixtures & Draws (${fixturesList.length})` },
              { id: 'standings', label: `Points Table (${standingsList.length})` },
              { id: 'verification', label: 'Match Result Verification' },
              { id: 'completion', label: 'Completion & Ceremony' },
              { id: 'power_pack', label: 'Power Pack & Broadcasts' },
            ].map((tb) => (
              <button
                key={tb.id}
                type="button"
                onClick={() => setActiveTab(tb.id as any)}
                className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-black whitespace-nowrap shrink-0 transition-all ${
                  activeTab === tb.id ? 'bg-amber-400 text-slate-950 shadow' : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                }`}
              >
                {tb.label}
              </button>
            ))}
          </div>

          {tournaments.length > 0 && activeTab !== 'events' && (
            <select
              value={selectedTournamentId}
              onChange={(e) => setSelectedTournamentId(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold"
            >
              {tournaments.map((t) => (
                <option key={t.id} value={t.id}>{t.title}</option>
              ))}
            </select>
          )}
        </div>

        <div className={mobileSection === 'home' ? 'hidden md:block space-y-6' : 'space-y-6'}>
        {activeTab === 'verification' && (
          <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-5">
            <MatchVerificationQueuePanel />
          </div>
        )}

        {activeTab === 'events' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: 5-STEP RESCUED CREATION WIZARD */}
          <div className="lg:col-span-7 min-w-0">
            <TournamentCreationWizard
              userFullName={user?.fullName}
              initialDraft={activeDraft}
              onPublishedOrSaved={async (saved, mode) => {
                setMessageKind('success');
                setMessage(
                  mode === 'draft'
                    ? `Draft "${saved?.title || 'Tournament'}" saved.`
                    : `Tournament "${saved?.title}" published! Players & teams can now view it.`
                );
                if (mode === 'published') setActiveDraft(null);
                await loadMyTournaments();
              }}
            />
          </div>

          {/* RIGHT: MY TOURNAMENTS & DRAFTS */}
          <div className="lg:col-span-5 space-y-4">
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-400" /> My Hosted Tournaments &amp; Drafts ({tournaments.length})
            </h3>
            {loading ? (
              <div className="p-8 text-center text-slate-400 text-xs">Loading tournaments...</div>
            ) : tournaments.length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
                No tournaments hosted yet. Complete the 5-step builder to launch your first tournament!
              </div>
            ) : (
              tournaments.map((t) => (
                <div key={t.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <TournamentLogoBadge
                        logoUrl={t.logoUrl}
                        logoConfig={t.logoConfig}
                        title={t.title}
                        sport={t.sport}
                        size={44}
                      />
                      <div className="min-w-0">
                        <Link to={`/tournaments/${t.slug}`} className="text-base font-black text-white hover:text-emerald-300 flex items-center gap-1.5">
                          <span className="truncate">{t.title}</span> <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        </Link>
                        {t.nameTa && <div className="text-[11px] text-emerald-300/90 font-semibold truncate">{t.nameTa}</div>}
                        <div className="text-slate-400 flex flex-wrap items-center gap-2 mt-1">
                          <span className="text-emerald-300 font-bold">{t.sport}</span>
                          <span>•</span>
                          <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {t.venue}, {t.city}</span>
                          <span>•</span>
                          <span>{t.startDate} → {t.endDate}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {t.status === 'DRAFT' && (
                        <button
                          type="button"
                          onClick={() => setActiveDraft(t)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-black text-[11px]"
                        >
                          <Edit3 className="w-3 h-3" /> Resume Draft
                        </button>
                      )}
                      <select
                        value={t.status}
                        onChange={async (e) => {
                          await api.patch(`/tournaments/${t.id}/status`, { status: e.target.value });
                          loadMyTournaments();
                        }}
                        className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-white font-bold"
                      >
                        <option value="DRAFT">DRAFT</option>
                        <option value="UPCOMING">UPCOMING</option>
                      <option value="ONGOING">ONGOING</option>
                      <option value="COMPLETED">COMPLETED</option>
                      <option value="CANCELLED">CANCELLED</option>
                    </select>
                    </div>
                  </div>

                  {(t.status === 'SUSPENDED' || t.suspendedReason) && (
                    <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-black uppercase text-rose-300">
                          Admin Moderation Notice ({t.status}):
                        </span>{' '}
                        {t.suspendedReason || 'This tournament has been suspended by a Sports Ghuru Admin.'}
                      </div>
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-800">
                    <div className="font-bold text-slate-300 mb-2 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-cyan-400" />
                      Registered Entries ({t.registrations?.length ?? t.registeredCount} / {t.maxParticipants})
                    </div>
                    {/* Scan / paste a participant check-in code */}
                    <form
                      className="mb-3 flex gap-2"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const token = (scanInputs[t.id] || '').trim();
                        if (!token) return;
                        try {
                          const res = await api.post(`/tournaments/${t.id}/check-in`, { token });
                          const reg = res.data?.data?.registration;
                          setCheckInMsg(
                            res.data?.data?.alreadyCheckedIn
                              ? `${reg?.teamOrParticipantName || 'Participant'} was already checked in.`
                              : `Checked in ${reg?.teamOrParticipantName || 'participant'} (${reg?.category || ''}).`
                          );
                          setScanInputs((prev) => ({ ...prev, [t.id]: '' }));
                          loadMyTournaments();
                        } catch (err: any) {
                          setCheckInMsg(err?.response?.data?.error?.message || 'Invalid check-in code for this tournament.');
                        }
                      }}
                    >
                      <input
                        value={scanInputs[t.id] || ''}
                        onChange={(e) => setScanInputs((prev) => ({ ...prev, [t.id]: e.target.value }))}
                        placeholder="Scan or paste check-in code (SGCI-…)"
                        aria-label="Check-in code"
                        className="flex-1 min-w-0 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                      <button type="submit" className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black inline-flex items-center gap-1.5 shrink-0">
                        <QrCode className="w-3.5 h-3.5" /> Check in
                      </button>
                    </form>
                    {checkInMsg && <p className="mb-3 text-xs font-bold text-emerald-300">{checkInMsg}</p>}
                    {t.registrations && t.registrations.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {t.registrations.map((r: any) => (
                          <div key={r.id} className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-bold text-white truncate">{r.teamOrParticipantName}</div>
                                <div className="text-xs text-slate-400 truncate">
                                  {r.category} • {r.contactPhone} • <span className="text-cyan-300">{r.status || 'CONFIRMED'}</span>
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-1 shrink-0 justify-end">
                                <span
                                  className={`px-2 py-0.5 rounded text-xs font-bold ${
                                    r.paymentStatus === 'PAID'
                                      ? 'bg-emerald-500/15 text-emerald-300'
                                      : r.paymentStatus === 'UNPAID'
                                        ? 'bg-amber-500/15 text-amber-300'
                                        : 'bg-slate-500/15 text-slate-300'
                                  }`}
                                >
                                  {r.paymentStatus === 'NOT_REQUIRED' ? 'Free entry' : r.paymentStatus}
                                </span>
                                {r.eligibilityStatus === 'FLAGGED' && (
                                  <span
                                    title={r.eligibilityNote || 'Category needs organiser review'}
                                    className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 text-xs font-bold inline-flex items-center gap-1"
                                  >
                                    <AlertTriangle className="w-3 h-3" /> Category check
                                  </span>
                                )}
                                {r.checkedInAt ? (
                                  <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-xs font-bold inline-flex items-center gap-1">
                                    <CheckCircle2 className="w-3 h-3" />
                                    In {new Date(r.checkedInAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        const res = await api.post(`/tournaments/registrations/${r.id}/check-in`);
                                        setCheckInMsg(`Checked in ${res.data?.data?.registration?.teamOrParticipantName || r.teamOrParticipantName}.`);
                                      } catch (err: any) {
                                        setCheckInMsg(err?.response?.data?.error?.message || 'Check-in failed.');
                                      }
                                      loadMyTournaments();
                                    }}
                                    className="px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-black"
                                  >
                                    Check in
                                  </button>
                                )}
                                {r.checkInToken && (
                                  <button
                                    type="button"
                                    onClick={() => setOpenQrFor((prev) => ({ ...prev, [r.id]: !prev[r.id] }))}
                                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-black inline-flex items-center gap-1"
                                    aria-expanded={Boolean(openQrFor[r.id])}
                                  >
                                    <QrCode className="w-3.5 h-3.5" /> QR
                                  </button>
                                )}
                                {r.status !== 'APPROVED' && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await api.patch(`/tournaments/registrations/${r.id}`, { status: 'APPROVED' });
                                      loadMyTournaments();
                                    }}
                                    className="px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-black"
                                  >
                                    Approve
                                  </button>
                                )}
                                {r.status !== 'REJECTED' && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await api.patch(`/tournaments/registrations/${r.id}`, { status: 'REJECTED' });
                                      loadMyTournaments();
                                    }}
                                    className="px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-black"
                                  >
                                    Reject
                                  </button>
                                )}
                              </div>
                            </div>
                            {openQrFor[r.id] && r.checkInToken && (
                              <div className="mt-3 flex justify-center border-t border-slate-800 pt-3">
                                <CheckInQr token={r.checkInToken} tournamentId={t.id} size={150} />
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">No entries registered yet.</p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
        )}

        {/* TAB: VENUES & OFFICIALS */}
        {activeTab === 'venues' && selectedTournamentId && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.post(`/tournament-os/${selectedTournamentId}/venues`, venueForm);
                setMessage('Venue added!');
                setVenueForm({ name: '', courtOrGround: 'Ground 1', capacity: 200 });
                loadTournamentOsData(selectedTournamentId);
              }}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3"
            >
              <h3 className="text-sm font-black text-white">Add Tournament Venue / Court</h3>
              <input type="text" required placeholder="Venue Name *" value={venueForm.name} onChange={(e) => setVenueForm({ ...venueForm, name: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
              <div className="grid grid-cols-2 gap-2">
                <input type="text" placeholder="Court / Ground" value={venueForm.courtOrGround} onChange={(e) => setVenueForm({ ...venueForm, courtOrGround: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
                <input type="number" placeholder="Capacity" value={venueForm.capacity} onChange={(e) => setVenueForm({ ...venueForm, capacity: Number(e.target.value) })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
              </div>
              <button type="submit" className="w-full py-2.5 bg-amber-400 text-slate-950 font-black rounded-xl">Add Venue</button>
              <div className="pt-2 space-y-1.5">
                {venuesList.map((v) => (
                  <div key={v.id} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex justify-between">
                    <span className="font-bold text-white">{v.name} ({v.courtOrGround})</span>
                    <span className="text-slate-400">Cap: {v.capacity}</span>
                  </div>
                ))}
              </div>
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.post(`/tournament-os/${selectedTournamentId}/officials`, officialForm);
                setMessage('Official / Scorer added!');
                setOfficialForm({ fullName: '', role: 'UMPIRE', contactPhone: '', certification: '' });
                loadTournamentOsData(selectedTournamentId);
              }}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3"
            >
              <h3 className="text-sm font-black text-white">Add Umpire, Referee or Scorer</h3>
              <input type="text" required placeholder="Official Full Name *" value={officialForm.fullName} onChange={(e) => setOfficialForm({ ...officialForm, fullName: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
              <div className="grid grid-cols-2 gap-2">
                <select value={officialForm.role} onChange={(e) => setOfficialForm({ ...officialForm, role: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white">
                  <option value="UMPIRE">UMPIRE</option>
                  <option value="REFEREE">REFEREE</option>
                  <option value="SCORER">SCORER</option>
                  <option value="MATCH_OFFICIAL">MATCH OFFICIAL</option>
                </select>
                <input type="tel" placeholder="Phone" value={officialForm.contactPhone} onChange={(e) => setOfficialForm({ ...officialForm, contactPhone: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
              </div>
              <button type="submit" className="w-full py-2.5 bg-blue-600 text-white font-black rounded-xl">Assign Official</button>
              <div className="pt-2 space-y-1.5">
                {officialsList.map((o) => (
                  <div key={o.id} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex justify-between">
                    <span className="font-bold text-white">{o.fullName}</span>
                    <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold text-xs">{o.role}</span>
                  </div>
                ))}
              </div>
            </form>
          </div>
        )}

        {/* TAB: TEAMS & SCORERS (PHASE 4) */}
        {activeTab === 'teams_scorers' && selectedTournamentId && (() => {
          const currentSelected = tournaments.find((item) => item.id === selectedTournamentId);
          return (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {mobileFocusSub !== 'scorers' && (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5">
                  <TournamentTeamsPanel
                    tournamentId={selectedTournamentId}
                    sport={currentSelected?.sport || 'Cricket'}
                    fixtures={fixturesList}
                    onStatusMessage={(msg) => {
                      setMessageKind('success');
                      setMessage(msg);
                      loadTournamentOsData(selectedTournamentId);
                    }}
                  />
                </div>
              )}
              {mobileFocusSub !== 'teams' && (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5">
                  <TournamentScorersPanel
                    tournamentId={selectedTournamentId}
                    tournamentTitle={currentSelected?.title || 'Tournament'}
                    tournamentSlug={currentSelected?.slug}
                    fixtures={fixturesList}
                    onStatusMessage={(msg) => {
                      setMessageKind('success');
                      setMessage(msg);
                      loadTournamentOsData(selectedTournamentId);
                    }}
                  />
                </div>
              )}
            </div>
          );
        })()}

        {/* TAB: FIXTURES & DRAWS */}
        {activeTab === 'fixtures' && selectedTournamentId && (() => {
          const selectedTournament = tournaments.find((item) => item.id === selectedTournamentId);
          const sportFormats = getTournamentFormatsForSport(selectedTournament?.sport);
          const currentFmt = sportFormats.find((f) => f.code === fixtureFormat) || sportFormats[0];
          return (
          <div className="space-y-4 text-xs">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[200px]">
                  <label className="block font-bold text-slate-300 mb-1">
                    {selectedTournament?.sport || 'Sport'} Competition Format
                  </label>
                  <select
                    value={fixtureFormat}
                    onChange={(e) => setFixtureFormat(e.target.value)}
                    className="w-full min-h-[42px] bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-bold"
                  >
                    {sportFormats.map((f) => (
                      <option key={f.code} value={f.code}>{f.label}</option>
                    ))}
                  </select>
                </div>
                <div className="flex-1 min-w-[220px]">
                  <label className="block font-bold text-slate-300 mb-1">Teams / Competitors (optional — defaults to entries)</label>
                  <input type="text" placeholder="e.g. Chepauk XI, Adyar Royals, Marina Strikers, Anna Nagar Stars" value={customTeamsText} onChange={(e) => setCustomTeamsText(e.target.value)} className="w-full min-h-[42px] bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
                </div>
              </div>
              {currentFmt && (
                <p className="text-xs text-amber-300 font-semibold">
                  {selectedTournament?.sport} Format Rule: {currentFmt.label} — {currentFmt.description}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    const customTeams = customTeamsText.split(',').map((s) => s.trim()).filter(Boolean);
                    await api.post(`/tournament-os/${selectedTournamentId}/fixtures/generate`, {
                      format: fixtureFormat,
                      customTeams: customTeams.length >= 2 ? customTeams : undefined,
                    });
                    setMessageKind('success');
                    setMessage('Fixtures & standings generated!');
                    loadTournamentOsData(selectedTournamentId);
                  } catch (err: any) {
                    setMessageKind('error');
                    setMessage(err.response?.data?.error?.message || 'Could not generate fixtures');
                  }
                }}
                className="px-4 py-2.5 bg-amber-400 text-slate-950 font-black rounded-xl"
              >
                Generate Fixtures
              </button>
              <button
                type="button"
                onClick={() => setShowAdvancedFormat((v) => !v)}
                className="px-4 py-2.5 bg-slate-800 border border-slate-700 text-white font-black rounded-xl"
              >
                {showAdvancedFormat ? 'Hide Format Builder' : 'Advanced Format, Committee & Re-entry Builder'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await api.post(`/tournament-os/${selectedTournamentId}/fixtures/advance-round`, {});
                    if (res.data.success) {
                      setMessageKind('success');
                      setMessage(`Generated ${res.data.data?.length || 0} next-round knockout fixture(s)!`);
                      loadTournamentOsData(selectedTournamentId);
                    }
                  } catch (err: any) {
                    setMessageKind('error');
                    setMessage(err.response?.data?.error?.message || 'Round not ready to advance yet.');
                  }
                }}
                className="px-4 py-2.5 bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-black rounded-xl"
              >
                Advance Knockout Round
              </button>
              </div>
              {formatSummary && (
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="text-[11px] font-black uppercase text-emerald-400">Active Bilingual Format Summary</div>
                  <p className="text-xs font-semibold text-white">{formatSummary.summaryEn}</p>
                  <p className="text-[11px] text-slate-400">{formatSummary.summaryTa}</p>
                </div>
              )}
            </div>

            {showAdvancedFormat && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
                <TournamentFormatBuilderStep
                  sport={tournaments.find((t: any) => t.id === selectedTournamentId)?.sport || 'Cricket'}
                  value={portalFormatCfg}
                  onChange={setPortalFormatCfg}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const customTeams = customTeamsText.split(',').map((s) => s.trim()).filter(Boolean);
                        await api.post(`/tournament-os/${selectedTournamentId}/format/generate`, {
                          formatType: portalFormatCfg.formatType,
                          registrationMode: portalFormatCfg.registrationMode,
                          fixedTeamCount: portalFormatCfg.fixedTeamCount,
                          drawMode: portalFormatCfg.drawMode,
                          groupCount: portalFormatCfg.groupCount,
                          topAdvancePerGroup: portalFormatCfg.topAdvancePerGroup,
                          committeeDirectEntryStage: portalFormatCfg.committeeDirectEntryStage,
                          committeeTeamName: portalFormatCfg.committeeTeamName,
                          reEntryEnabled: portalFormatCfg.reEntryEnabled,
                          reEntryFeeInr: portalFormatCfg.reEntryFeeInr,
                          reEntryMaxPerTeam: portalFormatCfg.reEntryMaxPerTeam,
                          reEntryCutoffStage: portalFormatCfg.reEntryCutoffStage,
                          stages: portalFormatCfg.stages,
                          forceRegenerate: true,
                          customTeams: customTeams.length >= 2 ? customTeams : undefined,
                        });
                        setMessageKind('success');
                        setMessage('Full multi-round bracket & stage rules generated cleanly!');
                        loadTournamentOsData(selectedTournamentId);
                      } catch (err: any) {
                        setMessageKind('error');
                        setMessage(err.response?.data?.error?.message || 'Could not generate bracket');
                      }
                    }}
                    className="px-4 py-2.5 bg-[#047857] hover:bg-[#064E3B] text-white font-black rounded-xl"
                  >
                    Save Stages &amp; Build Full Draw
                  </button>
                </div>
              </div>
            )}

            {/* Auto-Schedule + Conflict Detection */}
            {fixturesList.length > 0 && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-sm font-black text-white">Bulk Auto-Schedule &amp; Conflict Check</h4>
                  <span className="text-[11px] text-slate-400">Rules read by {ruleAcksList.length} captain(s)/player(s)</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <input
                    type="date"
                    value={autoSchedForm.startDate}
                    onChange={(e) => setAutoSchedForm((p) => ({ ...p, startDate: e.target.value }))}
                    className="px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                  <input
                    type="time"
                    value={autoSchedForm.startTime}
                    onChange={(e) => setAutoSchedForm((p) => ({ ...p, startTime: e.target.value }))}
                    className="px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                  <input
                    type="number"
                    min={10}
                    max={480}
                    value={autoSchedForm.matchDurationMin}
                    onChange={(e) => setAutoSchedForm((p) => ({ ...p, matchDurationMin: Number(e.target.value) || 45 }))}
                    placeholder="Match mins"
                    className="px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                  <input
                    type="number"
                    min={0}
                    max={180}
                    value={autoSchedForm.gapMin}
                    onChange={(e) => setAutoSchedForm((p) => ({ ...p, gapMin: Number(e.target.value) || 0 }))}
                    placeholder="Gap mins"
                    className="px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                  <input
                    type="text"
                    value={autoSchedForm.groundsText}
                    onChange={(e) => setAutoSchedForm((p) => ({ ...p, groundsText: e.target.value }))}
                    placeholder="Ground 1, Ground 2"
                    className="px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white col-span-2 sm:col-span-1"
                  />
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const grounds = autoSchedForm.groundsText.split(',').map((s) => s.trim()).filter(Boolean);
                      const res = await api.post(`/tournament-os/${selectedTournamentId}/fixtures/schedule`, {
                        autoSchedule: {
                          startDate: autoSchedForm.startDate,
                          startTime: autoSchedForm.startTime,
                          matchDurationMin: autoSchedForm.matchDurationMin,
                          gapMin: autoSchedForm.gapMin,
                          grounds: grounds.length ? grounds : ['Main Ground'],
                        },
                      });
                      setScheduleConflicts(res.data?.data?.conflicts || []);
                      setMessageKind('success');
                      setMessage(`Scheduled ${res.data?.data?.updatedCount || 0} upcoming fixture(s).`);
                      loadTournamentOsData(selectedTournamentId);
                    } catch (err: any) {
                      setMessageKind('error');
                      setMessage(err.response?.data?.error?.message || 'Could not auto-schedule fixtures');
                    }
                  }}
                  className="px-4 py-2 bg-[#047857] text-white font-black rounded-xl"
                >
                  Auto-Assign Dates, Times &amp; Grounds
                </button>
                <ScheduleConflictAlert conflicts={scheduleConflicts} />
              </div>
            )}

            {/* Mid-Tournament Shortening & Notice Draft Approval Queue */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <MidTournamentShortenPanel
                sport={tournaments.find((t: any) => t.id === selectedTournamentId)?.sport || 'Cricket'}
                stages={stagesList}
                onShorten={async (payload) => {
                  try {
                    const res = await api.post(`/tournament-os/${selectedTournamentId}/stages/shorten`, payload);
                    setMessageKind('success');
                    setMessage(
                      `Updated ${res.data?.data?.affectedScheduledFixtures ?? 0} unstarted match(es) & published official notice.`
                    );
                    loadTournamentOsData(selectedTournamentId);
                  } catch (err: any) {
                    setMessageKind('error');
                    setMessage(err.response?.data?.error?.message || 'Could not shorten stage');
                  }
                }}
              />

              {/* Re-entry Approval + Pending Notice Rules Queue */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
                <h4 className="text-sm font-black text-white">Re-entry &amp; Notice Rule Approvals</h4>
                {teamsList.length > 0 && tournaments.find((t: any) => t.id === selectedTournamentId)?.reEntryEnabled && (
                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                    <div className="text-[11px] font-black text-amber-400">Approve Team Re-entry Slot</div>
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={reEntryTeamId}
                        onChange={(e) => setReEntryTeamId(e.target.value)}
                        className="flex-1 min-w-[140px] px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                      >
                        <option value="">Select team...</option>
                        {teamsList.map((tm: any) => (
                          <option key={tm.id} value={tm.id}>
                            {tm.nameEn} ({tm.reEntryCount || 0} used)
                          </option>
                        ))}
                      </select>
                      <select
                        value={reEntryPayStatus}
                        onChange={(e) => setReEntryPayStatus(e.target.value as 'PAID' | 'PENDING' | 'WAIVED')}
                        className="px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                      >
                        <option value="PAID">Re-entry Fee PAID</option>
                        <option value="PENDING">PENDING</option>
                        <option value="WAIVED">WAIVED</option>
                      </select>
                      <button
                        type="button"
                        disabled={!reEntryTeamId}
                        onClick={async () => {
                          try {
                            await api.post(`/tournament-os/${selectedTournamentId}/re-entry`, {
                              tournamentTeamId: reEntryTeamId,
                              paymentStatus: reEntryPayStatus,
                            });
                            setMessageKind('success');
                            setMessage('Team re-entry approved and assigned cleanly.');
                            loadTournamentOsData(selectedTournamentId);
                          } catch (err: any) {
                            setMessageKind('error');
                            setMessage(err.response?.data?.error?.message || 'Re-entry approval failed');
                          }
                        }}
                        className="px-3 py-2 rounded-xl bg-amber-400 text-slate-950 font-black disabled:opacity-50"
                      >
                        Approve Re-entry
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <textarea
                    rows={2}
                    value={portalNoticeText}
                    onChange={(e) => setPortalNoticeText(e.target.value)}
                    placeholder="Paste tournament notice lines to extract pending drafts (requires your approval)..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={portalNoticeText.trim().length < 5}
                      onClick={async () => {
                        try {
                          const res = await api.post(`/tournament-os/${selectedTournamentId}/rules/extract-notice`, {
                            noticeText: portalNoticeText,
                          });
                          setPortalNoticeText('');
                          setMessageKind('success');
                          setMessage(`Extracted ${res.data?.data?.draftCount || 0} pending draft(s) for your review.`);
                          loadTournamentOsData(selectedTournamentId);
                        } catch (err: any) {
                          setMessageKind('error');
                          setMessage(err.response?.data?.error?.message || 'Notice extraction failed');
                        }
                      }}
                      className="px-3 py-2 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 font-black disabled:opacity-50"
                    >
                      Extract Draft Notice Rules
                    </button>
                    {rulesList.some((r: any) => !r.isApproved) && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await api.post(`/tournament-os/${selectedTournamentId}/rules/approve-notice`, {});
                            setMessageKind('success');
                            setMessage(`Approved & published ${res.data?.data?.approvedCount || 0} notice rule(s)!`);
                            loadTournamentOsData(selectedTournamentId);
                          } catch (err: any) {
                            setMessageKind('error');
                            setMessage(err.response?.data?.error?.message || 'Approval failed');
                          }
                        }}
                        className="px-3 py-2 rounded-xl bg-[#047857] text-white font-black"
                      >
                        Approve Pending Notice Drafts ({rulesList.filter((r: any) => !r.isApproved).length})
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {swapSelection && (
              <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-between text-xs">
                <span className="font-bold text-amber-200">
                  Swap selected: <strong>{swapSelection.label}</strong> — click another team slot below to swap, or Cancel.
                </span>
                <button
                  type="button"
                  onClick={() => setSwapSelection(null)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 text-white font-bold"
                >
                  Cancel
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {fixturesList.map((fx) => (
                <div key={fx.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-black uppercase text-amber-300">{fx.roundName} • Match #{fx.matchNumber}</span>
                    <div className="flex items-center gap-1.5">
                      {fx.isCommitteeSlot && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-black">COMMITTEE</span>
                      )}
                      {fx.isReEntrySlot && (
                        <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[10px] font-black">RE-ENTRY</span>
                      )}
                      {fx.shortenedReason && (
                        <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-black">SHORTENED</span>
                      )}
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-xs font-bold text-slate-200">{fx.status}</span>
                    </div>
                  </div>
                  <div className="text-sm font-black text-white flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={fx.status !== 'SCHEDULED'}
                      onClick={async () => {
                        if (!swapSelection) {
                          setSwapSelection({ fixtureId: fx.id, slot: 'home', label: `${fx.team1Name} (M#${fx.matchNumber})` });
                        } else {
                          try {
                            await api.post(`/tournament-os/${selectedTournamentId}/fixtures/swap`, {
                              sourceFixtureId: swapSelection.fixtureId,
                              sourceSlot: swapSelection.slot,
                              targetFixtureId: fx.id,
                              targetSlot: 'home',
                            });
                            setSwapSelection(null);
                            setMessageKind('success');
                            setMessage('Swapped draw slots!');
                            loadTournamentOsData(selectedTournamentId);
                          } catch (err: any) {
                            setSwapSelection(null);
                            setMessageKind('error');
                            setMessage(err.response?.data?.error?.message || 'Swap failed');
                          }
                        }
                      }}
                      className="text-left hover:text-amber-300 disabled:hover:text-white transition"
                      title={fx.status === 'SCHEDULED' ? 'Click to swap team slot' : undefined}
                    >
                      {fx.team1Name}
                    </button>
                    <span className="text-slate-500 text-xs">vs</span>
                    <button
                      type="button"
                      disabled={fx.status !== 'SCHEDULED'}
                      onClick={async () => {
                        if (!swapSelection) {
                          setSwapSelection({ fixtureId: fx.id, slot: 'away', label: `${fx.team2Name} (M#${fx.matchNumber})` });
                        } else {
                          try {
                            await api.post(`/tournament-os/${selectedTournamentId}/fixtures/swap`, {
                              sourceFixtureId: swapSelection.fixtureId,
                              sourceSlot: swapSelection.slot,
                              targetFixtureId: fx.id,
                              targetSlot: 'away',
                            });
                            setSwapSelection(null);
                            setMessageKind('success');
                            setMessage('Swapped draw slots!');
                            loadTournamentOsData(selectedTournamentId);
                          } catch (err: any) {
                            setSwapSelection(null);
                            setMessageKind('error');
                            setMessage(err.response?.data?.error?.message || 'Swap failed');
                          }
                        }
                      }}
                      className="text-right hover:text-amber-300 disabled:hover:text-white transition"
                      title={fx.status === 'SCHEDULED' ? 'Click to swap team slot' : undefined}
                    >
                      {fx.team2Name}
                    </button>
                  </div>
                  {(fx.scheduledDate || fx.groundOrCourt) && (
                    <div className="text-[11px] text-slate-400">
                      {fx.scheduledDate || ''} {fx.scheduledTime || ''} {fx.groundOrCourt ? `• ${fx.groundOrCourt}` : ''}
                    </div>
                  )}
                  {fx.winnerName && (
                    <div className="text-xs font-bold text-emerald-400">Winner: {fx.winnerName}</div>
                  )}
                  {fx.team2Name !== 'BYE' && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800">
                      {fx.scoringMatchId && (tournaments.find((t: any) => t.id === selectedTournamentId)?.organizerId === user?.id || user?.role === 'SUPER_ADMIN' || user?.role === 'SPORTS_ADMIN') ? (
                        <Link
                          to={`/matches/${fx.scoringMatchId}/score`}
                          className="px-2.5 py-1 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 font-black text-xs"
                        >
                          Open Live Scorer Desk →
                        </Link>
                      ) : fx.scoringMatchId ? (
                        <Link
                          to={`/matches/${fx.scoringMatchId}`}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 font-black text-xs"
                        >
                          View Scorecard
                        </Link>
                      ) : fx.status !== 'COMPLETED' ? (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const res = await api.post(`/tournament-os/${selectedTournamentId}/fixtures/${fx.id}/launch-match`, {});
                              if (res.data.success) {
                                setMessage(`Live scoring match linked for ${fx.team1Name} vs ${fx.team2Name}!`);
                                loadTournamentOsData(selectedTournamentId);
                              }
                            } catch (err: any) {
                              setMessage(err.response?.data?.error?.message || 'Could not launch scoring match');
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-cyan-500 text-slate-950 font-black text-xs"
                        >
                          Launch Live Scoring Match
                        </button>
                      ) : null}
                      {fx.status !== 'COMPLETED' && (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.patch(`/tournament-os/${selectedTournamentId}/fixtures/${fx.id}`, {
                                status: 'COMPLETED',
                                winnerName: fx.team1Name,
                              });
                              loadTournamentOsData(selectedTournamentId);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-bold text-xs"
                          >
                            Set {fx.team1Name} Winner
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.patch(`/tournament-os/${selectedTournamentId}/fixtures/${fx.id}`, {
                                status: 'COMPLETED',
                                winnerName: fx.team2Name,
                              });
                              loadTournamentOsData(selectedTournamentId);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-blue-500/20 text-blue-300 font-bold text-xs"
                          >
                            Set {fx.team2Name} Winner
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
          );
        })()}

        {/* TAB: STANDINGS */}
        {activeTab === 'standings' && selectedTournamentId && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-x-auto text-xs">
            <table className="w-full text-left">
              <thead className="bg-slate-950/60 text-slate-400 uppercase text-xs">
                <tr>
                  <th className="px-4 py-3">Team</th>
                  <th className="px-4 py-3">Played</th>
                  <th className="px-4 py-3">Won</th>
                  <th className="px-4 py-3">Lost</th>
                  <th className="hidden sm:table-cell px-4 py-3">Tied</th>
                  <th className="px-4 py-3">Diff / NRR</th>
                  <th className="px-4 py-3">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {standingsList.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 font-black text-white">{s.teamName}</td>
                    <td className="px-4 py-3 text-slate-300">{s.played}</td>
                    <td className="px-4 py-3 text-emerald-400 font-bold">{s.won}</td>
                    <td className="px-4 py-3 text-rose-400">{s.lost}</td>
                    <td className="hidden sm:table-cell px-4 py-3 text-slate-300">{s.tied}</td>
                    <td className="px-4 py-3 text-cyan-300 font-bold">{s.nrrOrDiff || '0.00'}</td>
                    <td className="px-4 py-3 font-black text-amber-300">{s.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB: PHASE 7 ORGANISER POWER PACK (SCHEDULE, UPI RECEIPTS, WHATSAPP BROADCASTS) */}
        {activeTab === 'power_pack' && selectedTournamentId && (() => {
          const selectedTournament = tournaments.find((t) => t.id === selectedTournamentId);
          return selectedTournament ? (
            <OrganiserPowerPackPanel
              tournament={selectedTournament}
              venues={venuesList}
              onRefresh={() => loadTournamentOsData(selectedTournamentId)}
            />
          ) : null;
        })()}

        {/* TAB: PHASE 7 COMPLETION CEREMONY, POSTERS & GALLERY */}
        {activeTab === 'completion' && selectedTournamentId && (() => {
          const selectedTournament = tournaments.find((t) => t.id === selectedTournamentId);
          const mergedForCeremony = selectedTournament
            ? {
                ...selectedTournament,
                fixtures: fixturesList,
                media: completionMedia,
                celebration:
                  completionResult?.celebration ||
                  (() => {
                    try {
                      return JSON.parse(selectedTournament.prizesJson || '{}')?.celebration || null;
                    } catch {
                      return null;
                    }
                  })(),
              }
            : null;
          if (!mergedForCeremony) return null;

          return (
            <div className="space-y-6">
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-black text-white flex items-center gap-2">
                      <Trophy className="w-5 h-5 text-amber-400" /> End-of-Tournament Completion Checklist &amp; Ceremony
                    </h3>
                    <p className="text-xs text-slate-400">
                      Confirm final result, honours, Tamil &amp; English champion wishes, and generate permanent Champion Posters &amp; Thank-You messages. Completed tournaments stay permanently archived publicly.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPortalPosterOpen(true)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black inline-flex items-center gap-1.5"
                  >
                    <Sparkles className="w-4 h-4" /> Open Poster &amp; QR Studio
                  </button>
                </div>

                {/* 4-Step Checklist */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                  {[
                    { key: 'finalResultConfirmed', label: '1. Final result verified' },
                    { key: 'awardsConfirmed', label: '2. MVP & awards confirmed' },
                    { key: 'photosUploaded', label: '3. Gallery photos checked' },
                    { key: 'thankYouPrepared', label: '4. Thank-you wishes ready' },
                  ].map((item) => {
                    const checked = Boolean((completionForm.checklist as any)[item.key]);
                    return (
                      <label
                        key={item.key}
                        className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer font-bold ${
                          checked
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-slate-950 border-slate-800 text-slate-400'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setCompletionForm((prev) => ({
                              ...prev,
                              checklist: {
                                ...prev.checklist,
                                [item.key]: e.target.checked,
                              },
                            }))
                          }
                          className="rounded border-slate-600 bg-slate-900 text-emerald-500"
                        />
                        {item.label}
                      </label>
                    );
                  })}
                </div>

                {/* Champion & Honours Form */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setCompletingTournament(true);
                    setMessage('');
                    try {
                      const res = await api.post(`/tournament-os/${selectedTournamentId}/complete`, {
                        championTeamName: completionForm.championTeamName,
                        championTeamNameTa: completionForm.championTeamNameTa || null,
                        runnerUpTeamName: completionForm.runnerUpTeamName || null,
                        finalMvpName: completionForm.finalMvpName || null,
                        playerOfTournament: completionForm.playerOfTournament || null,
                        wishesEn: completionForm.wishesEn || null,
                        wishesTa: completionForm.wishesTa || null,
                        checklist: completionForm.checklist,
                        awards: completionForm.awards.filter((a) => a.label.trim() && a.winnerName.trim()),
                      });
                      if (res.data.success) {
                        setCompletionResult(res.data.data);
                        setMessageKind('success');
                        setMessage('Tournament marked COMPLETED — Champion celebration, public archive & bilingual thank-you messages are live!');
                        await Promise.all([loadMyTournaments(), loadTournamentOsData(selectedTournamentId)]);
                      }
                    } catch (err: any) {
                      setMessageKind('error');
                      setMessage(err?.response?.data?.error?.message || 'Failed to publish tournament completion.');
                    } finally {
                      setCompletingTournament(false);
                    }
                  }}
                  className="space-y-4 text-xs"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Champion Team (English) *</label>
                      <input
                        type="text"
                        required
                        value={completionForm.championTeamName}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCompletionForm((prev) => ({
                            ...prev,
                            championTeamName: val,
                            championTeamNameTa: prev.championTeamNameTa ? prev.championTeamNameTa : draftTamilText(val),
                          }));
                        }}
                        placeholder="e.g., Mylapore Royals"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Champion Team (தமிழ்)</label>
                      <input
                        type="text"
                        value={completionForm.championTeamNameTa}
                        onChange={(e) =>
                          setCompletionForm((prev) => ({ ...prev, championTeamNameTa: e.target.value }))
                        }
                        placeholder="சாம்பியன் அணி பெயர்"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Runner-Up Team</label>
                      <input
                        type="text"
                        value={completionForm.runnerUpTeamName}
                        onChange={(e) =>
                          setCompletionForm((prev) => ({ ...prev, runnerUpTeamName: e.target.value }))
                        }
                        placeholder="e.g., Adyar Strikers"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Player of the Tournament</label>
                      <input
                        type="text"
                        value={completionForm.playerOfTournament}
                        onChange={(e) =>
                          setCompletionForm((prev) => ({ ...prev, playerOfTournament: e.target.value }))
                        }
                        placeholder="Tournament MVP name"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Final Match MVP</label>
                      <input
                        type="text"
                        value={completionForm.finalMvpName}
                        onChange={(e) =>
                          setCompletionForm((prev) => ({ ...prev, finalMvpName: e.target.value }))
                        }
                        placeholder="Final MVP"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Champion Wishes (EN)</label>
                      <input
                        type="text"
                        value={completionForm.wishesEn}
                        onChange={(e) =>
                          setCompletionForm((prev) => ({ ...prev, wishesEn: e.target.value }))
                        }
                        placeholder="Auto-generated if left blank"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Champion Wishes (தமிழ்)</label>
                      <input
                        type="text"
                        value={completionForm.wishesTa}
                        onChange={(e) =>
                          setCompletionForm((prev) => ({ ...prev, wishesTa: e.target.value }))
                        }
                        placeholder="Auto-generated if left blank"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                      />
                    </div>
                  </div>

                  {/* Custom Tournament Awards */}
                  <div className="space-y-2 bg-slate-950 border border-slate-800 rounded-2xl p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-amber-300">Special Awards (Best Batter, Top Raider, Fair Play...)</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCompletionForm((prev) => ({
                            ...prev,
                            awards: [...prev.awards, { label: '', winnerName: '', prize: '' }],
                          }))
                        }
                        className="px-2.5 py-1 rounded-lg bg-slate-800 text-emerald-400 font-bold"
                      >
                        + Add Award
                      </button>
                    </div>
                    {completionForm.awards.map((aw, idx) => (
                      <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input
                          type="text"
                          placeholder="Award title (e.g., Golden Boot)"
                          value={aw.label}
                          onChange={(e) => {
                            const next = [...completionForm.awards];
                            next[idx] = { ...aw, label: e.target.value };
                            setCompletionForm((prev) => ({ ...prev, awards: next }));
                          }}
                          className="sm:col-span-4 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
                        />
                        <input
                          type="text"
                          placeholder="Winner name"
                          value={aw.winnerName}
                          onChange={(e) => {
                            const next = [...completionForm.awards];
                            next[idx] = { ...aw, winnerName: e.target.value };
                            setCompletionForm((prev) => ({ ...prev, awards: next }));
                          }}
                          className="sm:col-span-4 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
                        />
                        <input
                          type="text"
                          placeholder="Prize (optional)"
                          value={aw.prize}
                          onChange={(e) => {
                            const next = [...completionForm.awards];
                            next[idx] = { ...aw, prize: e.target.value };
                            setCompletionForm((prev) => ({ ...prev, awards: next }));
                          }}
                          className="sm:col-span-3 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setCompletionForm((prev) => ({
                              ...prev,
                              awards: prev.awards.filter((_, i) => i !== idx),
                            }))
                          }
                          className="sm:col-span-1 px-2 py-2 rounded-xl bg-rose-500/15 text-rose-300 font-bold"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link
                      to={`/tournaments/${selectedTournament.slug}`}
                      className="text-emerald-400 hover:underline font-bold inline-flex items-center gap-1"
                    >
                      Open Public Tournament Hub <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                    <button
                      type="submit"
                      disabled={completingTournament}
                      className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black disabled:opacity-50"
                    >
                      {completingTournament
                        ? 'Publishing Ceremony...'
                        : 'Publish Champion Celebration & Complete Tournament'}
                    </button>
                  </div>
                </form>

                {mergedForCeremony.celebration?.thankYouWhatsappEn && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2 border-t border-slate-800 text-xs">
                    <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2">
                      <div className="font-black text-emerald-400">WhatsApp Thank-You (English)</div>
                      <pre className="whitespace-pre-wrap text-slate-300 font-sans text-xs">
                        {mergedForCeremony.celebration.thankYouWhatsappEn}
                      </pre>
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(mergedForCeremony.celebration.thankYouWhatsappEn)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-black"
                      >
                        Send EN on WhatsApp
                      </a>
                    </div>
                    <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2">
                      <div className="font-black text-amber-300">WhatsApp நன்றி வாழ்த்து (தமிழ்)</div>
                      <pre className="whitespace-pre-wrap text-slate-300 font-sans text-xs">
                        {mergedForCeremony.celebration.thankYouWhatsappTa}
                      </pre>
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(mergedForCeremony.celebration.thankYouWhatsappTa)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-black"
                      >
                        Send தமிழ் on WhatsApp
                      </a>
                    </div>
                  </div>
                )}
              </div>

              <TournamentCelebrationAndMemories
                tournament={mergedForCeremony}
                isTournamentManager={true}
                canUploadMedia={true}
                language="en"
                onOpenPoster={() => setPortalPosterOpen(true)}
                onRefresh={() => loadTournamentOsData(selectedTournamentId)}
              />
            </div>
          );
        })()}
        </div>

        {selectedTournament && (
          <>
            <TournamentPosterStudio
              isOpen={portalPosterOpen}
              onClose={() => setPortalPosterOpen(false)}
              tournament={{
                ...selectedTournament,
                fixtures: fixturesList,
                media: completionMedia,
                celebration:
                  completionResult?.celebration || selectedTournament.celebration || null,
              }}
            />
            <AiLogoStudioModal
              isOpen={aiLogoOpen}
              onClose={() => setAiLogoOpen(false)}
              targetType="TOURNAMENT"
              targetId={selectedTournament.id}
              initialName={selectedTournament.title}
              initialSport={selectedTournament.sport}
              initialLocality={selectedTournament.city || 'Chennai'}
              onApplied={(svgDataUrl) => {
                setTournaments((prev) =>
                  prev.map((t) => (t.id === selectedTournament.id ? { ...t, logoUrl: svgDataUrl } : t))
                );
              }}
            />
          </>
        )}
      </div>
    </div>
  );
};
