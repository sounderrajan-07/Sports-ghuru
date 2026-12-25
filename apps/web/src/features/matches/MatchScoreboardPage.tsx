import React, { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { usePreferences } from '../../context/PreferencesContext.js';
import { ShareBar } from '../../components/common/ShareBar.js';
import { EmptyState } from '../../components/ui/States.js';
import { MatchStatus } from '../../components/ui/MatchStatus.js';
import { BestMomentsStrip, extractBestMoments } from '../../components/matches/MatchMomentOverlay.js';
import { CricketWagonWheel, ScorecardExportBar } from '../../components/matches/ScorecardExportCard.js';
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
  const [celebration, setCelebration] = useState<CelebrationTrigger | null>(null);
  const [loading, setLoading] = useState(true);
  const [liveToast, setLiveToast] = useState('');
  const [streamStatus, setStreamStatus] = useState<'CONNECTING' | 'CONNECTED' | 'RECONNECTING'>('CONNECTING');
  const [activeTab, setActiveTab] = useState<
    'overview' | 'scorecard' | 'timeline' | 'commentary' | 'stats' | 'teams' | 'info'
  >('scorecard');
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
      if (res.data.success) setMatch(res.data.data);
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
        if (activeEvs[0]) {
          const cel = detectCelebrationFromEvent(updated.sport, activeEvs[0], activeEvs, updated.state);
          if (cel) {
            setCelebration(cel);
            setTimeout(() => setCelebration(null), 4200);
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
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        Loading broadcast scorecard...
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

  const isLive = match.status === 'LIVE';
  const isLiveStream = matchStatusUpper === 'LIVE' || matchStatusUpper === 'PAUSED';
  const isCompletedMatch = matchStatusUpper === 'COMPLETED' || matchStatusUpper === 'VERIFIED';
  const viewerCanScore = isAuthenticated && canScoreMatch(match, user);
  // Exactly one filled primary in the action row (SG-UI-16): Live Scorer when
  // the viewer can score, else Follow on live matches, else Request to Score.
  const followIsPrimary = isLiveStream && !viewerCanScore && isAuthenticated;
  const requestIsPrimary = !isLiveStream && !isCompletedMatch && isAuthenticated && !viewerCanScore;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-24">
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
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            <Link
              to={`/matches/${match.id}/broadcast?transparent=1`}
              target="_blank"
              rel="noopener noreferrer"
              className="sg-btn-secondary touch-target text-xs"
              title="Open the chromeless broadcast scorebug (OBS browser source)"
            >
              <Radio className="w-3.5 h-3.5" /> Broadcast Overlay
            </Link>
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
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DC2626] text-white text-xs font-black uppercase tracking-wider shadow-md">
                <span className="sg-live-dot animate-pulse" style={{ background: '#fff' }} aria-hidden="true" />
                LIVE
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full bg-white/10 border border-white/20 text-white text-xs font-black uppercase">
                {match.status}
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

          {/* Result / Live Situation Banner */}
          {(match.resultSummary || match.winnerName) && (
            <div className="mx-5 sm:mx-8 mb-4 px-4 py-3 rounded-2xl bg-white/10 border border-white/15 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-base font-bold text-white">
                <Trophy className="w-4 h-4 shrink-0 sg-lime-text" />
                <span>{match.resultSummary || `${match.winnerName} Won`}</span>
              </div>
              {match.sport === 'Cricket' && currentInnings && currentInnings.legalBalls > 0 && (
                <div className="flex flex-wrap items-center gap-3 text-xs font-black tabular-nums text-white/85">
                  <span>
                    CRR: {((currentInnings.runs / currentInnings.legalBalls) * 6).toFixed(2)}
                  </span>
                  {state.projectedScore && (
                    <span>Projected: {state.projectedScore}</span>
                  )}
                  {state.dlsParScore !== null && state.dlsParScore !== undefined && (
                    <span>DLS Par: {state.dlsParScore}</span>
                  )}
                  {typeof currentInnings.ballsSinceLastBoundary === 'number' && (
                    <span>
                      Last Boundary: {currentInnings.ballsSinceLastBoundary} ball(s) ago
                    </span>
                  )}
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

          {/* Toss, Win Prediction & Momentum Strip */}
          {(match.rulesConfig?.tossWinner || state.winProbability || activeEvents.length > 0) && (
            <div className="mx-5 sm:mx-8 mb-4 space-y-2.5">
              {match.rulesConfig?.tossWinner && (
                <div className="sg-band-strip px-4 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 font-bold">
                  🪙 Toss: <span className="text-white">{match.rulesConfig.tossWinner}</span> won &amp; elected to{' '}
                  {match.rulesConfig.tossDecision || 'play first'}
                  {match.rulesConfig?.ballType ? ` • ${match.rulesConfig.ballType}` : ''}
                </div>
              )}
              {(() => {
                const winP = state.winProbability;
                const t1Ev = activeEvents.filter((e: any) => e.teamName === match.team1Name).reduce((s: number, e: any) => s + Number(e.value || 1), 0);
                const t2Ev = activeEvents.filter((e: any) => e.teamName === match.team2Name).reduce((s: number, e: any) => s + Number(e.value || 1), 0);
                const sum = t1Ev + t2Ev;
                const t1Pct = winP ? winP.team1 : (sum > 0 ? Math.round((t1Ev / sum) * 100) : 50);
                const t2Pct = winP ? winP.team2 : 100 - t1Pct;
                return (
                  <div className="sg-band-strip bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-2.5 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider">
                      <span className="text-emerald-400">{match.team1Name} {winP ? 'Win Prob' : 'Momentum'} ({t1Pct}%)</span>
                      <span className="text-slate-500">{winP ? 'AI Win Predictor' : 'Live Meter'}</span>
                      <span className="text-amber-400">{match.team2Name} ({t2Pct}%)</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-amber-500/30 overflow-hidden flex">
                      <div className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-500" style={{ width: `${t1Pct}%` }} />
                      <div className="h-full bg-amber-400 transition-all duration-500" style={{ width: `${t2Pct}%` }} />
                    </div>
                  </div>
                );
              })()}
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

          {/* Share & Downloadable Scorecard Footer */}
          <div className="px-5 sm:px-8 py-4 border-t border-slate-800/80 bg-slate-950/40 flex flex-wrap items-center justify-between gap-3">
            <ScorecardExportBar match={match} />
            <ShareBar
              title={`${match.title} (${match.status})`}
              text={`${match.team1Name}: ${match.team1ScoreDisplay} vs ${match.team2Name}: ${match.team2ScoreDisplay}`}
            />
          </div>
        </div>

        <MatchHighlightsStrip matchId={match.id} />

        {/* Highlight video (Phase 3): externally hosted, deep-linked moments above */}
        {(match.highlightVideoUrl || viewerCanScore || user?.role === 'SUPER_ADMIN' || user?.role === 'SPORTS_ADMIN') && (
          <section className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-3">
            <h2 className="text-sm font-black text-white flex items-center gap-2">
              <Video className="w-5 h-5 text-red-400" />
              Match Highlight Video
              <span className="text-[11px] font-bold text-slate-500">Moments above deep-link into this video when it's a direct file link.</span>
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
              <p className="text-xs text-slate-500">
                No highlight video attached yet. The scorer or creator can link the match recording (YouTube, Vimeo or a direct video file) below.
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
                  className="flex-1 min-w-[220px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  value={videoUrlDraft}
                  onChange={(e) => setVideoUrlDraft(e.target.value)}
                  placeholder="Paste video URL — YouTube, Vimeo or https://…/match.mp4"
                  aria-label="Highlight video URL"
                />
                <button type="submit" className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black">
                  {match.highlightVideoUrl ? 'Update video' : 'Attach video'}
                </button>
                {videoMsg && <span className="text-xs font-bold text-emerald-300">{videoMsg}</span>}
              </form>
            )}
          </section>
        )}

        {/* Navigation Tabs (7 Structured Tabs) */}
        <EventCelebrationStage trigger={celebration} onDismiss={() => setCelebration(null)} />
        <MatchOutcomeCelebrationBanner match={match} />

        <div className="flex items-center gap-1.5 border-b border-slate-800 pb-3 overflow-x-auto no-scrollbar">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'scorecard', label: 'Scorecard' },
            { id: 'timeline', label: `Live Timeline (${activeEvents.length})` },
            { id: 'commentary', label: 'Commentary' },
            { id: 'stats', label: 'Statistics' },
            { id: 'teams', label: 'Teams & Players' },
            { id: 'info', label: 'Match Info' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className={`px-3.5 py-2 rounded-xl text-xs font-black whitespace-nowrap transition-colors ${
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
                      <span className="text-xs font-black text-emerald-400 mr-2">{ev.eventType}</span>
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

        {/* TAB: LIVE TIMELINE */}
        {activeTab === 'timeline' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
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
            <h2 className="font-black text-white text-base flex items-center gap-2 mb-4">
              <Clock className="w-4 h-4 text-emerald-400" /> Match Event Timeline
            </h2>
            {activeEvents.length === 0 ? (
              <EmptyState title="No Timeline Events Yet" description="Live match actions and milestones will appear here chronologically." />
            ) : (
              <div className="space-y-2.5">
                {activeEvents.map((ev: any) => (
                  <div
                    key={ev.id}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 flex items-start justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-400 text-xs font-black uppercase mr-2">
                        {ev.eventType}
                      </span>
                      <span className="text-slate-200">{ev.commentary}</span>
                    </div>
                    <span className="text-xs text-slate-500 shrink-0 tabular-nums">#{ev.sequenceNo}</span>
                  </div>
                ))}
              </div>
            )}

            {Array.isArray(match.corrections) && match.corrections.length > 0 && (
              <div className="mt-6 pt-5 border-t border-slate-800 space-y-2.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-amber-400">
                  Official Audit &amp; Corrections Log ({match.corrections.length})
                </h3>
                {match.corrections.map((c: any) => (
                  <div
                    key={c.id}
                    className="bg-amber-950/20 border border-amber-500/30 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-xs font-black uppercase mr-2">
                        {c.actionType}
                      </span>
                      <span className="text-slate-200">{c.reason || 'Event corrected or reverted by official scorer.'}</span>
                    </div>
                    <span className="text-xs text-slate-400 tabular-nums">
                      {c.createdAt ? new Date(c.createdAt).toLocaleString() : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB: COMMENTARY */}
        {activeTab === 'commentary' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-black text-white text-base">Play-by-Play Commentary (EN / தமிழ்)</h2>
              <div className="inline-flex rounded-xl border border-slate-700 bg-slate-950 p-0.5 text-xs font-black">
                {(['both', 'en', 'ta'] as const).map((langOpt) => (
                  <button
                    key={langOpt}
                    type="button"
                    onClick={() => setCommentaryLang(langOpt)}
                    className={`px-3 py-1 rounded-lg ${
                      commentaryLang === langOpt ? 'bg-[#047857] text-white' : 'text-slate-400'
                    }`}
                  >
                    {langOpt === 'both' ? 'EN + தமிழ்' : langOpt === 'en' ? 'English' : 'தமிழ்'}
                  </button>
                ))}
              </div>
            </div>
            {activeEvents.length === 0 ? (
              <EmptyState title="No Commentary Yet" description="Ball-by-ball and play-by-play commentary updates automatically as the scorer records events." />
            ) : (
              <div className="divide-y divide-slate-800">
                {activeEvents.map((ev: any) => {
                  const canEditCom = Boolean(
                    user &&
                      (user.id === match.scorerUserId ||
                        user.id === match.organizerId ||
                        user.role === 'SUPER_ADMIN' ||
                        user.role === 'SPORTS_ADMIN')
                  );
                  const isEditingThis = editingComId === ev.id;
                  return (
                    <div key={ev.id} className="py-3 flex flex-col gap-2 text-xs">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <span className="px-2 py-0.5 rounded bg-slate-800 text-blue-300 font-black shrink-0">#{ev.sequenceNo}</span>
                          <div className="space-y-1">
                            {(commentaryLang === 'both' || commentaryLang === 'en') && (
                              <div className="text-slate-200 leading-relaxed font-semibold">{ev.commentary}</div>
                            )}
                            {(commentaryLang === 'both' || commentaryLang === 'ta') && ev.commentaryTa && (
                              <div className="text-emerald-300/90 leading-relaxed">{ev.commentaryTa}</div>
                            )}
                            {ev.manualNote && (
                              <div className="text-[11px] font-bold text-amber-300">Note: {ev.manualNote}</div>
                            )}
                          </div>
                        </div>
                        {canEditCom && !isEditingThis && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingComId(ev.id);
                              setEditingComEn(ev.commentary || '');
                              setEditingComTa(ev.commentaryTa || '');
                              setEditingComNote(ev.manualNote || '');
                            }}
                            className="shrink-0 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold"
                          >
                            Edit
                          </button>
                        )}
                      </div>

                      {isEditingThis && (
                        <div className="ml-8 p-3 rounded-xl bg-slate-950 border border-slate-700 space-y-2">
                          <input
                            type="text"
                            value={editingComEn}
                            onChange={(e) => setEditingComEn(e.target.value)}
                            placeholder="English commentary"
                            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                          />
                          <input
                            type="text"
                            value={editingComTa}
                            onChange={(e) => setEditingComTa(e.target.value)}
                            placeholder="Tamil commentary"
                            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                          />
                          <input
                            type="text"
                            value={editingComNote}
                            onChange={(e) => setEditingComNote(e.target.value)}
                            placeholder="Optional manual commentary note"
                            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-amber-200"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                await api.patch(`/matches/${match.id}/events/${ev.id}/commentary`, {
                                  commentary: editingComEn,
                                  commentaryTa: editingComTa || null,
                                  manualNote: editingComNote || null,
                                });
                                setEditingComId(null);
                                await fetchMatch();
                              }}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-black"
                            >
                              Save Commentary
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingComId(null)}
                              className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 font-bold"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {Array.isArray(match.corrections) && match.corrections.length > 0 && (
              <div className="mt-6 pt-5 border-t border-slate-800 space-y-2.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-amber-400">
                  Official Audit &amp; Corrections Log ({match.corrections.length})
                </h3>
                {match.corrections.map((c: any) => (
                  <div
                    key={c.id}
                    className="bg-amber-950/20 border border-amber-500/30 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-xs font-black uppercase mr-2">
                        {c.actionType}
                      </span>
                      <span className="text-slate-200">{c.reason || 'Event corrected or reverted by official scorer.'}</span>
                    </div>
                    <span className="text-xs text-slate-400 tabular-nums">
                      {c.createdAt ? new Date(c.createdAt).toLocaleString() : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB: STATISTICS */}
        {activeTab === 'stats' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5 text-xs">
            <h2 className="font-black text-white text-base">Match Statistics ({match.sport})</h2>
            {match.sport === 'Cricket' && inningsList.length > 0 ? (
              <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {inningsList.map((inn: any) => {
                    const extrasTotal =
                      (inn.extras?.wides || 0) +
                      (inn.extras?.noBalls || 0) +
                      (inn.extras?.byes || 0) +
                      (inn.extras?.legByes || 0);
                    return (
                      <div key={inn.inningsNumber} className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
                        <div className="font-black text-emerald-400">{inn.battingTeam}</div>
                        <div className="flex justify-between"><span className="text-slate-400">Total Runs</span><span className="font-bold text-white">{inn.runs}/{inn.wickets}</span></div>
                        <div className="flex justify-between"><span className="text-slate-400">Run Rate</span><span className="font-bold text-white">{inn.legalBalls ? ((inn.runs / inn.legalBalls) * 6).toFixed(2) : '0.00'}</span></div>
                        <div className="flex justify-between"><span className="text-slate-400">Dot Balls</span><span className="font-bold text-emerald-300">{inn.dotBalls || 0}</span></div>
                        <div className="flex justify-between"><span className="text-slate-400">Extras Conceded</span><span className="font-bold text-white">{extrasTotal}</span></div>
                      </div>
                    );
                  })}
                </div>
                <MatchAnalyticsPanel match={match} />
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                    <div className="font-bold text-emerald-400">{match.team1Name}</div>
                    <div className="text-2xl font-black text-white mt-1">{match.team1ScoreDisplay}</div>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                    <div className="font-bold text-amber-400">{match.team2Name}</div>
                    <div className="text-2xl font-black text-white mt-1">{match.team2ScoreDisplay}</div>
                  </div>
                </div>
                <MatchAnalyticsPanel match={match} />
              </div>
            )}
          </div>
        )}

        {/* TAB: TEAMS & PLAYERS */}
        {activeTab === 'teams' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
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
              const resolvedCaptain = dbLineup.find((l: any) => l.isCaptain)?.playerName || teamObj.captain;
              const activeNames = Array.from(
                new Set([
                  ...activeEvents.filter((ev: any) => ev.teamName === teamObj.name && ev.actorName).map((ev: any) => ev.actorName),
                  ...inningsList
                    .filter((i: any) => i.battingTeam === teamObj.name)
                    .flatMap((i: any) => (i.battingCard || []).map((b: any) => b.playerName)),
                ])
              );
              const starters = registeredRoster.filter((r) => !r.isSub);
              const subs = registeredRoster.filter((r) => Boolean(r.isSub));

              return (
                <div key={teamObj.name} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-black text-white text-sm">{teamObj.name} Squad</h3>
                    {resolvedCaptain && (
                      <span className="px-2 py-0.5 rounded bg-amber-400/15 text-amber-300 text-xs font-black">
                        C: {resolvedCaptain}
                      </span>
                    )}
                  </div>

                  {registeredRoster.length > 0 ? (
                    <div className="space-y-3">
                      <div>
                        <div className="text-xs font-black uppercase text-emerald-400 mb-1.5">Playing Lineup ({starters.length})</div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {starters.map((p: any, idx: number) => {
                            const isWK = Boolean(p.isWicketkeeper) || String(p.role || '').toLowerCase().includes('keeper');
                            const isCap = Boolean(p.isCaptain) || p.playerName === resolvedCaptain;
                            const isVC = Boolean(p.isViceCaptain);
                            const isLibero = Boolean(p.isLibero);
                            return (
                              <div
                                key={idx}
                                role="button"
                                tabIndex={0}
                                onClick={() => setQuickProfile({ player: p, teamName: teamObj.name })}
                                className="px-3 py-2 rounded-xl bg-slate-950 hover:bg-slate-900 border border-slate-800 hover:border-emerald-500/40 flex items-center justify-between gap-2.5 cursor-pointer transition-all"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <PlayerAvatar
                                    name={p.playerName}
                                    photoUrl={p.photoUrl}
                                    jerseyNumber={p.jerseyNumber}
                                    isVerified={p.isVerified}
                                    size="sm"
                                    tone={teamObj.side === 'TEAM1' ? 'emerald' : 'amber'}
                                  />
                                  <div className="min-w-0">
                                    {p.isPhoneInvite && !p.athleteProfileId ? (
                                      <Link
                                        to={`/register?phone=${encodeURIComponent(p.usernameOrPhone || '')}&name=${encodeURIComponent(p.playerName)}&sport=${encodeURIComponent(match.sport)}&team=${encodeURIComponent(teamObj.name)}`}
                                        onClick={(e) => e.stopPropagation()}
                                        className="font-bold text-amber-300 hover:underline truncate block"
                                        title="Invited via phone — click to create & claim Sports Ghuru profile"
                                      >
                                        {p.playerName} • Claim Profile
                                      </Link>
                                    ) : (
                                      <span className="font-bold text-white hover:text-emerald-400 truncate block">
                                        {p.playerName}
                                      </span>
                                    )}
                                    <span className="text-xs text-slate-400">{p.playingRole || p.role}</span>
                                  </div>
                                </div>
                                <div className="flex gap-1 shrink-0">
                                  {isCap && <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-xs font-black">C</span>}
                                  {isVC && <span className="px-1.5 py-0.5 rounded bg-blue-400/20 text-blue-300 text-xs font-black">VC</span>}
                                  {isWK && <span className="px-1.5 py-0.5 rounded bg-cyan-400/20 text-cyan-300 text-xs font-black">WK</span>}
                                  {isLibero && <span className="px-1.5 py-0.5 rounded bg-purple-400/20 text-purple-300 text-xs font-black">LIB</span>}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                      {subs.length > 0 && (
                        <div>
                          <div className="text-xs font-black uppercase text-slate-400 mb-1">Substitutes ({subs.length})</div>
                          <div className="flex flex-wrap gap-1.5">
                            {subs.map((p: any, idx: number) => (
                              <span key={idx} className="px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-slate-300 text-xs">
                                {p.playerName} (SUB)
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : activeNames.length === 0 ? (
                    <p className="text-slate-400">Active squad members will appear as players participate in the match.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {activeNames.map((player: any) => (
                        <span key={player} className="px-3 py-1 rounded-full bg-slate-950 border border-slate-800 text-slate-200 font-semibold">
                          {player}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 3: MATCH INFO */}
        {activeTab === 'info' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3 text-xs">
            <h2 className="font-black text-white text-base flex items-center gap-2 mb-2">
              <Activity className="w-4 h-4 text-blue-400" /> Match Information
            </h2>
            <div className="flex justify-between py-2 border-b border-slate-800">
              <span className="text-slate-400">Sport & Format</span>
              <span className="font-bold text-white">{match.sport} ({match.format})</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-800">
              <span className="text-slate-400">Category</span>
              <span className="font-bold text-white">{match.competitionCategory}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-800">
              <span className="text-slate-400">Venue</span>
              <span className="font-bold text-white">{match.venue}, {match.city}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-400">Scheduled Time</span>
              <span className="font-bold text-white">{match.scheduledAt}</span>
            </div>
          </div>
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
      {/* Mobile sticky score bar (SG-UI-34): mini score + Follow, above the bottom nav */}
      <div className="md:hidden fixed inset-x-3 bottom-20 z-40 sg-card px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide" style={{ color: isLiveStream ? 'var(--live)' : 'var(--muted)' }}>
            {isLiveStream && <span className="sg-live-dot animate-pulse" aria-hidden="true" />}
            {isLiveStream ? 'Live' : matchStatusUpper}
          </div>
          <div className="text-sm font-extrabold sg-text-ink tabular-nums truncate">
            {match.team1Name.split(' ')[0]} {match.team1ScoreDisplay} · {match.team2Name.split(' ')[0]} {match.team2ScoreDisplay}
          </div>
        </div>
        <button
          type="button"
          onClick={() => toggleFollow({ id: match.id, type: 'match', label: match.title })}
          className={`${followIsPrimary ? 'sg-btn-primary' : 'sg-btn-secondary'} touch-target text-xs shrink-0`}
          aria-pressed={isFollowed(match.id)}
        >
          {isFollowed(match.id) ? <BellRing className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
          {isFollowed(match.id) ? 'Following' : 'Follow'}
        </button>
      </div>
    </div>
  );
};
