import React, { Suspense, useRef, useState, useEffect, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { ConfirmationDialog } from '../../components/ui/States.js';
import { LineupManagerModal } from '../../components/matches/LineupManagerModal.js';
import { EventCorrectionModal } from '../../components/matches/EventCorrectionModal.js';
import { TossAnimationStudio } from '../../components/matches/TossAnimationStudio.js';
import { MatchAnalyticsPanel } from '../../components/matches/MatchAnalyticsPanel.js';
import { PlayerQuickProfileModal } from '../../components/matches/PlayerQuickProfileModal.js';
import { CricketWagonSelectorModal } from '../../components/matches/CricketWagonSelectorModal.js';
import { ScorerStickyHeader } from '../../components/scoring/shared/ScorerStickyHeader.js';
import { ScorerProControlsBar } from '../../components/matches/ScorerProControlsBar.js';
import { MatchAssistantExplainCard } from '../../components/matches/MatchAssistantExplainCard.js';

const lazyNamed = <T extends Record<string, React.ComponentType<any>>>(
  loader: () => Promise<T>,
  key: keyof T
) => React.lazy(() => loader().then((m) => ({ default: m[key] as React.ComponentType<any> })));

const CricketScorerConsole = lazyNamed(() => import('../../components/scoring/cricket/CricketScorerConsole.js'), 'CricketScorerConsole');
const FootballScorerConsole = lazyNamed(() => import('../../components/scoring/football/FootballScorerConsole.js'), 'FootballScorerConsole');
const BasketballScorerConsole = lazyNamed(() => import('../../components/scoring/basketball/BasketballScorerConsole.js'), 'BasketballScorerConsole');
const VolleyballScorerConsole = lazyNamed(() => import('../../components/scoring/volleyball/VolleyballScorerConsole.js'), 'VolleyballScorerConsole');
const KabaddiScorerConsole = lazyNamed(() => import('../../components/scoring/kabaddi/KabaddiScorerConsole.js'), 'KabaddiScorerConsole');
const BadmintonScorerConsole = lazyNamed(() => import('../../components/scoring/racket/BadmintonScorerConsole.js'), 'BadmintonScorerConsole');
const TennisScorerConsole = lazyNamed(() => import('../../components/scoring/racket/TennisScorerConsole.js'), 'TennisScorerConsole');
const TableTennisScorerConsole = lazyNamed(() => import('../../components/scoring/tabletennis/TableTennisScorerConsole.js'), 'TableTennisScorerConsole');
const HockeyScorerConsole = lazyNamed(() => import('../../components/scoring/hockey/HockeyScorerConsole.js'), 'HockeyScorerConsole');
const AthleticsScorerConsole = lazyNamed(() => import('../../components/scoring/athletics/AthleticsScorerConsole.js'), 'AthleticsScorerConsole');
const SwimmingScorerConsole = lazyNamed(() => import('../../components/scoring/swimming/SwimmingScorerConsole.js'), 'SwimmingScorerConsole');
const ChessScorerConsole = lazyNamed(() => import('../../components/scoring/chess/ChessScorerConsole.js'), 'ChessScorerConsole');

const CricketScorecardView = lazyNamed(() => import('../../components/scoring/cricket/CricketScorecardView.js'), 'CricketScorecardView');
const FootballScorecardView = lazyNamed(() => import('../../components/scoring/football/FootballScorecardView.js'), 'FootballScorecardView');
const BasketballScorecardView = lazyNamed(() => import('../../components/scoring/basketball/BasketballScorecardView.js'), 'BasketballScorecardView');
const VolleyballScorecardView = lazyNamed(() => import('../../components/scoring/volleyball/VolleyballScorecardView.js'), 'VolleyballScorecardView');
const KabaddiScorecardView = lazyNamed(() => import('../../components/scoring/kabaddi/KabaddiScorecardView.js'), 'KabaddiScorecardView');
const RacketScorecardView = lazyNamed(() => import('../../components/scoring/racket/RacketScorecardView.js'), 'RacketScorecardView');
const TableTennisScorecardView = lazyNamed(() => import('../../components/scoring/tabletennis/TableTennisScorecardView.js'), 'TableTennisScorecardView');
const HockeyScorecardView = lazyNamed(() => import('../../components/scoring/hockey/HockeyScorecardView.js'), 'HockeyScorecardView');
const AthleticsScorecardView = lazyNamed(() => import('../../components/scoring/athletics/AthleticsScorecardView.js'), 'AthleticsScorecardView');
const SwimmingScorecardView = lazyNamed(() => import('../../components/scoring/swimming/SwimmingScorecardView.js'), 'SwimmingScorecardView');
const ChessScorecardView = lazyNamed(() => import('../../components/scoring/chess/ChessScorecardView.js'), 'ChessScorecardView');
const CelebrationStage = React.lazy(() => import('../../components/animation/CelebrationStage.js'));
import {
  buildCelebrationPayloadFromMatchEvent,
  CelebrationQueue,
  saveMomentRecord,
  type CelebrationEventPayload,
} from '../../lib/celebrationEngine.js';
import {
  CelebrationTrigger,
  detectCelebrationFromEvent,
  MatchOutcomeCelebrationBanner,
} from '../../components/matches/StadiumCelebrationOverlay.js';
import {
  BestMomentsStrip,
  detectLatestMoment,
  extractBestMoments,
  getSportVisualTheme,
  MatchMoment,
  MatchMomentBanner,
} from '../../components/matches/MatchMomentOverlay.js';
import {
  Lock,
  BarChart3,
  Sliders,
  History,
  AlertTriangle,
  Edit3,
  Coins,
  TrendingUp,
  X,
  ShieldCheck,
} from 'lucide-react';
import { canScoreMatch as canScoreMatchFor, isMatchCreator } from '../../lib/matchAccess.js';
import { defaultTossDecision, tossDecisionLabel } from '../../lib/toss.js';

function getExtrasTotal(extras: any): number {
  if (typeof extras === 'number') return extras;
  if (extras && typeof extras === 'object') {
    return (
      (Number(extras.wides) || 0) +
      (Number(extras.noBalls) || 0) +
      (Number(extras.byes) || 0) +
      (Number(extras.legByes) || 0)
    );
  }
  return 0;
}

export const LiveScorerConsolePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [match, setMatch] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [consoleTab, setConsoleTab] = useState<'scoring' | 'scorecard' | 'analysis' | 'timeline'>('scoring');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [sunlight, setSunlight] = useState<boolean>(() => {
    try {
      return localStorage.getItem('sg_scorer_sunlight') === '1';
    } catch {
      return false;
    }
  });
  const toggleSunlight = () => {
    setSunlight((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sg_scorer_sunlight', next ? '1' : '0');
      } catch {}
      return next;
    });
  };
  const [selectedInnings, setSelectedInnings] = useState(1);
  const [activeMoment, setActiveMoment] = useState<MatchMoment | null>(null);
  const [confirmAction, setConfirmAction] = useState<null | 'COMPLETED' | 'RESULT_PENDING_APPROVAL' | 'ABANDONED'>(null);
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const queueKey = `sg_offline_queue_${id}`;
  const [offlineQueue, setOfflineQueue] = useState<any[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(`sg_offline_queue_${id}`) || '[]');
    } catch {
      return [];
    }
  });

  // Cricket active player state
  const [striker, setStriker] = useState('Batter 1');
  const [nonStriker, setNonStriker] = useState('Batter 2');
  const [bowler, setBowler] = useState('Bowler 1');
  const [shotZone, setShotZone] = useState<string>('');
  const [askWagonOnRun, setAskWagonOnRun] = useState<boolean>(true);
  const [pendingRunForWagon, setPendingRunForWagon] = useState<number | null>(null);
  const [pendingCatchWicket, setPendingCatchWicket] = useState<{
    dismissedBatter: string;
    wicketType: string;
    fielder: string;
    nextBatter: string;
  } | null>(null);

  // Toss & Innings Openers modal state
  const [showTossModal, setShowTossModal] = useState(false);
  const [tossWinnerInput, setTossWinnerInput] = useState('');
  const [tossDecisionInput, setTossDecisionInput] = useState(defaultTossDecision('Cricket'));
  const [scorerAccessRequested, setScorerAccessRequested] = useState(false);
  const [showScorerAccess, setShowScorerAccess] = useState(false);
  const [accessQuery, setAccessQuery] = useState('');
  const [accessResults, setAccessResults] = useState<any[]>([]);
  const [accessBusy, setAccessBusy] = useState(false);
  const [openerStriker, setOpenerStriker] = useState('');
  const [openerNonStriker, setOpenerNonStriker] = useState('');
  const [openerBowler, setOpenerBowler] = useState('');
  const [showSecondInningsModal, setShowSecondInningsModal] = useState(false);
  const [secondStriker, setSecondStriker] = useState('');
  const [secondNonStriker, setSecondNonStriker] = useState('');
  const [secondBowler, setSecondBowler] = useState('');
  const [quickProfileTarget, setQuickProfileTarget] = useState<{ player: any; teamName?: string } | null>(null);
  const [celebrationEvent, setCelebrationEvent] = useState<CelebrationEventPayload | null>(null);
  const celQueueRef = useRef<CelebrationQueue>(new CelebrationQueue(2));

  const [regPlayers, setRegPlayers] = useState<any[]>([]);
  const [ruleError, setRuleError] = useState<{ code?: string; message: string } | null>(null);
  const [showLineupModal, setShowLineupModal] = useState(false);
  const [correctTargetEvent, setCorrectTargetEvent] = useState<any | null>(null);

  const loadMatch = async () => {
    try {
      const res = await api.get(`/matches/${id}`);
      if (res.data.success) {
        const m = res.data.data;
        setMatch(m);
        const evs = (m.events || []).filter((e: any) => !e.isReverted);
        const detected = detectLatestMoment(m.sport, evs, m.state);
        if (detected) {
          setActiveMoment(detected);
        }
        if (m.sport === 'Cricket' && Array.isArray(m.state?.innings)) {
          const cur = m.state.innings[m.state.innings.length - 1];
          if (cur) {
            setStriker(cur.striker || 'Batter 1');
            setNonStriker(cur.nonStriker || 'Batter 2');
            setBowler(cur.currentBowler || 'Bowler 1');
            setSelectedInnings(m.state.innings.length);
          }
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const [offlineSyncMsg, setOfflineSyncMsg] = useState<string>('');

  const persistOfflineQueue = (items: any[]) => {
    try {
      localStorage.setItem(queueKey, JSON.stringify(items));
    } catch {}
    setOfflineQueue(items);
  };

  const syncOfflineQueue = async () => {
    const raw = localStorage.getItem(queueKey);
    const pending: any[] = raw ? JSON.parse(raw) : [];
    if (pending.length === 0) return;

    setBusy(true);
    setOfflineSyncMsg(`Syncing ${pending.length} queued event(s) in order...`);
    let latestVersion: number | undefined = match?.stateVersion;
    const remaining: any[] = [];
    let syncedCount = 0;

    for (let i = 0; i < pending.length; i++) {
      try {
        const queuedPayload = {
          ...pending[i],
          expectedStateVersion: latestVersion ?? pending[i].expectedStateVersion,
        };
        const res = await api.post(`/matches/${id}/events`, queuedPayload);
        if (res.data.success && res.data.data) {
          setMatch(res.data.data);
          latestVersion = res.data.data.stateVersion;
          syncedCount++;
        }
      } catch (err: any) {
        if (!err.response || err.code === 'ERR_NETWORK') {
          // Network dropped mid-sync; preserve order for retry
          remaining.push(...pending.slice(i));
          setOfflineSyncMsg(`Connection interrupted after ${syncedCount} sync(s) — ${remaining.length} still queued.`);
          break;
        }
        // Server returned a version conflict or rule error — reload state and re-try if 409 once
        if (err.response?.status === 409) {
          try {
            const latestRes = await api.get(`/matches/${id}`);
            const freshVersion = latestRes.data?.data?.stateVersion;
            if (freshVersion !== undefined) {
              const retryRes = await api.post(`/matches/${id}/events`, {
                ...pending[i],
                expectedStateVersion: freshVersion,
              });
              if (retryRes.data.success && retryRes.data.data) {
                setMatch(retryRes.data.data);
                latestVersion = retryRes.data.data.stateVersion;
                syncedCount++;
                continue;
              }
            }
          } catch {}
        }
        const errObj = err.response?.data?.error;
        setRuleError({
          code: errObj?.code,
          message: errObj?.message || 'A queued offline event violated match rules and was halted.',
        });
        remaining.push(...pending.slice(i + 1));
        break;
      }
    }

    persistOfflineQueue(remaining);
    if (remaining.length === 0 && syncedCount > 0) {
      setOfflineSyncMsg(`All ${syncedCount} offline event(s) synced cleanly without duplicates ✓`);
      setTimeout(() => setOfflineSyncMsg(''), 4000);
    }
    setBusy(false);
  };

  useEffect(() => {
    loadMatch();
    const onOnline = () => {
      setIsOnline(true);
      syncOfflineQueue();
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [id]);

  const sendEvent = async (payload: any) => {
    setRuleError(null);
    const enrichedPayload = {
      ...payload,
      idempotencyKey: payload.idempotencyKey || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      expectedStateVersion: payload.expectedStateVersion ?? match?.stateVersion,
    };

    if (!navigator.onLine) {
      const next = [...offlineQueue, enrichedPayload];
      persistOfflineQueue(next);
      setOfflineSyncMsg(`Offline: ${next.length} event(s) queued on device — will sync in order when online.`);
      return;
    }

    setBusy(true);
    try {
      const res = await api.post(`/matches/${id}/events`, enrichedPayload);
      if (res.data.success) {
        const m = res.data.data;
        setMatch(m);
        const evs = (m.events || []).filter((e: any) => !e.isReverted);
        const detected = detectLatestMoment(m.sport, evs, m.state);
        if (detected) {
          setActiveMoment(detected);
        }
        if (evs[0]) {
          const payload = buildCelebrationPayloadFromMatchEvent(m, evs[0], evs);
          if (payload) {
            const qRes = celQueueRef.current.enqueue(payload);
            if (qRes.accepted) saveMomentRecord(m.id, payload);
            if (qRes.startNow) setCelebrationEvent(qRes.startNow);
          }
        }
        if (m.sport === 'Cricket' && Array.isArray(m.state?.innings)) {
          const cur = m.state.innings[m.state.innings.length - 1];
          if (cur) {
            setStriker(cur.striker || striker);
            setNonStriker(cur.nonStriker || nonStriker);
            setBowler(cur.currentBowler || bowler);
          }
        }
      }
    } catch (err: any) {
      if (!err.response || err.code === 'ERR_NETWORK') {
        const next = [...offlineQueue, enrichedPayload];
        persistOfflineQueue(next);
        setIsOnline(false);
        setOfflineSyncMsg(`Network dropped mid-request — event queued on device (${next.length} pending).`);
      } else {
        const errObj = err.response?.data?.error;
        setRuleError({
          code: errObj?.code,
          message: errObj?.message || 'Scoring action blocked by match rule engine.',
        });
        if (err.response?.status === 409 || errObj?.code === 'STATE_VERSION_CONFLICT') {
          await loadMatch();
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleUndo = async () => {
    setRuleError(null);
    setBusy(true);
    try {
      const res = await api.post(`/matches/${id}/undo`);
      if (res.data.success) setMatch(res.data.data);
    } catch (err: any) {
      const errObj = err.response?.data?.error;
      setRuleError({
        code: errObj?.code,
        message: errObj?.message || 'Nothing to undo.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleStatus = async (status: string) => {
    setRuleError(null);
    setBusy(true);
    try {
      const res = await api.patch(`/matches/${id}/status`, { status });
      if (res.data.success) await loadMatch();
    } catch (err: any) {
      const errObj = err.response?.data?.error;
      setRuleError({
        code: errObj?.code,
        message: errObj?.message || 'Failed to update match status.',
      });
    } finally {
      setBusy(false);
    }
  };

  const rosterPlayers = useMemo(() => {
    const rc = match?.rulesConfig || {};
    const dedup = (arr: any[]) => {
      const seen = new Set<string>();
      return arr.filter((p) => {
        const key = String(p.playerName || '').trim().toLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    };
    const dbLineups: any[] = Array.isArray(match?.lineups) ? match.lineups : [];
    const t1Raw = dbLineups.some((l) => l.teamSide === 'TEAM1')
      ? dbLineups.filter((l) => l.teamSide === 'TEAM1').sort((a, b) => (a.positionOrder ?? 0) - (b.positionOrder ?? 0))
      : Array.isArray(rc.team1Roster) ? rc.team1Roster : [];
    const t2Raw = dbLineups.some((l) => l.teamSide === 'TEAM2')
      ? dbLineups.filter((l) => l.teamSide === 'TEAM2').sort((a, b) => (a.positionOrder ?? 0) - (b.positionOrder ?? 0))
      : Array.isArray(rc.team2Roster) ? rc.team2Roster : [];

    const t1Entries = dedup(t1Raw);
    const t2Entries = dedup(t2Raw);
    return {
      t1: t1Entries.map((r: any) => r.playerName),
      t2: t2Entries.map((r: any) => r.playerName),
      t1Entries,
      t2Entries,
    };
  }, [match]);

  useEffect(() => {
    if (!activeMoment) return;
    const t = setTimeout(() => setActiveMoment(null), 5500);
    return () => clearTimeout(t);
  }, [activeMoment]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    api
      .get('/matches/players/lookup?q=')
      .then((res) => {
        if (active && res.data.success) setRegPlayers(res.data.data || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  if (authLoading) {
    return <div className="min-h-screen bg-brand-midnight flex items-center justify-center text-slate-400">Checking your scorer access…</div>;
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-brand-midnight flex flex-col items-center justify-center px-4 text-center">
        <Lock className="w-12 h-12 text-amber-400 mb-3" />
        <h2 className="text-xl font-black text-white">Authorised Scorer Access Required</h2>
        <p className="text-xs text-slate-400 mt-1">Please log in to score live matches.</p>
        <Link to="/login" className="mt-4 px-5 py-2.5 bg-emerald-500 text-slate-950 font-black rounded-xl text-xs">
          Log In
        </Link>
      </div>
    );
  }

  if (loading) return <div className="min-h-screen bg-brand-midnight flex items-center justify-center text-slate-400">Loading scorer...</div>;
  if (!match) return <div className="min-h-screen bg-brand-midnight flex items-center justify-center text-slate-400">Match not found.</div>;

  const viewerCanScore = canScoreMatchFor(match, user);
  const viewerIsCreator = isMatchCreator(match, user);

  if (!viewerCanScore) {
    return (
      <div className="min-h-screen bg-brand-midnight flex flex-col items-center justify-center px-4 text-center">
        <Lock className="w-12 h-12 text-amber-400 mb-3" />
        <h2 className="text-xl font-black text-white">Assigned Scorer Only</h2>
        <p className="text-xs text-slate-400 mt-1 max-w-md">
          Only the match creator, the assigned scorer, or someone the creator has granted scorer access can record live
          events for this match. You can watch the public scorecard or request access from the host.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Link to={`/matches/${match.id}`} className="px-5 py-2.5 bg-blue-600 text-white font-black rounded-xl text-xs">
            View Public Scorecard
          </Link>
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
            className="touch-target px-5 py-2.5 bg-slate-800 border border-slate-700 text-cyan-300 font-black rounded-xl text-xs disabled:opacity-60 inline-flex items-center gap-1.5"
          >
            <ShieldCheck className="w-3.5 h-3.5" /> {scorerAccessRequested ? 'Request Sent to Host' : 'Request Scorer Access'}
          </button>
        </div>
      </div>
    );
  }

  const isFinalized = ['COMPLETED', 'RESULT_PENDING_APPROVAL', 'VERIFIED', 'ABANDONED'].includes(match.status);
  const canCorrectEvents = !match.isVerified || ['SUPER_ADMIN', 'SPORTS_ADMIN'].includes(user?.role || '');
  const activeEvents = (match.events || []).filter((e: any) => !e.isReverted);
  const sportTheme = getSportVisualTheme(match.sport);
  const bestMoments = extractBestMoments(match.sport, activeEvents);
  const inningsList: any[] = Array.isArray(match.state?.innings) ? match.state.innings : [];
  const currentInnings = inningsList[inningsList.length - 1];
  const firstInnings = inningsList[0];
  const maxOvers = Number(match.rulesConfig?.overs || 20);
  const chaseTarget = inningsList.length >= 2 && firstInnings ? Number(firstInnings.runs || 0) + 1 : null;
  const runsNeeded = chaseTarget !== null && currentInnings ? Math.max(0, chaseTarget - Number(currentInnings.runs || 0)) : null;
  const ballsLeft = currentInnings ? Math.max(0, maxOvers * 6 - Number(currentInnings.legalBalls || 0)) : 0;
  const requiredRR = runsNeeded !== null && ballsLeft > 0 ? ((runsNeeded / ballsLeft) * 6).toFixed(2) : null;

  const openTossFlow = () => {
    const w = match.tossWinner || match.team1Name;
    const d = match.tossDecision || defaultTossDecision(match.sport);
    setTossWinnerInput(w);
    setTossDecisionInput(d);
    if (match.sport === 'Cricket') {
      const dLow = d.toLowerCase();
      const b1st =
        w === match.team1Name
          ? !dLow.includes('bowl') && !dLow.includes('field')
          : dLow.includes('bowl') || dLow.includes('field');
      const bS = b1st ? rosterPlayers.t1Entries : rosterPlayers.t2Entries;
      const bwS = b1st ? rosterPlayers.t2Entries : rosterPlayers.t1Entries;
      setOpenerStriker(striker !== 'Batter 1' ? striker : bS[0]?.playerName || '');
      setOpenerNonStriker(nonStriker !== 'Batter 2' ? nonStriker : bS[1]?.playerName || '');
      setOpenerBowler(bowler !== 'Bowler 1' ? bowler : (bwS.find((p: any) => !p.isWicketkeeper) || bwS[0])?.playerName || '');
    }
    setShowTossModal(true);
  };

  const openSecondInningsFlow = () => {
    const inn2Bat = currentInnings?.bowlingTeam || match.team2Name;
    const inn2Bowl = currentInnings?.battingTeam || match.team1Name;
    const bSquad = inn2Bat === match.team1Name ? rosterPlayers.t1Entries : rosterPlayers.t2Entries;
    const bwSquad = inn2Bowl === match.team1Name ? rosterPlayers.t1Entries : rosterPlayers.t2Entries;
    setSecondStriker(bSquad[0]?.playerName || 'Batter 1');
    setSecondNonStriker(bSquad[1]?.playerName || 'Batter 2');
    setSecondBowler((bwSquad.find((p: any) => !p.isWicketkeeper) || bwSquad[0])?.playerName || 'Bowler 1');
    setShowSecondInningsModal(true);
  };

  return (
    <div
      className={`${
        isFullscreen
          ? 'fixed inset-0 z-[55] overflow-y-auto bg-brand-midnight text-slate-100 pb-20'
          : 'min-h-screen bg-brand-midnight text-slate-100 pb-24'
      }${sunlight ? ' sg-sunlight' : ''}`}
    >
      <ScorerStickyHeader
        match={match}
        busy={busy}
        isOnline={isOnline}
        offlineCount={offlineQueue.length}
        isFinalized={isFinalized}
        isFullscreen={isFullscreen}
        sunlight={sunlight}
        onToggleSunlight={toggleSunlight}
        onToggleFullscreen={() => setIsFullscreen((f) => !f)}
        onSyncOffline={syncOfflineQueue}
        onUndo={handleUndo}
        onOpenToss={openTossFlow}
        onOpenLineups={() => setShowLineupModal(true)}
        onUpdateStatus={(s) => handleStatus(s)}
        onRequestConfirm={(action) => setConfirmAction(action)}
      />

      <div className="max-w-5xl mx-auto px-3 sm:px-4 pt-4 space-y-4">
        {id && match && (
          <ScorerProControlsBar
            matchId={id}
            sport={match.sport}
            onVoiceTrigger={(cmd) => void sendEvent(cmd.payload)}
            onHandoverComplete={() => void loadMatch()}
          />
        )}
        {offlineSyncMsg && (
          <div
            role="status"
            className="text-xs font-semibold text-amber-300 px-1"
          >
            {offlineSyncMsg}
          </div>
        )}

        {/* Rule Engine Violation Alert */}
        {ruleError && (
          <div
            role="alert"
            className="bg-rose-950/70 border border-rose-500/60 rounded-2xl px-4 py-3 flex items-start justify-between gap-3 text-xs shadow-lg"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-black text-rose-300 uppercase tracking-wider text-xs">
                  Rule Validation Blocked {ruleError.code ? `(${ruleError.code})` : ''}
                </div>
                <div className="text-rose-100 font-semibold mt-0.5 leading-relaxed">{ruleError.message}</div>
                {match && (
                  <MatchAssistantExplainCard
                    matchId={id}
                    sport={match.sport}
                    ruleCode={ruleError.code}
                    message={ruleError.message}
                  />
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRuleError(null)}
              className="text-rose-300 hover:text-white p-1 rounded-lg"
              aria-label="Dismiss rule error"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Verification / Review Status Banner */}
        {(match.status === 'RESULT_PENDING_APPROVAL' || match.isVerified || (match.status === 'LIVE' && match.verificationNotes)) && (
          <div
            className={`rounded-2xl px-4 py-3 border text-xs flex items-start justify-between gap-3 ${
              match.isVerified
                ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-200'
                : match.status === 'RESULT_PENDING_APPROVAL'
                  ? 'bg-amber-950/60 border-amber-500/50 text-amber-200'
                  : 'bg-rose-950/50 border-rose-500/40 text-rose-200'
            }`}
          >
            <div>
              <div className="font-black uppercase tracking-wider text-xs">
                {match.isVerified
                  ? 'Official Verified & Locked Result'
                  : match.status === 'RESULT_PENDING_APPROVAL'
                    ? 'Pending Admin / Organiser Verification'
                    : 'Returned by Verifier for Score Correction'}
              </div>
              <div className="mt-0.5 text-xs">
                {match.verificationNotes ||
                  (match.status === 'RESULT_PENDING_APPROVAL'
                    ? 'Match scoring is locked while awaiting official approval.'
                    : 'Career statistics are synced & verified.')}
              </div>
            </div>
          </div>
        )}

        <ConfirmationDialog
          isOpen={confirmAction !== null}
          title={
            confirmAction === 'COMPLETED'
              ? 'Finalize & Complete Match?'
              : confirmAction === 'RESULT_PENDING_APPROVAL'
                ? 'Submit Result for Official Approval?'
                : 'Mark Match Abandoned?'
          }
          message={
            confirmAction === 'COMPLETED'
              ? 'Completing this match finalizes the official result and updates player/team statistics.'
              : confirmAction === 'RESULT_PENDING_APPROVAL'
                ? 'Submitting locks live scoring until an Organiser or Admin approves or returns the result.'
                : 'Marking this match as abandoned will stop live scoring and display it as ABANDONED.'
          }
          confirmLabel={
            confirmAction === 'COMPLETED'
              ? 'Complete Match'
              : confirmAction === 'RESULT_PENDING_APPROVAL'
                ? 'Submit Result'
                : 'Abandon Match'
          }
          danger={confirmAction === 'ABANDONED'}
          onCancel={() => setConfirmAction(null)}
          onConfirm={() => {
            const action = confirmAction;
            setConfirmAction(null);
            if (action) handleStatus(action);
          }}
        />

        {/* Live Moment Celebration & Full-Screen Mobile Overlay (lazy-loaded) */}
        <MatchMomentBanner moment={activeMoment} onDismiss={() => setActiveMoment(null)} />
        <Suspense fallback={null}>
          <CelebrationStage
            event={celebrationEvent}
            variant="scorer"
            onComplete={() => {
              const next = celQueueRef.current.next();
              setCelebrationEvent(next);
            }}
          />
        </Suspense>
        <MatchOutcomeCelebrationBanner match={match} />

        {/* Broadcast Live Scoreboard Banner */}
        <div className={`bg-gradient-to-br ${sportTheme.gradient} border ${sportTheme.border} rounded-3xl p-4 sm:p-5 space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <span className={sportTheme.accent}>
              {sportTheme.emoji} {match.sport} • {match.format} • {match.venue}
            </span>
            <span className="text-slate-400">{match.title}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div
              key={`t1-${match.stateVersion}`}
              className="animate-score-pop bg-slate-950/90 border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                {match.team1Meta?.logoUrl && (
                  <img src={match.team1Meta.logoUrl} alt={match.team1Name} className="w-10 h-10 rounded-xl object-cover border border-slate-700 shrink-0" loading="lazy" decoding="async" />
                )}
                <div className="min-w-0">
                  <div className="text-xs text-slate-400 font-bold truncate">{match.team1Name}</div>
                  <div className="text-2xl font-black text-white mt-0.5 tabular-nums">{match.team1ScoreDisplay}</div>
                </div>
              </div>
              {match.state?.servingTeam === 'team1' && (
                <span className="px-2.5 py-1 rounded-full text-xs font-black border bg-emerald-500 text-slate-950 border-emerald-400">
                  ● SERVING
                </span>
              )}
            </div>
            <div
              key={`t2-${match.stateVersion}`}
              className="animate-score-pop bg-slate-950/90 border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                {match.team2Meta?.logoUrl && (
                  <img src={match.team2Meta.logoUrl} alt={match.team2Name} className="w-10 h-10 rounded-xl object-cover border border-slate-700 shrink-0" loading="lazy" decoding="async" />
                )}
                <div className="min-w-0">
                  <div className="text-xs text-slate-400 font-bold truncate">{match.team2Name}</div>
                  <div className="text-2xl font-black text-amber-400 mt-0.5 tabular-nums">{match.team2ScoreDisplay}</div>
                </div>
              </div>
              {match.state?.servingTeam === 'team2' && (
                <span className="px-2.5 py-1 rounded-full text-xs font-black border bg-amber-400 text-slate-950 border-amber-300">
                  ● SERVING
                </span>
              )}
            </div>
          </div>

          {/* Toss strip — every sport (cricket adds openers/chase below) */}
          {match.tossWinner ? (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 font-bold">
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                Toss: <strong className="text-white">{match.tossWinner}</strong> elected to{' '}
                <strong className="text-amber-300">{tossDecisionLabel(match.sport, match.tossDecision)}</strong>
                {match.sport === 'Cricket' && (
                  <>
                    {' '}• Batting Now: <strong className="text-emerald-300">{currentInnings?.battingTeam || match.team1Name}</strong>
                  </>
                )}
              </span>
              {!isFinalized && (match.sport !== 'Cricket' || activeEvents.filter((e: any) => e.eventType === 'BALL').length === 0) && (
                <button
                  type="button"
                  onClick={openTossFlow}
                  className="text-amber-300 underline font-black"
                >
                  {match.sport === 'Cricket' ? 'Set Openers / Decision' : 'Change Toss'}
                </button>
              )}
            </div>
          ) : (
            !isFinalized && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-400/40 text-xs text-amber-200 font-bold">
                <span className="inline-flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                  Pre-match toss not finalized yet — flip the coin and record the {match.sport} decision.
                </span>
                <button
                  type="button"
                  onClick={openTossFlow}
                  className="px-3 py-1 rounded-lg bg-amber-400 text-slate-950 font-black text-xs"
                >
                  Conduct Toss{match.sport === 'Cricket' ? ' & Select Openers' : ''}
                </button>
              </div>
            )
          )}

          {/* Cricket Chase & This Over Ribbon */}
          {match.sport === 'Cricket' && (
            <div className="space-y-2 pt-1">

              <div className="flex flex-wrap items-center justify-between gap-3">
                {chaseTarget !== null && runsNeeded !== null ? (
                  <div className="px-3 py-1.5 rounded-xl bg-blue-500/15 border border-blue-500/30 text-xs font-bold text-blue-200">
                    Target: <strong className="text-white">{chaseTarget}</strong> • Need{' '}
                    <strong className="text-emerald-300">{runsNeeded}</strong> in{' '}
                    <strong className="text-white">{ballsLeft}</strong> balls
                    {requiredRR ? ` • RRR ${requiredRR}` : ''}
                  </div>
                ) : (
                  <div className="text-xs text-slate-400">
                    {currentInnings ? `CRR: ${currentInnings.runRate || '0.00'} • Extras: ${getExtrasTotal(currentInnings.extras)}` : '1st Innings Ready'}
                  </div>
                )}

                {currentInnings && (() => {
                  const overs: any[] = Array.isArray(currentInnings.overSummaries) ? currentInnings.overSummaries : [];
                  const curBalls: string[] = Array.isArray(currentInnings.currentOverBalls) ? currentInnings.currentOverBalls : [];
                  const ballsPerOver = Number(match.ruleSnapshot?.ballsPerOver || 6);
                  const legalDoneInCur = Number(currentInnings.legalBalls || 0) % ballsPerOver;
                  const emptySlots = curBalls.length === 0 && legalDoneInCur === 0 ? 0 : Math.max(0, ballsPerOver - legalDoneInCur);
                  const renderPill = (tag: string, idx: number) => {
                    const cls =
                      tag === 'W'
                        ? 'bg-red-600 text-white border-red-400'
                        : tag === '6'
                        ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                        : tag === '4'
                        ? 'bg-blue-600 text-white border-blue-400'
                        : tag.includes('Wd') || tag.includes('Nb') || tag.includes('B') || tag.includes('Lb')
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        : 'bg-slate-800 text-slate-200 border-slate-700';
                    return (
                      <span key={idx} className={`min-w-[26px] h-7 px-1 rounded-full border flex items-center justify-center text-xs font-black tabular-nums ${cls}`}>
                        {tag === '0' ? '•' : tag}
                      </span>
                    );
                  };

                  if (overs.length === 0 && curBalls.length === 0) return null;
                  return (
                    <div className="flex flex-wrap items-center gap-2.5 bg-slate-950/60 border border-slate-800/90 rounded-2xl px-3.5 py-2">
                      {overs.slice(-2).map((ov) => (
                        <div key={ov.overNumber} className="flex items-center gap-1 pr-2.5 border-r border-slate-700">
                          <span className="text-xs font-black text-slate-400 uppercase mr-1">
                            Ov {ov.overNumber} <span className="text-emerald-300">({ov.runs}r)</span>
                          </span>
                          {(ov.balls || []).map((b: string, bi: number) => renderPill(b, bi))}
                        </div>
                      ))}

                      {(curBalls.length > 0 || !currentInnings.isCompleted) && (
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-black text-amber-300 uppercase mr-1">
                            This Over (Ov {overs.length + 1}):
                          </span>
                          {curBalls.map((b, bi) => renderPill(b, bi))}
                          {Array.from({ length: emptySlots }).map((_, ei) => (
                            <span
                              key={`empty-${ei}`}
                              className="w-7 h-7 rounded-full border border-dashed border-slate-700 text-slate-600 flex items-center justify-center text-xs"
                            >
                              •
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {match.resultSummary && <p className="text-xs text-blue-400 font-semibold">{match.resultSummary}</p>}
        </div>

        {/* Workspace Mode Tabs (Mobile scrollable strip) */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-slate-800 pb-2">
          {[
            { id: 'scoring', label: 'Live Scoring Desk', icon: Sliders },
            { id: 'scorecard', label: 'Live Scorecard', icon: BarChart3 },
            { id: 'analysis', label: 'Match Analysis', icon: TrendingUp },
            { id: 'timeline', label: `Best Moments & Log (${bestMoments.length}/${activeEvents.length})`, icon: History },
          ].map((t) => {
            const Icon = t.icon;
            const active = consoleTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setConsoleTab(t.id as any)}
                className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-colors shrink-0 ${
                  active ? 'bg-emerald-500 text-slate-950' : 'bg-slate-900 text-slate-300 border border-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: MODULAR SPORT-SPECIFIC LIVE SCORING CONSOLES */}
        {consoleTab === 'scoring' && (
          <Suspense fallback={<div className="h-64 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse" />}>
            {match.sport === 'Cricket' && (
              <CricketScorerConsole
                match={match}
                busy={busy}
                isFinalized={isFinalized}
                striker={striker}
                nonStriker={nonStriker}
                bowler={bowler}
                setStriker={setStriker}
                setNonStriker={setNonStriker}
                setBowler={setBowler}
                rosterPlayers={rosterPlayers}
                regPlayers={regPlayers}
                askWagonOnRun={askWagonOnRun}
                setAskWagonOnRun={setAskWagonOnRun}
                shotZone={shotZone}
                setShotZone={setShotZone}
                onTriggerRunWagon={(runs: number) => setPendingRunForWagon(runs)}
                onTriggerCatchWicket={(data: any) => setPendingCatchWicket(data)}
                onOpenSecondInnings={openSecondInningsFlow}
                onInspectPlayer={(player: any, teamName?: string) => setQuickProfileTarget({ player, teamName })}
                onSendEvent={sendEvent}
              />
            )}

            {match.sport === 'Football' && (
              <FootballScorerConsole
                match={match}
                busy={busy}
                isFinalized={isFinalized}
                rosterPlayers={rosterPlayers}
                onSendEvent={sendEvent}
              />
            )}

            {match.sport === 'Basketball' && (
              <BasketballScorerConsole
                match={match}
                busy={busy}
                isFinalized={isFinalized}
                rosterPlayers={rosterPlayers}
                onSendEvent={sendEvent}
              />
            )}

            {match.sport === 'Volleyball' && (
              <VolleyballScorerConsole
                match={match}
                busy={busy}
                isFinalized={isFinalized}
                rosterPlayers={rosterPlayers}
                onSendEvent={sendEvent}
              />
            )}

            {match.sport === 'Kabaddi' && (
              <KabaddiScorerConsole
                match={match}
                busy={busy}
                isFinalized={isFinalized}
                rosterPlayers={rosterPlayers}
                onSendEvent={sendEvent}
              />
            )}

            {match.sport === 'Badminton' && (
              <BadmintonScorerConsole
                match={match}
                busy={busy}
                isFinalized={isFinalized}
                rosterPlayers={rosterPlayers}
                onSendEvent={sendEvent}
              />
            )}

            {match.sport === 'Tennis' && (
              <TennisScorerConsole
                match={match}
                busy={busy}
                isFinalized={isFinalized}
                rosterPlayers={rosterPlayers}
                onSendEvent={sendEvent}
              />
            )}

            {match.sport === 'Table Tennis' && (
              <TableTennisScorerConsole
                match={match}
                busy={busy}
                isFinalized={isFinalized}
                rosterPlayers={rosterPlayers}
                onSendEvent={sendEvent}
              />
            )}

            {match.sport === 'Hockey' && (
              <HockeyScorerConsole
                match={match}
                busy={busy}
                isFinalized={isFinalized}
                rosterPlayers={rosterPlayers}
                onSendEvent={sendEvent}
              />
            )}

            {match.sport === 'Athletics' && (
              <AthleticsScorerConsole
                match={match}
                busy={busy}
                isFinalized={isFinalized}
                rosterPlayers={rosterPlayers}
                onSendEvent={sendEvent}
              />
            )}

            {match.sport === 'Swimming' && (
              <SwimmingScorerConsole
                match={match}
                busy={busy}
                isFinalized={isFinalized}
                rosterPlayers={rosterPlayers}
                onSendEvent={sendEvent}
              />
            )}

            {match.sport === 'Chess' && (
              <ChessScorerConsole
                match={match}
                busy={busy}
                isFinalized={isFinalized}
                onSendEvent={sendEvent}
              />
            )}

            {/* Recent Commentary Feed BELOW Scoring Controls (never beside) */}
            <div className="bg-brand-card border border-slate-800 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">
                  Live Commentary Feed
                </h3>
                <button
                  type="button"
                  onClick={() => setConsoleTab('timeline')}
                  className="text-xs font-bold text-emerald-400"
                >
                  All ({activeEvents.length}) →
                </button>
              </div>
              {activeEvents.length === 0 ? (
                <p className="text-xs text-slate-400">Score your first play to start commentary.</p>
              ) : (
                <div className="divide-y divide-slate-800/80">
                  {activeEvents.slice(0, 5).map((ev: any) => (
                    <div key={ev.id} className="py-2 first:pt-0 last:pb-0 flex items-baseline justify-between gap-2 text-xs">
                      <span className="text-slate-200 leading-snug">{ev.commentary}</span>
                      <span className="text-slate-500 tabular-nums shrink-0">#{ev.sequenceNo}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Suspense>
        )}

        {/* TAB 2: SPORT-SPECIFIC LIVE EMBEDDED SCORECARD */}
        {consoleTab === 'scorecard' && (
          <Suspense fallback={<div className="h-64 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse" />}>
          <div className="space-y-4">
            {match.sport === 'Cricket' && (
              <CricketScorecardView
                match={match}
                selectedInnings={selectedInnings}
                onSelectInnings={setSelectedInnings}
                onInspectPlayer={(player: any, teamName?: string) => setQuickProfileTarget({ player, teamName })}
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
          </Suspense>
        )}

        {/* TAB 3: MATCH ANALYSIS */}
        {consoleTab === 'analysis' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <MatchAnalyticsPanel match={match} />
          </div>
        )}

        {/* TAB 4: BEST MOMENTS & TIMELINE */}
        {consoleTab === 'timeline' && (
          <div className="space-y-4">
            <BestMomentsStrip moments={bestMoments} />
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <h3 className="font-black text-white text-sm mb-3">Live Commentary &amp; Audit Log</h3>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {activeEvents.map((ev: any) => (
                  <div key={ev.id} className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs flex items-center justify-between gap-2">
                    <span className="text-slate-200">{ev.commentary}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-slate-500 text-xs">#{ev.sequenceNo}</span>
                      {canCorrectEvents ? (
                        <button
                          type="button"
                          onClick={() => setCorrectTargetEvent(ev)}
                          className="min-h-[32px] px-2.5 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-bold inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" /> Correct
                        </button>
                      ) : (
                        <span className="text-xs text-emerald-400 font-bold">Locked (Verified)</span>
                      )}
                    </div>
                  </div>
                ))}
                {activeEvents.length === 0 && (
                  <p className="text-xs text-slate-400">No scoring events recorded yet.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Scorer access management — creator/admins only, placed below scoring workspace */}
      {(viewerIsCreator || user?.role === 'SUPER_ADMIN' || user?.role === 'SPORTS_ADMIN') && (
        <div className="max-w-5xl mx-auto px-3 sm:px-4 pt-4">
          <div className="rounded-2xl border border-slate-800 bg-brand-navy p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" aria-hidden="true" /> Scorer Access
              </h3>
              <button
                type="button"
                onClick={() => setShowScorerAccess((v) => !v)}
                aria-expanded={showScorerAccess}
                className="touch-target px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200"
              >
                {showScorerAccess ? 'Hide' : 'Manage Scorers'}
              </button>
            </div>
            {showScorerAccess && (
              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  <span className="px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-bold">
                    Creator (you)
                  </span>
                  {match.scorerUserId && match.scorerUserId !== match.createdByUserId && (
                    <span className="px-2 py-1 rounded-lg bg-blue-500/15 border border-blue-500/35 text-blue-300 font-bold">
                      Primary scorer assigned
                    </span>
                  )}
                  {(match.rulesConfig?.additionalScorerUserIds || []).map((uid: string) => (
                    <span key={uid} className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 font-bold">
                      Scorer …{uid.slice(-6)}
                      <button
                        type="button"
                        aria-label={`Revoke scorer access for user ${uid}`}
                        disabled={accessBusy}
                        onClick={async () => {
                          setAccessBusy(true);
                          try {
                            const res = await api.patch(`/matches/${match.id}/scorers`, {
                              additionalScorerUserIds: (match.rulesConfig?.additionalScorerUserIds || []).filter((id: string) => id !== uid),
                            });
                            if (res.data.success) setMatch(res.data.data);
                          } catch {} finally { setAccessBusy(false); }
                        }}
                        className="text-rose-300 font-black px-1"
                      >
                        Revoke
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="search"
                    value={accessQuery}
                    onChange={(e) => setAccessQuery(e.target.value)}
                    placeholder="Search a registered user by name or phone…"
                    aria-label="Search registered user to grant scorer access"
                    className="w-full sm:flex-1 min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                  />
                  <button
                    type="button"
                    disabled={accessBusy || accessQuery.trim().length < 2}
                    onClick={async () => {
                      setAccessBusy(true);
                      try {
                        const res = await api.get(`/matches/players/lookup?q=${encodeURIComponent(accessQuery.trim())}`);
                        if (res.data.success) setAccessResults(res.data.data || []);
                      } catch {} finally { setAccessBusy(false); }
                    }}
                    className="touch-target px-4 py-2 rounded-xl bg-blue-600 text-white font-black disabled:opacity-50"
                  >
                    Search
                  </button>
                </div>
                {accessResults.length > 0 && (
                  <div className="space-y-1.5">
                    {accessResults.slice(0, 6).map((p: any) => {
                      const targetId = p.userId || p.id;
                      if (!targetId || targetId === user?.id) return null;
                      const already = (match.rulesConfig?.additionalScorerUserIds || []).includes(targetId) || match.scorerUserId === targetId;
                      return (
                        <div key={targetId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800">
                          <span className="font-bold text-slate-200">{p.fullName || p.displayName || targetId}</span>
                          <span className="flex gap-1.5">
                            <button
                              type="button"
                              disabled={accessBusy || already}
                              onClick={async () => {
                                setAccessBusy(true);
                                try {
                                  const res = await api.patch(`/matches/${match.id}/scorers`, {
                                    additionalScorerUserIds: [...new Set([(match.rulesConfig?.additionalScorerUserIds || []), targetId].flat())],
                                  });
                                  if (res.data.success) setMatch(res.data.data);
                                } catch {} finally { setAccessBusy(false); }
                              }}
                              className="touch-target px-2.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-black disabled:opacity-50"
                            >
                              {already ? 'Granted' : 'Grant Score Access'}
                            </button>
                            <button
                              type="button"
                              disabled={accessBusy}
                              onClick={async () => {
                                setAccessBusy(true);
                                try {
                                  const res = await api.patch(`/matches/${match.id}/scorers`, { scorerUserId: targetId });
                                  if (res.data.success) setMatch(res.data.data);
                                } catch {} finally { setAccessBusy(false); }
                              }}
                              className="touch-target px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 font-bold"
                            >
                              Make Primary Scorer
                            </button>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <LineupManagerModal
        isOpen={showLineupModal}
        onClose={() => setShowLineupModal(false)}
        match={match}
        onConfirmed={(updated) => setMatch(updated)}
      />

      <EventCorrectionModal
        isOpen={correctTargetEvent !== null}
        onClose={() => setCorrectTargetEvent(null)}
        matchId={match.id}
        event={correctTargetEvent}
        teamNames={[match.team1Name, match.team2Name]}
        onCorrected={(updated) => setMatch(updated)}
      />

      {/* CricHeroes Animated Toss & Openers Modal */}
      {showTossModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="animate-modal-spring bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden text-xs">
            <div className="px-6 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Coins className="w-5 h-5 text-amber-400" /> Live Match Toss &amp; Openers Selection
              </h3>
              <button type="button" onClick={() => setShowTossModal(false)} className="text-slate-400 hover:text-white p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              <TossAnimationStudio
                matchId={match.id}
                sport={match.sport}
                team1Name={match.team1Name}
                team2Name={match.team2Name}
                tossWinner={tossWinnerInput || match.team1Name}
                tossDecision={tossDecisionInput || defaultTossDecision(match.sport)}
                initialLockedWinner={match.tossWinner}
                onChangeWinner={(w) => {
                  setTossWinnerInput(w);
                  const decLow = (tossDecisionInput || '').toLowerCase();
                  const b1st =
                    w === match.team1Name
                      ? !decLow.includes('bowl') && !decLow.includes('field')
                      : decLow.includes('bowl') || decLow.includes('field');
                  const bS = b1st ? rosterPlayers.t1Entries : rosterPlayers.t2Entries;
                  const bwS = b1st ? rosterPlayers.t2Entries : rosterPlayers.t1Entries;
                  setOpenerStriker(bS[0]?.playerName || '');
                  setOpenerNonStriker(bS[1]?.playerName || '');
                  setOpenerBowler((bwS.find((p: any) => !p.isWicketkeeper) || bwS[0])?.playerName || '');
                }}
                onChangeDecision={(d) => {
                  setTossDecisionInput(d);
                  const w = tossWinnerInput || match.team1Name;
                  const decLow = d.toLowerCase();
                  const b1st =
                    w === match.team1Name
                      ? !decLow.includes('bowl') && !decLow.includes('field')
                      : decLow.includes('bowl') || decLow.includes('field');
                  const bS = b1st ? rosterPlayers.t1Entries : rosterPlayers.t2Entries;
                  const bwS = b1st ? rosterPlayers.t2Entries : rosterPlayers.t1Entries;
                  setOpenerStriker(bS[0]?.playerName || '');
                  setOpenerNonStriker(bS[1]?.playerName || '');
                  setOpenerBowler((bwS.find((p: any) => !p.isWicketkeeper) || bwS[0])?.playerName || '');
                }}
              />

              {match.sport === 'Cricket' && (() => {
                const winName = tossWinnerInput || match.team1Name;
                const decLow = (tossDecisionInput || '').toLowerCase();
                const bat1st =
                  winName === match.team1Name
                    ? !decLow.includes('bowl') && !decLow.includes('field')
                    : decLow.includes('bowl') || decLow.includes('field');
                const batTeam = bat1st ? match.team1Name : match.team2Name;
                const bowlTeam = bat1st ? match.team2Name : match.team1Name;
                const batOpts = batTeam === match.team1Name ? rosterPlayers.t1Entries : rosterPlayers.t2Entries;
                const bowlOpts = bowlTeam === match.team1Name ? rosterPlayers.t1Entries : rosterPlayers.t2Entries;

                return (
                  <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                    <div className="font-black text-white">Select Opening Batters ({batTeam}) &amp; Opening Bowler ({bowlTeam})</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-xs text-emerald-400 font-bold mb-1">Opening Striker</label>
                        <select
                          value={openerStriker}
                          onChange={(e) => setOpenerStriker(e.target.value)}
                          className="w-full min-h-[44px] bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-white font-bold"
                        >
                          <option value="">-- Auto Pick Openers --</option>
                          {batOpts.map((p: any) => (
                            <option key={p.playerName} value={p.playerName} disabled={p.playerName === openerNonStriker}>
                              {p.jerseyNumber ? `#${p.jerseyNumber} ` : ''}{p.playerName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-cyan-400 font-bold mb-1">Opening Non-Striker</label>
                        <select
                          value={openerNonStriker}
                          onChange={(e) => setOpenerNonStriker(e.target.value)}
                          className="w-full min-h-[44px] bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-white font-bold"
                        >
                          <option value="">-- Auto Pick Non-Striker --</option>
                          {batOpts.map((p: any) => (
                            <option key={p.playerName} value={p.playerName} disabled={p.playerName === openerStriker}>
                              {p.jerseyNumber ? `#${p.jerseyNumber} ` : ''}{p.playerName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-amber-400 font-bold mb-1">Opening Bowler</label>
                        <select
                          value={openerBowler}
                          onChange={(e) => setOpenerBowler(e.target.value)}
                          className="w-full min-h-[44px] bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-white font-bold"
                        >
                          <option value="">-- Auto Pick Bowler --</option>
                          {bowlOpts.filter((p: any) => !p.isWicketkeeper).map((p: any) => (
                            <option key={p.playerName} value={p.playerName}>
                              {p.jerseyNumber ? `#${p.jerseyNumber} ` : ''}{p.playerName}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
            <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 flex justify-end gap-2">
              <button type="button" onClick={() => setShowTossModal(false)} className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold">
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setRuleError(null);
                  setBusy(true);
                  try {
                    const res = await api.post(`/matches/${match.id}/toss`, {
                      tossWinner: tossWinnerInput || match.team1Name,
                      tossDecision: tossDecisionInput || defaultTossDecision(match.sport),
                      ...(match.sport === 'Cricket'
                        ? {
                            striker: openerStriker || undefined,
                            nonStriker: openerNonStriker || undefined,
                            bowler: openerBowler || undefined,
                          }
                        : {}),
                    });
                    if (res.data.success) {
                      const updated = res.data.data;
                      setMatch(updated);
                      const cur = updated.state?.innings?.[updated.state.innings.length - 1];
                      if (cur) {
                        setStriker(cur.striker || striker);
                        setNonStriker(cur.nonStriker || nonStriker);
                        setBowler(cur.currentBowler || bowler);
                      }
                      setShowTossModal(false);
                    }
                  } catch (err: any) {
                    setRuleError({
                      code: err.response?.data?.error?.code,
                      message: err.response?.data?.error?.message || 'Failed to save toss.',
                    });
                  } finally {
                    setBusy(false);
                  }
                }}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black"
              >
                Save Toss &amp; Start Play
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2nd Innings Openers Picker Modal */}
      {showSecondInningsModal && match.sport === 'Cricket' && (() => {
        const inn2Bat = currentInnings?.bowlingTeam || match.team2Name;
        const inn2Bowl = currentInnings?.battingTeam || match.team1Name;
        const bSquad = inn2Bat === match.team1Name ? rosterPlayers.t1Entries : rosterPlayers.t2Entries;
        const bwSquad = inn2Bowl === match.team1Name ? rosterPlayers.t1Entries : rosterPlayers.t2Entries;

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden text-xs">
              <div className="px-5 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
                <h3 className="text-sm font-black text-white">Start 2nd Innings — Select Openers</h3>
                <button type="button" onClick={() => setShowSecondInningsModal(false)} className="text-slate-400 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3">
                <p className="text-slate-300">
                  <strong>{inn2Bat}</strong> chasing target against <strong>{inn2Bowl}</strong>
                </p>
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-xs text-emerald-400 font-bold mb-1">Striker ({inn2Bat})</label>
                    {bSquad.length > 0 ? (
                      <select value={secondStriker} onChange={(e) => setSecondStriker(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold">
                        {bSquad.map((p: any) => <option key={p.playerName} value={p.playerName}>{p.playerName}</option>)}
                      </select>
                    ) : (
                      <input type="text" value={secondStriker} onChange={(e) => setSecondStriker(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                    )}
                  </div>
                  <div>
                    <label className="block text-xs text-cyan-400 font-bold mb-1">Non-Striker ({inn2Bat})</label>
                    {bSquad.length > 0 ? (
                      <select value={secondNonStriker} onChange={(e) => setSecondNonStriker(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold">
                        {bSquad.map((p: any) => <option key={p.playerName} value={p.playerName}>{p.playerName}</option>)}
                      </select>
                    ) : (
                      <input type="text" value={secondNonStriker} onChange={(e) => setSecondNonStriker(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                    )}
                  </div>
                  <div>
                    <label className="block text-xs text-amber-400 font-bold mb-1">Opening Bowler ({inn2Bowl})</label>
                    {bwSquad.length > 0 ? (
                      <select value={secondBowler} onChange={(e) => setSecondBowler(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold">
                        {bwSquad.filter((p: any) => !p.isWicketkeeper).map((p: any) => <option key={p.playerName} value={p.playerName}>{p.playerName}</option>)}
                      </select>
                    ) : (
                      <input type="text" value={secondBowler} onChange={(e) => setSecondBowler(e.target.value)} className="w-full min-h-[44px] bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white" />
                    )}
                  </div>
                </div>
              </div>
              <div className="px-5 py-3.5 bg-slate-950 border-t border-slate-800 flex justify-end gap-2">
                <button type="button" onClick={() => setShowSecondInningsModal(false)} className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold">Cancel</button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    sendEvent({
                      eventType: 'START_INNINGS',
                      payload: {
                        inningsNumber: 2,
                        battingTeam: inn2Bat,
                        striker: secondStriker || 'Batter 1',
                        nonStriker: secondNonStriker || 'Batter 2',
                        bowler: secondBowler || 'Bowler 1',
                      },
                      commentary: `2nd Innings started! ${secondStriker} & ${secondNonStriker} walk out against ${secondBowler}.`,
                    });
                    setShowSecondInningsModal(false);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black"
                >
                  Begin 2nd Innings
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <CricketWagonSelectorModal
        isOpen={pendingRunForWagon !== null || pendingCatchWicket !== null}
        mode={pendingCatchWicket ? 'CATCH_WICKET' : 'RUNS'}
        runs={pendingRunForWagon || 0}
        wicketType={pendingCatchWicket?.wicketType}
        fielder={pendingCatchWicket?.fielder}
        striker={pendingCatchWicket?.dismissedBatter || striker}
        bowler={bowler}
        onClose={() => {
          setPendingRunForWagon(null);
          setPendingCatchWicket(null);
        }}
        onSelectZone={(chosenZone) => {
          if (pendingCatchWicket) {
            const w = pendingCatchWicket;
            setPendingCatchWicket(null);
            sendEvent({
              eventType: 'BALL',
              actorName: striker,
              secondaryActorName: bowler,
              value: 0,
              payload: {
                runsOffBat: 0,
                isWicket: true,
                wicketType: w.wicketType,
                fielder: w.fielder,
                dismissedBatter: w.dismissedBatter,
                nextBatter: w.nextBatter,
                striker,
                bowler,
                catchZone: chosenZone,
                shotZone: chosenZone,
              },
              commentary: `WICKET! ${w.dismissedBatter} is ${w.wicketType}${w.fielder ? ` by ${w.fielder}` : ''}${chosenZone ? ` at ${chosenZone}` : ''} b ${bowler}!`,
            });
            return;
          }
          const r = pendingRunForWagon || 1;
          setPendingRunForWagon(null);
          sendEvent({
            eventType: 'BALL',
            actorName: striker,
            secondaryActorName: bowler,
            value: r,
            payload: { runsOffBat: r, striker, bowler, shotZone: chosenZone },
            commentary: `${bowler} to ${striker}: ${
              r === 4 ? 'FOUR!' : r === 6 ? 'SIX!' : `${r} run(s).`
            }${chosenZone ? ` (${chosenZone})` : ''}`,
          });
        }}
      />

      <PlayerQuickProfileModal
        isOpen={quickProfileTarget !== null}
        onClose={() => setQuickProfileTarget(null)}
        player={quickProfileTarget?.player || null}
        sport={match.sport}
        teamName={quickProfileTarget?.teamName}
        matchStats={
          quickProfileTarget
            ? {
                batting: currentInnings?.battingCard?.find((b: any) => b.playerName === quickProfileTarget.player.playerName),
                bowling: currentInnings?.bowlingCard?.find((bw: any) => bw.playerName === quickProfileTarget.player.playerName),
              }
            : undefined
        }
      />
    </div>
  );
};
