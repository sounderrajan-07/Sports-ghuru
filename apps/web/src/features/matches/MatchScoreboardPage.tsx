import React, { Suspense, useRef, useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { usePreferences } from '../../context/PreferencesContext.js';
import { ShareBar } from '../../components/common/ShareBar.js';
import { EmptyState } from '../../components/ui/States.js';
import {
  formatCricketSituation,
  formatDateDMY,
  humanEventLabel,
  humanMatchStatus,
  type MvpPlayerResult,
} from '@sports-ghuru/shared';
import { MatchStatus } from '../../components/ui/MatchStatus.js';
import { BestMomentsStrip, extractBestMoments } from '../../components/matches/MatchMomentOverlay.js';
import { CricketWagonWheel, PersonalPlayerCardSheet, ScorecardExportBar } from '../../components/matches/ScorecardExportCard.js';
import { MvpRaceCard } from '../../components/matches/MvpRaceCard.js';
import { ShareKitSheet } from '../../components/matches/ShareKitSheet.js';
import {
  buildCelebrationPayloadFromMatchEvent,
  CelebrationQueue,
  saveMomentRecord,
  type CelebrationEventPayload,
} from '../../lib/celebrationEngine.js';
const CelebrationStage = React.lazy(() => import('../../components/animation/CelebrationStage.js'));
import { MatchAnalyticsPanel } from '../../components/matches/MatchAnalyticsPanel.js';
import { CricketScorecardView } from '../../components/scoring/cricket/CricketScorecardView.js';
import { FootballScorecardView } from '../../components/scoring/football/FootballScorecardView.js';
import { BasketballScorecardView } from '../../components/scoring/basketball/BasketballScorecardView.js';
import { VolleyballScorecardView } from '../../components/scoring/volleyball/VolleyballScorecardView.js';
import { KabaddiScorecardView } from '../../components/scoring/kabaddi/KabaddiScorecardView.js';
import { RacketScorecardView } from '../../components/scoring/racket/RacketScorecardView.js';
import { TableTennisScorecardView } from '../../components/scoring/tabletennis/TableTennisScorecardView.js';
import { HockeyScorecardView } from '../../components/scoring/hockey/HockeyScorecardView.js';
import { AthleticsScorecardView } from '../../components/scoring/athletics/AthleticsScorecardView.js';
import { SwimmingScorecardView } from '../../components/scoring/swimming/SwimmingScorecardView.js';
import { ChessScorecardView } from '../../components/scoring/chess/ChessScorecardView.js';
import { PlayerAvatar } from '../../components/ui/PlayerAvatar.js';
import { PlayerQuickProfileModal } from '../../components/matches/PlayerQuickProfileModal.js';
import { MatchHighlightsStrip } from '../../components/matches/MatchHighlightsStrip.js';
import { MatchMvpAndHighlightsCard } from '../../components/matches/MatchMvpAndHighlightsCard.js';
import { TeamBadge } from '../../components/ui/TeamBadge.js';
import { canScoreMatch } from '../../lib/matchAccess.js';
import {
  CelebrationTrigger,
  detectCelebrationFromEvent,
  EventCelebrationStage,
  MatchOutcomeCelebrationBanner,
} from '../../components/matches/StadiumCelebrationOverlay.js';
import {
  ChevronLeft,
  Play,
  RefreshCw,
  ShieldCheck,
  MapPin,
  Clock,
  Bell,
  BellRing,
  Activity,
  Trophy,
  Zap,
  Video,
  Radio,
} from 'lucide-react';

function getInitials(name: string): string {
  const parts = (name || 'TM').trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 3).toUpperCase();
}

/** Resolve a highlight video URL to an embeddable player (YouTube/Vimeo iframe or direct file). */
function highlightEmbed(url: string): { kind: 'iframe' | 'video'; src: string } {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]+)/i);
  if (yt) return { kind: 'iframe', src: `https://www.youtube.com/embed/${yt[1]}` };
  const vimeo = url.match(/vimeo\.com\/(\d+)/i);
  if (vimeo) return { kind: 'iframe', src: `https://player.vimeo.com/video/${vimeo[1]}` };
  return { kind: 'video', src: url };
}

export const MatchScoreboardPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user, isAuthenticated } = useAuth();
  const { isFollowed, toggleFollow } = usePreferences();
  const [match, setMatch] = useState<any | null>(null);
  const [quickProfile, setQuickProfile] = useState<{ player: any; teamName: string } | null>(null);
  const [celebrationEvent, setCelebrationEvent] = useState<CelebrationEventPayload | null>(null);
  const celQueueRef = useRef<CelebrationQueue>(new CelebrationQueue(2));
  const initialSeenRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [liveToast, setLiveToast] = useState('');
  const [streamStatus, setStreamStatus] = useState<'CONNECTING' | 'CONNECTED' | 'RECONNECTING'>('CONNECTING');
  const [activeTab, setActiveTab] = useState<'overview' | 'scorecard' | 'timeline' | 'info'>('overview');
  const [timelineMode, setTimelineMode] = useState<'events' | 'commentary'>('events');
  const [situationLang, setSituationLang] = useState<'en' | 'ta'>('en');
  const [showProjectedFormula, setShowProjectedFormula] = useState(false);
  const [personalCardPlayer, setPersonalCardPlayer] = useState<MvpPlayerResult | null>(null);
  const [shareKitOpen, setShareKitOpen] = useState(false);
  const [selectedInnings, setSelectedInnings] = useState<number>(0);
  const [scorerAccessRequested, setScorerAccessRequested] = useState(false);
  const [videoUrlDraft, setVideoUrlDraft] = useState('');
  const [videoMsg, setVideoMsg] = useState('');
  const [commentaryLang, setCommentaryLang] = useState<'both' | 'en' | 'ta'>('both');
  const [editingComId, setEditingComId] = useState<string | null>(null);
  const [editingComEn, setEditingComEn] = useState('');
  const [editingComTa, setEditingComTa] = useState('');
  const [editingComNote, setEditingComNote] = useState('');

  useEffect(() => {
    if (match?.highlightVideoUrl !== undefined) setVideoUrlDraft(match.highlightVideoUrl || '');
  }, [match?.id, match?.highlightVideoUrl]);

  const fetchMatch = async () => {
    try {
      const res = await api.get(`/matches/${id}`);
      if (res.data.success) {
        const fetched = res.data.data;
        setMatch(fetched);
        // Mark existing events as seen on first load so reconnect never replays old celebrations
        if (!initialSeenRef.current) {
          initialSeenRef.current = true;
          (fetched.events || []).forEach((ev: any) => celQueueRef.current.markSeen(String(ev.id)));
        }
      }
    } catch (err) {
      console.error('Failed to fetch match', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMatch();
  }, [id]);

  // Live stream (SG-UI-14): SSE + polling only run while the match is actually
  // live/paused. Completed or upcoming matches never show a LIVE STREAM
  // affordance and never hold a stream connection.
  const matchStatusUpper = String(match?.status || '').toUpperCase();
  useEffect(() => {
    if (matchStatusUpper !== 'LIVE' && matchStatusUpper !== 'PAUSED') return;
    const apiBase = (
      (import.meta as any).env?.VITE_API_URL || String(api.defaults.baseURL || '/api/v1')
    ).replace(/\/$/, '');
    setStreamStatus('CONNECTING');
    const es = new EventSource(`${apiBase}/matches/${id}/stream`);
    es.onopen = () => setStreamStatus('CONNECTED');
    es.onerror = () => setStreamStatus('RECONNECTING');
    es.onmessage = (evt) => {
      try {
        const updated = JSON.parse(evt.data);
        setStreamStatus('CONNECTED');
        setMatch(updated);
        const activeEvs = (updated.events || []).filter((e: any) => !e.isReverted);
        if (activeEvs[0] && initialSeenRef.current) {
          const payload = buildCelebrationPayloadFromMatchEvent(updated, activeEvs[0], activeEvs);
          if (payload) {
            const qRes = celQueueRef.current.enqueue(payload);
            if (qRes.accepted) saveMomentRecord(updated.id, payload);
            if (qRes.startNow) setCelebrationEvent(qRes.startNow);
          }
        }
        setLiveToast('Score updated');
        setTimeout(() => setLiveToast(''), 2500);
      } catch {}
    };
    // SSE above is the primary live channel; this poll is a fallback and is
    // skipped while the tab is hidden.
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') fetchMatch();
    }, 20000);
    return () => {
      es.close();
      clearInterval(timer);
    };
  }, [id, matchStatusUpper]);

  useEffect(() => {
    if (!match) return;
    document.title = `${match.team1Name} ${match.team1ScoreDisplay || ''} vs ${match.team2Name} ${match.team2ScoreDisplay || ''} | Sports Ghuru`;
    return () => {
      document.title = 'Sports Ghuru — Multi-Sport Platform';
    };
  }, [match?.team1Name, match?.team2Name, match?.team1ScoreDisplay, match?.team2ScoreDisplay]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 px-3 sm:px-6 pt-6 space-y-4 max-w-6xl mx-auto" aria-busy="true" aria-label="Loading match scorecard">
        <div className="h-9 w-48 rounded-xl bg-slate-900 sg-skeleton-capped" />
        <div className="h-44 rounded-3xl bg-slate-900 border border-slate-800 sg-skeleton-capped" />
        <div className="grid grid-cols-4 gap-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-10 rounded-xl bg-slate-900 sg-skeleton-capped" />
          ))}
        </div>
        <div className="h-56 rounded-2xl bg-slate-900 border border-slate-800 sg-skeleton-capped" />
      </div>
    );
  }
  if (!match) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-400">
        <p className="text-base font-bold text-white">Match not found.</p>
        <Link to="/matches" className="mt-3 text-xs text-emerald-400 font-bold hover:underline">
          ← Back to Matches
        </Link>
      </div>
    );
  }

  const state = match.state || {};
  const activeEvents = (match.events || []).filter((e: any) => !e.isReverted);
  const inningsList: any[] = Array.isArray(state.innings) ? state.innings : [];
  const currentInnings = inningsList[selectedInnings] || inningsList[inningsList.length - 1];

  // Recent Cricket balls for visual ball-by-ball ribbon
  const recentBalls = activeEvents
    .filter((e: any) => e.eventType === 'BALL')
    .slice(0, 12)
    .reverse();

  const isLive = matchStatusUpper === 'LIVE';
  const isLiveStream = matchStatusUpper === 'LIVE' || matchStatusUpper === 'PAUSED';
  const isCompletedMatch = matchStatusUpper === 'COMPLETED' || matchStatusUpper === 'VERIFIED';
  const isPendingApproval =
    matchStatusUpper === 'RESULT_PENDING_APPROVAL' ||
    matchStatusUpper === 'PENDING_VERIFICATION' ||
    matchStatusUpper === 'PENDING_APPROVAL';
  const statusLabel = humanMatchStatus(match.status);
  const viewerCanScore = isAuthenticated && canScoreMatch(match, user);
  const viewerCanBroadcast =
    isAuthenticated &&
    (viewerCanScore ||
      user?.role === 'SUPER_ADMIN' ||
      user?.role === 'SPORTS_ADMIN' ||
      user?.role === 'TOURNAMENT_ORGANISER');
  // Plain-language Cricket situation lines (EN + Tamil) — zero fake DLS, zero NaN.
  const inningsIdx = Math.max(0, inningsList.findIndex((i: any) => i === currentInnings));
  const cricketLines =
    match.sport === 'Cricket' && currentInnings
      ? formatCricketSituation({
          inningsIndex: inningsIdx,
          totalInnings: inningsList.length,
          runs: Number(currentInnings.runs || 0),
          wickets: Number(currentInnings.wickets || 0),
          legalBalls: Number(currentInnings.legalBalls || 0),
          maxOvers: Number(state.maxOvers || match.rulesConfig?.overs || 20),
          ballsPerOver: Number(state.ballsPerOver || match.rulesConfig?.ballsPerOver || 6),
          target: currentInnings.target != null ? Number(currentInnings.target) : null,
          isDecidedOrDone: isCompletedMatch || isPendingApproval || Boolean(match.winnerName) || Boolean(currentInnings.isCompleted),
          partnershipRuns: Number(currentInnings.currentPartnership?.runs || 0),
          partnershipBalls: Number(currentInnings.currentPartnership?.balls || 0),
          striker: currentInnings.striker,
          nonStriker: currentInnings.nonStriker,
          dlsParScore: state.hasRainEvent ? state.dlsParScore : null,
          hasRainEvent: Boolean(state.hasRainEvent),
        })
      : [];
  const winPredictor = state.winProbability && Number.isFinite(state.winProbability.team1) ? state.winProbability : null;
  // Exactly one filled primary in the action row: Live Scorer when the viewer
  // can score, else Follow on live matches, else Request to Score.
  const followIsPrimary = isLiveStream && !viewerCanScore && isAuthenticated;
  const requestIsPrimary = !isLiveStream && !isCompletedMatch && isAuthenticated && !viewerCanScore;

  return (
    <div className={`min-h-screen bg-slate-950 text-slate-100 ${isLiveStream ? 'pb-32 md:pb-24' : 'pb-24'}`}>
      <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 pt-6 space-y-5">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to="/matches"
            className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-white"
          >
            <ChevronLeft className="w-4 h-4" /> All Matches
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            {isLiveStream && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black border border-white/25 bg-white/10 text-white">
                <span className="sg-live-dot animate-pulse" aria-hidden="true" />
                {streamStatus === 'CONNECTED'
                  ? 'LIVE STREAM'
                  : streamStatus === 'RECONNECTING'
                    ? 'RECONNECTING...'
                    : 'CONNECTING...'}
              </span>
            )}
            {liveToast && isLiveStream && (
              <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-white text-xs font-black animate-pulse">
                ⚡ {liveToast}
              </span>
            )}
            <button
              onClick={() => toggleFollow({ id: match.id, type: 'match', label: match.title })}
              className={`${followIsPrimary ? 'sg-btn-primary' : 'sg-btn-secondary'} touch-target text-xs`}
              aria-pressed={isFollowed(match.id)}
            >
              {isFollowed(match.id) ? <BellRing className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
              {isFollowed(match.id) ? 'Following' : matchStatusUpper === 'SCHEDULED' || matchStatusUpper === 'UPCOMING' || matchStatusUpper === 'READY' ? 'Remind Me' : 'Follow'}
            </button>
            <button
              onClick={fetchMatch}
              className="sg-btn-secondary touch-target text-xs"
              aria-label="Refresh score"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            {viewerCanBroadcast && (
              <Link
                to={`/matches/${match.id}/broadcast?transparent=1`}
                target="_blank"
                rel="noopener noreferrer"
                className="sg-btn-secondary touch-target text-xs"
                title="Open the chromeless broadcast scorebug (OBS browser source)"
              >
                <Radio className="w-3.5 h-3.5" /> Broadcast Overlay
              </Link>
            )}
            {!isAuthenticated ? (
              <Link
                to="/login"
                className="sg-btn-primary touch-target text-xs shadow-lg"
              >
                Sign In to Score
              </Link>
            ) : viewerCanScore ? (
              <Link
                to={`/matches/${match.id}/score`}
                className="sg-btn-primary touch-target text-xs shadow-lg"
              >
                <Play className="w-3.5 h-3.5" /> {isLiveStream ? 'Live Scorer' : 'Open Scorer'}
              </Link>
            ) : (
              <>
                <span className="hidden sm:inline text-xs font-bold sg-muted-text">
                  Spectator View
                </span>
                {!isCompletedMatch && (
                  <button
                    type="button"
                    disabled={scorerAccessRequested}
                    onClick={async () => {
                      try {
                        await api.post(`/matches/${match.id}/reports`, {
                          reportType: 'OFFICIAL_REPORT',
                          summary: `Scorer access request: ${user?.fullName || 'A user'} would like permission to score ${match.team1Name} vs ${match.team2Name}. Please grant access from the Live Scorer Console if appropriate.`,
                        });
                        setScorerAccessRequested(true);
                      } catch {}
                    }}
                    className={`${requestIsPrimary ? 'sg-btn-primary' : 'sg-btn-secondary'} touch-target text-xs disabled:opacity-60`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" /> {scorerAccessRequested ? 'Access Requested' : 'Request to Score'}
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* BROADCAST SCOREBOARD HERO — dark green band in both themes (SG-UI-15) */}
        <div
          className={`sg-scoreboard-band sg-on-dark rounded-3xl overflow-hidden shadow-2xl ${isLive ? 'ring-2 ring-red-500/50' : ''}`}
        >
          {/* Meta Header */}
          <div className="px-5 sm:px-8 py-3.5 border-b border-white/15 bg-black/20 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-white/10 text-white border border-white/20 text-xs font-black uppercase tracking-wider">
                {match.sport} • {match.format}
              </span>
              {match.competitionCategory && (
                <span className="text-xs font-bold text-white/70">{match.competitionCategory}</span>
              )}
              {match.isVerified && (
                <span
                  className="inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-md border"
                  style={{ color: 'var(--sg-verified-chip-text)', borderColor: 'var(--sg-verified-chip-text)', background: 'rgba(16, 185, 129, 0.15)' }}
                >
                  <ShieldCheck className="w-3 h-3" /> Official Verified
                </span>
              )}
              {match.ruleProfileType && (
                <span className="px-2 py-0.5 rounded-md bg-white/10 border border-white/20 text-xs font-black uppercase text-white/85">
                  {match.ruleProfileType} RULES
                </span>
              )}
            </div>

            {isLive ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DC2626] text-white text-xs font-bold shadow-md">
                <span className="sg-live-dot animate-pulse" style={{ background: '#fff' }} aria-hidden="true" />
                {statusLabel}
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full bg-white/10 border border-white/20 text-white text-xs font-bold">
                {statusLabel}
              </span>
            )}
          </div>

          {/* Match Title & Venue */}
          <div className="px-5 sm:px-8 pt-5 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl font-black text-white leading-snug">{match.title}</h1>
              <p className="text-xs text-white/70 mt-1 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-white/60 shrink-0" />
                <span>{match.venue}, {match.city}</span>
              </p>
            </div>
            {match.rulesConfig?.ballType && (
              <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-white/85 text-xs font-bold">
                🏏 {match.rulesConfig.ballType}
              </span>
            )}
          </div>

          {/* Team Faceoff Score Grid */}
          <div className="p-5 sm:p-8 grid grid-cols-1 md:grid-cols-11 gap-4 items-center" aria-live="polite">
            {/* Team 1 */}
            <div className="md:col-span-5 bg-white/[0.06] border border-white/15 rounded-2xl p-4 sm:p-5 flex flex-col gap-2">
              <div className="flex items-center gap-3 min-w-0 w-full">
                <TeamBadge
                  name={match.team1Name}
                  shortCode={match.team1Short || match.team1Meta?.shortCode}
                  logoUrl={match.team1Logo || match.team1Meta?.logoUrl}
                  themeColor={match.team1Color || match.team1Meta?.themeColor}
                  size="lg"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-base sm:text-lg text-white leading-tight line-clamp-2 break-words" title={match.team1Name}>{match.team1Name}</div>
                  <div className="text-[11px] font-bold text-white/55 uppercase tracking-wider">Home / Team 1</div>
                </div>
              </div>
              <div className="text-right shrink-0 self-end">
                <div
                  key={`p1-${match.stateVersion}`}
                  className={`animate-score-pop leading-none font-extrabold tabular-nums tracking-tight ${String(match.team1ScoreDisplay || '').length > 10 ? 'text-[28px] sm:text-[36px] lg:text-[44px]' : 'text-[38px] sm:text-[46px] lg:text-[56px]'} ${match.winnerName === match.team1Name ? 'sg-winner-score' : ''}`}
                  style={{ color: 'var(--sg-score-1)' }}
                >
                  {match.team1ScoreDisplay}
                </div>
              </div>
            </div>

            {/* Center VS */}
            <div className="md:col-span-1 flex items-center justify-center">
              <span className="text-sm font-bold text-white/50">vs</span>
            </div>

            {/* Team 2 */}
            <div className="md:col-span-5 bg-white/[0.06] border border-white/15 rounded-2xl p-4 sm:p-5 flex flex-col gap-2">
              <div className="flex items-center gap-3 min-w-0 w-full">
                <TeamBadge
                  name={match.team2Name}
                  shortCode={match.team2Short || match.team2Meta?.shortCode}
                  logoUrl={match.team2Logo || match.team2Meta?.logoUrl}
                  themeColor={match.team2Color || match.team2Meta?.themeColor}
                  size="lg"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-base sm:text-lg text-white leading-tight line-clamp-2 break-words" title={match.team2Name}>{match.team2Name}</div>
                  <div className="text-[11px] font-bold text-white/55 uppercase tracking-wider">Away / Team 2</div>
                </div>
              </div>
              <div className="text-right shrink-0 self-end">
                <div
                  key={`p2-${match.stateVersion}`}
                  className={`animate-score-pop leading-none font-extrabold tabular-nums tracking-tight ${String(match.team2ScoreDisplay || '').length > 10 ? 'text-[28px] sm:text-[36px] lg:text-[44px]' : 'text-[38px] sm:text-[46px] lg:text-[56px]'} ${match.winnerName === match.team2Name ? 'sg-winner-score' : ''}`}
                  style={{ color: 'var(--sg-score-2)' }}
                >
                  {match.team2ScoreDisplay}
                </div>
              </div>
            </div>
          </div>

          {/* Result / Plain-Language Situation Banner */}
          {(match.resultSummary || match.winnerName || cricketLines.length > 0) && (
            <div className="mx-4 sm:mx-8 mb-4 px-4 py-3 rounded-2xl bg-white/10 border border-white/15 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {(match.resultSummary || match.winnerName) && (
                  <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-white">
                    <Trophy className="w-4 h-4 shrink-0 sg-lime-text" />
                    <span>{match.resultSummary || `${match.winnerName} won`}</span>
                  </div>
                )}
                {cricketLines.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSituationLang((l) => (l === 'en' ? 'ta' : 'en'))}
                    className="px-2 py-0.5 rounded-md bg-white/10 border border-white/20 text-[11px] font-bold text-white/90 shrink-0"
                  >
                    {situationLang === 'en' ? 'தமிழ்' : 'English'}
                  </button>
                )}
              </div>
              {cricketLines.length > 0 && (
                <div className="flex flex-col gap-1 text-xs font-semibold text-white/90">
                  {cricketLines.map((line) => (
                    <div key={line.key} className="flex flex-wrap items-center gap-1.5">
                      <span>{situationLang === 'ta' ? line.ta : line.en}</span>
                      {line.info && (
                        <button
                          type="button"
                          onClick={() => setShowProjectedFormula((v) => !v)}
                          className="underline text-white/70 hover:text-white text-[11px]"
                        >
                          {showProjectedFormula ? 'Hide how' : 'How?'}
                        </button>
                      )}
                      {line.info && showProjectedFormula && (
                        <span className="text-[11px] text-white/75 w-full">{line.info}</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Winning Celebration & Losing Team Motivation Banner */}
          {match.status === 'COMPLETED' && match.winnerName && (() => {
            const runnerUp = match.winnerName === match.team1Name ? match.team2Name : match.team1Name;
            return (
              <div className="mx-5 sm:mx-8 mb-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="sg-band-strip p-3.5 rounded-2xl bg-gradient-to-r from-emerald-950/80 to-amber-950/40 border border-emerald-500/40 flex items-center gap-3">
                  <span className="text-2xl">🏆</span>
                  <div>
                    <div className="text-xs font-black uppercase tracking-wider text-emerald-300">
                      Champions Celebration
                    </div>
                    <div className="text-xs font-black text-white">
                      Congratulations {match.winnerName}! {match.resultSummary || 'Clinical victory!'}
                    </div>
                  </div>
                </div>
                <div className="sg-band-strip p-3.5 rounded-2xl bg-slate-950/80 border border-slate-700/70 flex items-center gap-3">
                  <span className="text-2xl">💪</span>
                  <div>
                    <div className="text-xs font-black uppercase tracking-wider text-cyan-300">
                      Spirit of the Game
                    </div>
                    <div className="text-xs font-bold text-slate-200">
                      Heads up {runnerUp} — great fight today! Every match builds stronger champions.
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Toss & Optional Win Predictor (hidden by default unless sanity checks + model label pass) */}
          {(match.rulesConfig?.tossWinner || winPredictor) && (
            <div className="mx-4 sm:mx-8 mb-4 space-y-2.5">
              {match.rulesConfig?.tossWinner && (
                <div className="sg-band-strip px-4 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 font-bold">
                  Toss: <span className="text-white">{match.rulesConfig.tossWinner}</span> won &amp; chose to{' '}
                  {match.rulesConfig.tossDecision || 'play first'}
                  {match.rulesConfig?.ballType ? ` · ${match.rulesConfig.ballType}` : ''}
                </div>
              )}
              {winPredictor && (
                <div className="sg-band-strip bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold gap-2">
                    <span className="text-emerald-400 truncate">
                      {match.team1Name} {winPredictor.team1}%
                    </span>
                    <span className="text-[11px] text-slate-400 shrink-0">{winPredictor.modelLabel}</span>
                    <span className="text-amber-400 truncate text-right">
                      {match.team2Name} {winPredictor.team2}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-amber-500/30 overflow-hidden flex">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-500"
                      style={{ width: `${winPredictor.team1}%` }}
                    />
                    <div
                      className="h-full bg-amber-400 transition-all duration-500"
                      style={{ width: `${winPredictor.team2}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Cricket Over-Split Balls Visual Strip */}
          {match.sport === 'Cricket' && currentInnings && (() => {
            const overs: any[] = Array.isArray(currentInnings.overSummaries) ? currentInnings.overSummaries : [];
            const curBalls: string[] = Array.isArray(currentInnings.currentOverBalls) ? currentInnings.currentOverBalls : [];
            if (overs.length === 0 && curBalls.length === 0) return null;

            const renderBall = (tag: string, key: any) => {
              const cls =
                tag === 'W'
                  ? 'bg-red-600 text-white border-red-400'
                  : tag === '6'
                  ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                  : tag === '4'
                  ? 'bg-blue-600 text-white border-blue-400'
                  : tag.includes('Wd') || tag.includes('Nb') || tag.includes('B') || tag.includes('Lb')
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                  : 'bg-slate-800 text-slate-200 border-slate-700';
              return (
                <span
                  key={key}
                  className={`min-w-[30px] h-8 px-1.5 rounded-full border flex items-center justify-center text-xs font-black tabular-nums ${cls}`}
                >
                  {tag === '0' ? '•' : tag}
                </span>
              );
            };

            return (
              <div className="px-5 sm:px-8 pb-5">
                <div className="bg-slate-950/80 border border-slate-800 rounded-2xl px-4 py-3 flex flex-wrap items-center gap-3">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 text-amber-400" /> Over Timeline:
                  </span>
                  {overs.slice(-3).map((ov: any) => (
                    <div key={ov.overNumber} className="flex items-center gap-1.5 pr-3 border-r border-slate-700">
                      <span className="text-xs font-black text-slate-400 mr-0.5">
                        Ov {ov.overNumber} <span className="text-emerald-300">({ov.runs}r)</span>
                      </span>
                      {(ov.balls || []).map((b: string, bi: number) => renderBall(b, `${ov.overNumber}-${bi}`))}
                    </div>
                  ))}
                  {curBalls.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black text-amber-300 mr-0.5">
                        Ov {overs.length + 1} (Live)
                      </span>
                      {curBalls.map((b: string, bi: number) => renderBall(b, `cur-${bi}`))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Single Share button footer (+ Organiser Share Kit for organisers) */}
          <div className="px-4 sm:px-8 py-3.5 border-t border-white/10 bg-black/20 flex items-center justify-between gap-2">
            <span className="text-xs text-white/70 truncate">
              {match.venue ? `${match.venue}${match.city ? `, ${match.city}` : ''}` : formatDateDMY(match.scheduledAt)}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {viewerCanBroadcast && (
                <button
                  type="button"
                  onClick={() => setShareKitOpen(true)}
                  className="min-h-[40px] px-3 rounded-xl bg-white/10 border border-white/20 text-xs font-bold text-white"
                >
                  Share Kit
                </button>
              )}
              <ScorecardExportBar match={match} compact />
            </div>
          </div>
        </div>

        {/* Navigation Tabs (Max 4 tabs — fits cleanly at 360px with zero clipping) */}
        <Suspense fallback={null}>
          <CelebrationStage
            event={celebrationEvent}
            variant="public"
            onComplete={() => {
              const next = celQueueRef.current.next();
              setCelebrationEvent(next);
            }}
            onShareMoment={() => setShareKitOpen(true)}
          />
        </Suspense>
        <MatchOutcomeCelebrationBanner match={match} />

        <div className="grid grid-cols-4 gap-1.5 border-b border-slate-800 pb-3">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'scorecard', label: 'Scorecard' },
            { id: 'timeline', label: 'Timeline' },
            { id: 'info', label: 'Info' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as any)}
              className={`min-h-[40px] px-1.5 sm:px-3 py-2 rounded-xl text-xs font-black text-center truncate transition-colors ${
                activeTab === t.id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-5">
            <MvpRaceCard
              match={match}
              onSharePersonalCard={(p) => setPersonalCardPlayer(p)}
            />
            <BestMomentsStrip moments={extractBestMoments(match.sport, activeEvents)} />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-black text-white text-base">Match Summary</h2>
                <MatchStatus status={match.status} isVerified={Boolean(match.isVerified)} />
              </div>
              <p className="text-xs text-slate-300">
                {match.resultSummary || `${match.team1Name} vs ${match.team2Name} • ${match.format} at ${match.venue}, ${match.city}`}
              </p>
              {match.sport === 'Cricket' && inningsList.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  {inningsList.map((inn: any) => (
                    <div key={inn.inningsNumber} className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                      <div className="text-xs font-bold text-slate-400 uppercase">{inn.battingTeam} (Innings {inn.inningsNumber})</div>
                      <div className="text-2xl font-black text-white mt-1 tabular-nums">
                        {inn.runs}/{inn.wickets} <span className="text-xs text-slate-400">({Math.floor((inn.legalBalls || 0) / 6)}.{(inn.legalBalls || 0) % 6} ov)</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {match.sport !== 'Cricket' && (
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                    <div className="text-xs font-bold text-slate-400">{match.team1Name}</div>
                    <div className="text-2xl font-black text-emerald-400 mt-1">{match.team1ScoreDisplay}</div>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                    <div className="text-xs font-bold text-slate-400">{match.team2Name}</div>
                    <div className="text-2xl font-black text-amber-400 mt-1">{match.team2ScoreDisplay}</div>
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3">
              <h3 className="font-black text-white text-sm">Latest Highlights</h3>
              {activeEvents.length === 0 ? (
                <p className="text-xs text-slate-400">Match has not started recording events yet.</p>
              ) : (
                <div className="space-y-2">
                  {activeEvents.slice(0, 5).map((ev: any) => (
                    <div key={ev.id} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200">
                      <span className="text-xs font-bold text-emerald-400 mr-2">{humanEventLabel(ev.eventType)}</span>
                      {ev.commentary}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          </div>
        )}

        {/* TAB: SCORECARD (Dedicated Sport-Specific Modules) */}
        {activeTab === 'scorecard' && (
          <div className="space-y-6">
            {match.sport === 'Cricket' && (
              <CricketScorecardView
                match={match}
                selectedInnings={selectedInnings}
                onSelectInnings={setSelectedInnings}
                onInspectPlayer={(player, teamName) => setQuickProfile({ player, teamName })}
              />
            )}

            {match.sport === 'Football' && (
              <FootballScorecardView match={match} activeEvents={activeEvents} />
            )}

            {match.sport === 'Basketball' && (
              <BasketballScorecardView match={match} activeEvents={activeEvents} />
            )}

            {match.sport === 'Volleyball' && (
              <VolleyballScorecardView match={match} activeEvents={activeEvents} />
            )}

            {match.sport === 'Kabaddi' && (
              <KabaddiScorecardView match={match} activeEvents={activeEvents} />
            )}

            {(match.sport === 'Badminton' || match.sport === 'Tennis') && (
              <RacketScorecardView match={match} />
            )}
            {match.sport === 'Table Tennis' && (
              <TableTennisScorecardView match={match} />
            )}
            {match.sport === 'Hockey' && (
              <HockeyScorecardView match={match} />
            )}
            {match.sport === 'Athletics' && (
              <AthleticsScorecardView match={match} />
            )}
            {match.sport === 'Swimming' && (
              <SwimmingScorecardView match={match} />
            )}
            {match.sport === 'Chess' && (
              <ChessScorecardView match={match} />
            )}
          </div>
        )}

        {/* TAB: TIMELINE (includes Commentary toggle cleanly) */}
        {activeTab === 'timeline' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5">
            <MatchMvpAndHighlightsCard
              matchId={match.id}
              tournamentId={match.tournamentId}
              tournamentFixtureId={match.tournamentFixtureId}
              canManageMvp={Boolean(
                user &&
                  (user.id === match.scorerUserId ||
                    user.id === match.createdByUserId ||
                    user.role === 'SUPER_ADMIN' ||
                    user.role === 'SPORTS_ADMIN' ||
                    user.role === 'TOURNAMENT_ORGANISER')
              )}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-black text-white text-base flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-400" />
                {timelineMode === 'commentary' ? 'Play-by-Play Commentary' : 'Match Timeline'}
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTimelineMode('events')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold ${
                    timelineMode === 'events' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-slate-300 border border-slate-800'
                  }`}
                >
                  Events ({activeEvents.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTimelineMode('commentary')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold ${
                    timelineMode === 'commentary' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-slate-300 border border-slate-800'
                  }`}
                >
                  Commentary
                </button>
              </div>
            </div>
            {timelineMode === 'events' && (
              activeEvents.length === 0 ? (
                <EmptyState title="No timeline events yet" description="Live match actions appear here as play progresses." />
              ) : (
                <div className="space-y-2.5">
                  {activeEvents.map((ev: any) => (
                    <div
                      key={ev.id}
                      className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 text-[11px] font-bold mr-2">
                          {humanEventLabel(ev.eventType)}
                        </span>
                        <span className="text-slate-200">{ev.commentary}</span>
                      </div>
                      <span className="text-xs text-slate-500 shrink-0 tabular-nums">#{ev.sequenceNo}</span>
                    </div>
                  ))}
                </div>
              )
            )}
            {timelineMode === 'commentary' && (
              <div className="space-y-3">
                <div className="inline-flex rounded-xl border border-slate-700 bg-slate-950 p-0.5 text-xs font-bold">
                  {(['both', 'en', 'ta'] as const).map((langOpt) => (
                    <button
                      key={langOpt}
                      type="button"
                      onClick={() => setCommentaryLang(langOpt)}
                      className={`px-3 py-1 rounded-lg ${
                        commentaryLang === langOpt ? 'bg-emerald-600 text-white' : 'text-slate-400'
                      }`}
                    >
                      {langOpt === 'both' ? 'EN + தமிழ்' : langOpt === 'en' ? 'English' : 'தமிழ்'}
                    </button>
                  ))}
                </div>
                {activeEvents.length === 0 ? (
                  <EmptyState title="No commentary yet" description="Ball-by-ball commentary appears automatically once scoring begins." />
                ) : (
                  <div className="divide-y divide-slate-800">
                    {activeEvents.map((ev: any) => (
                      <div key={ev.id} className="py-2.5 flex items-start gap-2.5 text-xs">
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-blue-300 font-bold shrink-0">#{ev.sequenceNo}</span>
                        <div className="space-y-0.5 min-w-0">
                          {(commentaryLang === 'both' || commentaryLang === 'en') && (
                            <div className="text-slate-200 leading-relaxed font-semibold">{ev.commentary}</div>
                          )}
                          {(commentaryLang === 'both' || commentaryLang === 'ta') && ev.commentaryTa && (
                            <div className="text-emerald-300/90 leading-relaxed">{ev.commentaryTa}</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {Array.isArray(match.corrections) && match.corrections.length > 0 && (
              <div className="mt-6 pt-5 border-t border-slate-800 space-y-2.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-amber-400">
                  Official Audit &amp; Corrections ({match.corrections.length})
                </h3>
                {match.corrections.map((c: any) => (
                  <div
                    key={c.id}
                    className="bg-amber-950/20 border border-amber-500/30 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[11px] font-bold mr-2">
                        {humanEventLabel(c.actionType)}
                      </span>
                      <span className="text-slate-200">{c.reason || 'Event corrected or reverted by official scorer.'}</span>
                    </div>
                    <span className="text-xs text-slate-400 tabular-nums">
                      {c.createdAt ? formatDateDMY(c.createdAt) : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB: INFO (Match Info + Teams & Players + Stats) */}
        {activeTab === 'info' && (
          <div className="space-y-5">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-3 text-xs">
              <h2 className="font-black text-white text-base flex items-center gap-2 mb-2">
                <Activity className="w-4 h-4 text-blue-400" /> Match Information
              </h2>
              <div className="flex justify-between gap-3 py-2 border-b border-slate-800">
                <span className="text-slate-400">Status</span>
                <span className="font-bold text-white">{statusLabel}</span>
              </div>
              <div className="flex justify-between gap-3 py-2 border-b border-slate-800">
                <span className="text-slate-400">Sport &amp; Format</span>
                <span className="font-bold text-white">{match.sport} ({match.format})</span>
              </div>
              <div className="flex justify-between gap-3 py-2 border-b border-slate-800">
                <span className="text-slate-400">Category</span>
                <span className="font-bold text-white">{match.competitionCategory}</span>
              </div>
              <div className="flex justify-between gap-3 py-2 border-b border-slate-800">
                <span className="text-slate-400">Venue</span>
                <span className="font-bold text-white text-right">{match.venue}, {match.city}</span>
              </div>
              <div className="flex justify-between gap-3 py-2">
                <span className="text-slate-400">Date</span>
                <span className="font-bold text-white">{formatDateDMY(match.scheduledAt) || match.scheduledAt}</span>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4 text-xs">
              <h2 className="font-black text-white text-base">Match Analytics</h2>
              <MatchAnalyticsPanel match={match} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {[
                { side: 'TEAM1', name: match.team1Name, roster: match.rulesConfig?.team1Roster || [], captain: match.rulesConfig?.team1Captain },
                { side: 'TEAM2', name: match.team2Name, roster: match.rulesConfig?.team2Roster || [], captain: match.rulesConfig?.team2Captain },
              ].map((teamObj) => {
                const dbLineup = Array.isArray(match.lineups)
                  ? match.lineups.filter((l: any) => l.teamSide === teamObj.side).sort((a: any, b: any) => (a.positionOrder ?? 0) - (b.positionOrder ?? 0))
                  : [];
                const registeredRoster: any[] = dbLineup.length > 0
                  ? dbLineup.map((l: any) => ({ ...l, isSub: l.lineupStatus === 'SUBSTITUTE' }))
                  : Array.isArray(teamObj.roster) ? teamObj.roster : [];
                const starters = registeredRoster.filter((r) => !r.isSub);
                return (
                  <div key={teamObj.name} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                    <h3 className="font-black text-white text-sm">{teamObj.name} Squad</h3>
                    {starters.length === 0 ? (
                      <p className="text-slate-400">Squad list will appear once confirmed.</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {starters.map((p: any, idx: number) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setQuickProfile({ player: p, teamName: teamObj.name })}
                            className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500/40 flex items-center justify-between gap-2 text-left"
                          >
                            <span className="font-bold text-white truncate">{p.playerName}</span>
                            <span className="text-[11px] text-slate-400 shrink-0">{p.playingRole || p.role}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Highlights & Video moved BELOW scorecard & tabs (hidden when empty for public) */}
        <MatchHighlightsStrip matchId={match.id} />

        {(match.highlightVideoUrl || viewerCanScore || user?.role === 'SUPER_ADMIN' || user?.role === 'SPORTS_ADMIN') && (
          <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
            <h2 className="text-sm font-black text-white flex items-center gap-2">
              <Video className="w-4 h-4 text-red-400" />
              Match Highlight Video
            </h2>
            {match.highlightVideoUrl ? (
              (() => {
                const embed = highlightEmbed(match.highlightVideoUrl);
                return embed.kind === 'iframe' ? (
                  <div className="aspect-video w-full overflow-hidden rounded-2xl bg-black">
                    <iframe
                      src={embed.src}
                      title={`${match.title} highlights`}
                      className="h-full w-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      loading="lazy"
                    />
                  </div>
                ) : (
                  <video
                    controls
                    preload="metadata"
                    playsInline
                    src={embed.src}
                    className="w-full aspect-video rounded-2xl bg-black"
                  />
                );
              })()
            ) : (
              <p className="text-xs text-slate-400">
                Attach a YouTube, Vimeo, or direct MP4 recording URL for this match (visible only to scorers/admins until linked).
              </p>
            )}
            {(viewerCanScore || user?.role === 'SUPER_ADMIN' || user?.role === 'SPORTS_ADMIN') && (
              <form
                className="flex flex-wrap items-center gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setVideoMsg('');
                  try {
                    const res = await api.patch(`/matches/${match.id}/highlight-video`, { url: videoUrlDraft.trim() || null });
                    if (res.data.success) {
                      setMatch({ ...match, highlightVideoUrl: res.data.data.highlightVideoUrl });
                      setVideoMsg(res.data.data.highlightVideoUrl ? 'Highlight video attached.' : 'Highlight video removed.');
                    }
                  } catch (err: any) {
                    setVideoMsg(err?.response?.data?.error?.message || 'Could not save the video link.');
                  }
                }}
              >
                <input
                  className="flex-1 min-w-[200px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  value={videoUrlDraft}
                  onChange={(e) => setVideoUrlDraft(e.target.value)}
                  placeholder="YouTube, Vimeo, or direct video URL"
                  aria-label="Highlight video URL"
                />
                <button type="submit" className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black">
                  {match.highlightVideoUrl ? 'Update' : 'Attach'}
                </button>
                {videoMsg && <span className="text-xs font-bold text-emerald-300">{videoMsg}</span>}
              </form>
            )}
          </section>
        )}

      </div>
      <PlayerQuickProfileModal
        isOpen={quickProfile !== null}
        onClose={() => setQuickProfile(null)}
        player={quickProfile?.player || null}
        sport={match.sport}
        teamName={quickProfile?.teamName}
        matchStats={
          quickProfile
            ? {
                batting: inningsList
                  .flatMap((i: any) => i.battingCard || [])
                  .find((b: any) => b.playerName === quickProfile.player.playerName),
                bowling: inningsList
                  .flatMap((i: any) => i.bowlingCard || [])
                  .find((bw: any) => bw.playerName === quickProfile.player.playerName),
              }
            : undefined
        }
      />
      {/* Mobile sticky score bar: LIVE ONLY, plain status, no duplicate Follow */}
      {isLiveStream && (
        <div className="md:hidden fixed inset-x-3 bottom-20 z-40 sg-card px-4 py-2.5 flex items-center justify-between gap-3 shadow-xl">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: 'var(--live)' }}>
              <span className="sg-live-dot animate-pulse" aria-hidden="true" />
              {statusLabel}
            </div>
            <div className="text-sm font-extrabold sg-text-ink tabular-nums truncate">
              {match.team1Name.split(' ')[0]} {match.team1ScoreDisplay} · {match.team2Name.split(' ')[0]} {match.team2ScoreDisplay}
            </div>
          </div>
          <ScorecardExportBar match={match} compact />
        </div>
      )}

      <PersonalPlayerCardSheet
        player={personalCardPlayer}
        match={match}
        onClose={() => setPersonalCardPlayer(null)}
      />

      <ShareKitSheet
        isOpen={shareKitOpen}
        onClose={() => setShareKitOpen(false)}
        match={match}
      />
    </div>
  );
};
