import React, { useMemo, useState } from 'react';
import { Award, Flame, HeartHandshake, Sparkles, Trophy, X, Zap } from 'lucide-react';
import { buildFinaleDataFromMatch } from '../../lib/finaleData.js';
import { AfterMatchFinaleModal } from '../animation/AfterMatchFinaleModal.js';

export interface CelebrationTrigger {
  id: string;
  kind:
    | 'SIX'
    | 'FOUR'
    | 'WICKET'
    | 'HATTRICK_SIX'
    | 'HATTRICK_WICKET'
    | 'MILESTONE'
    | 'GOAL'
    | 'SUPER_RAID'
    | 'ACE';
  headline: string;
  subline: string;
  badge: string;
  actorName?: string;
}

export function detectCelebrationFromEvent(sport: string, latest: any, activeEvents: any[], state: any): CelebrationTrigger | null {
  if (!latest) return null;
  const p = latest.payload || {};

  if (sport === 'Cricket' && latest.eventType === 'BALL') {
    const balls = activeEvents.filter((e) => e.eventType === 'BALL');
    const last3 = balls.slice(0, 3);
    const isHattrickWicket = last3.length === 3 && last3.every((b) => Boolean(b.payload?.isWicket));
    const isHattrickSix =
      last3.length === 3 &&
      last3.every((b) => Number(b.payload?.runsOffBat ?? b.value) === 6 && !b.payload?.isWide && !b.payload?.isNoBall);

    if (isHattrickWicket) {
      return {
        id: `htw-${latest.id}`,
        kind: 'HATTRICK_WICKET',
        headline: 'HAT-TRICK OF WICKETS!',
        subline: `${latest.secondaryActorName || 'Bowler'} claims 3 wickets in 3 consecutive deliveries!`,
        badge: 'W • W • W LEGENDARY',
        actorName: latest.secondaryActorName,
      };
    }

    if (isHattrickSix) {
      return {
        id: `hts-${latest.id}`,
        kind: 'HATTRICK_SIX',
        headline: 'HAT-TRICK OF SIXES!',
        subline: `${latest.actorName || 'Batter'} launches 3 consecutive sixes over the ropes!`,
        badge: '6 • 6 • 6 SUPER BLITZ',
        actorName: latest.actorName,
      };
    }

    if (p.isWicket) {
      return {
        id: `w-${latest.id}`,
        kind: 'WICKET',
        headline: `WICKET! ${p.wicketType || 'OUT'}!`,
        subline: `${p.dismissedBatter || latest.actorName} departs — b ${latest.secondaryActorName || 'Bowler'}`,
        badge: 'TIMBER / OUT!',
        actorName: latest.secondaryActorName,
      };
    }

    // Batter 50 / 100 milestone check
    const curInn = Array.isArray(state?.innings) ? state.innings[state.innings.length - 1] : null;
    const batEntry = curInn?.battingCard?.find((b: any) => b.playerName === latest.actorName);
    const runsOffBat = Number(p.runsOffBat ?? latest.value ?? 0);
    if (batEntry && runsOffBat > 0) {
      const prevRuns = Number(batEntry.runs) - runsOffBat;
      if (prevRuns < 100 && Number(batEntry.runs) >= 100) {
        return {
          id: `100-${latest.id}`,
          kind: 'MILESTONE',
          headline: `CENTURY (${batEntry.runs}*)!`,
          subline: `${latest.actorName} raises the bat for a monumental ton!`,
          badge: '100 CLUB',
          actorName: latest.actorName,
        };
      }
      if (prevRuns < 50 && Number(batEntry.runs) >= 50) {
        return {
          id: `50-${latest.id}`,
          kind: 'MILESTONE',
          headline: `HALF-CENTURY (${batEntry.runs}*)!`,
          subline: `${latest.actorName} brings up a scintillating 50!`,
          badge: 'FIFTY UP',
          actorName: latest.actorName,
        };
      }
    }

    if (runsOffBat === 6 && !p.isBye && !p.isLegBye) {
      return {
        id: `6-${latest.id}`,
        kind: 'SIX',
        headline: 'MAXIMUM SIX! +6',
        subline: `${latest.actorName || 'Striker'} crushes it deep into the stands!`,
        badge: 'BIG SIXER',
        actorName: latest.actorName,
      };
    }

    if (runsOffBat === 4 && !p.isBye && !p.isLegBye) {
      return {
        id: `4-${latest.id}`,
        kind: 'FOUR',
        headline: 'CRACKING FOUR! +4',
        subline: `${latest.actorName || 'Striker'} pierces the field to the boundary rope!`,
        badge: 'BOUNDARY 4',
        actorName: latest.actorName,
      };
    }
  }

  if (latest.eventType === 'GOAL') {
    return {
      id: `g-${latest.id}`,
      kind: 'GOAL',
      headline: 'GOAL! BACK OF THE NET!',
      subline: `${latest.actorName || latest.teamName} sparks stadium celebrations!`,
      badge: '⚽ GOAL',
      actorName: latest.actorName,
    };
  }
  if (latest.eventType === 'SUPER_RAID' || latest.eventType === 'ALL_OUT') {
    return {
      id: `k-${latest.id}`,
      kind: 'SUPER_RAID',
      headline: latest.eventType === 'ALL_OUT' ? 'ALL OUT! +2 BONUS!' : 'SUPER RAID! +3!',
      subline: `${latest.actorName || latest.teamName} dominates the mat!`,
      badge: latest.eventType === 'ALL_OUT' ? '🔥 ALL OUT' : '⚡ SUPER RAID',
      actorName: latest.actorName,
    };
  }
  if (latest.eventType === 'ACE' || latest.eventType === 'THREE_POINTER') {
    return {
      id: `a-${latest.id}`,
      kind: 'ACE',
      headline: latest.eventType === 'THREE_POINTER' ? '3-POINTER SPLASH!' : 'UNRETURNABLE ACE!',
      subline: `${latest.actorName || latest.teamName} delivers pure precision!`,
      badge: latest.eventType === 'THREE_POINTER' ? '🏀 +3 PT' : '⚡ ACE',
      actorName: latest.actorName,
    };
  }

  return null;
}

const CONFETTI_PIECES = [
  { left: '8%', color: '#fbbf24', delay: '0s' },
  { left: '18%', color: '#10b981', delay: '0.25s' },
  { left: '29%', color: '#38bdf8', delay: '0.5s' },
  { left: '44%', color: '#f43f5e', delay: '0.15s' },
  { left: '58%', color: '#fbbf24', delay: '0.4s' },
  { left: '72%', color: '#10b981', delay: '0.65s' },
  { left: '84%', color: '#a855f7', delay: '0.3s' },
  { left: '92%', color: '#38bdf8', delay: '0.1s' },
];

export const EventCelebrationStage: React.FC<{
  trigger: CelebrationTrigger | null;
  onDismiss: () => void;
}> = ({ trigger, onDismiss }) => {
  if (!trigger) return null;

  const palette: Record<CelebrationTrigger['kind'], { bg: string; ring: string; chip: string; icon: string }> = {
    SIX: {
      bg: 'from-emerald-950 via-teal-900/95 to-slate-950 border-emerald-400/70',
      ring: 'border-emerald-400',
      chip: 'bg-emerald-400 text-slate-950',
      icon: '🚀',
    },
    FOUR: {
      bg: 'from-blue-950 via-indigo-900/95 to-slate-950 border-blue-400/70',
      ring: 'border-blue-400',
      chip: 'bg-blue-400 text-slate-950',
      icon: '⚡',
    },
    WICKET: {
      bg: 'from-rose-950 via-red-900/95 to-slate-950 border-red-400/70',
      ring: 'border-red-400',
      chip: 'bg-red-500 text-white',
      icon: '🪵',
    },
    HATTRICK_SIX: {
      bg: 'from-amber-950 via-emerald-900/95 to-slate-950 border-amber-300',
      ring: 'border-amber-300',
      chip: 'bg-gradient-to-r from-amber-300 to-emerald-400 text-slate-950',
      icon: '🔥',
    },
    HATTRICK_WICKET: {
      bg: 'from-red-950 via-amber-900/95 to-slate-950 border-amber-400',
      ring: 'border-amber-400',
      chip: 'bg-gradient-to-r from-red-500 to-amber-400 text-white',
      icon: '👑',
    },
    MILESTONE: {
      bg: 'from-amber-950 via-yellow-900/90 to-slate-950 border-amber-400/80',
      ring: 'border-amber-400',
      chip: 'bg-amber-400 text-slate-950',
      icon: '🏏',
    },
    GOAL: {
      bg: 'from-emerald-950 via-green-900/95 to-slate-950 border-emerald-400/70',
      ring: 'border-emerald-400',
      chip: 'bg-emerald-400 text-slate-950',
      icon: '⚽',
    },
    SUPER_RAID: {
      bg: 'from-amber-950 via-orange-900/90 to-slate-950 border-amber-400/70',
      ring: 'border-amber-400',
      chip: 'bg-amber-400 text-slate-950',
      icon: '🤼',
    },
    ACE: {
      bg: 'from-cyan-950 via-blue-900/90 to-slate-950 border-cyan-400/70',
      ring: 'border-cyan-400',
      chip: 'bg-cyan-400 text-slate-950',
      icon: '💥',
    },
  };

  const st = palette[trigger.kind];

  return (
    <div
      className={`animate-modal-spring relative overflow-hidden rounded-3xl border bg-gradient-to-r ${st.bg} px-5 py-4 shadow-2xl`}
    >
      {/* Animated Confetti Particles */}
      {(trigger.kind === 'SIX' ||
        trigger.kind === 'HATTRICK_SIX' ||
        trigger.kind === 'HATTRICK_WICKET' ||
        trigger.kind === 'MILESTONE' ||
        trigger.kind === 'GOAL') && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {CONFETTI_PIECES.map((c, idx) => (
            <span
              key={idx}
              style={{ left: c.left, backgroundColor: c.color, animationDelay: c.delay }}
              className="animate-confetti-drop absolute top-0 w-2 h-2.5 rounded-sm opacity-80"
            />
          ))}
        </div>
      )}

      {/* Shimmer Sweep */}
      <div className="animate-shimmer-sweep pointer-events-none absolute inset-y-0 w-28 bg-white/10" />

      <div className="relative z-10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="relative flex items-center justify-center w-12 h-12 shrink-0">
            <span className={`animate-shockwave-ring absolute inset-0 rounded-full border-2 ${st.ring}`} />
            <span
              className={`relative z-10 text-2xl ${
                trigger.kind === 'WICKET' || trigger.kind === 'HATTRICK_WICKET' ? 'animate-wicket-tilt' : ''
              }`}
            >
              {st.icon}
            </span>
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-2 py-0.5 rounded-full text-xs font-black uppercase tracking-wider ${st.chip}`}>
                {trigger.badge}
              </span>
              <span className="text-base sm:text-xl font-black text-white tracking-tight truncate">
                {trigger.headline}
              </span>
            </div>
            <p className="text-xs text-slate-200 font-semibold mt-0.5 truncate">{trigger.subline}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="p-1.5 rounded-xl bg-slate-950/60 text-slate-300 hover:text-white shrink-0"
          aria-label="Close celebration"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export const MatchOutcomeCelebrationBanner: React.FC<{
  match: any;
}> = ({ match }) => {
  const [finaleOpen, setFinaleOpen] = useState(false);

  const finaleData = useMemo(() => {
    if (!match || (match.status !== 'COMPLETED' && match.status !== 'VERIFIED')) return null;
    return buildFinaleDataFromMatch(match);
  }, [match]);

  const mvp = useMemo(() => {
    return finaleData?.mvpName || null;
  }, [finaleData]);

  if (!match || (match.status !== 'COMPLETED' && match.status !== 'VERIFIED') || !finaleData) {
    return null;
  }

  const winnerName = match.winnerName;
  const loserName = winnerName
    ? winnerName === match.team1Name
      ? match.team2Name
      : match.team1Name
    : null;

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Winner Trophy Celebration Card */}
        <div className="lg:col-span-7 relative overflow-hidden rounded-3xl border border-amber-400/50 bg-gradient-to-br from-amber-950/85 via-emerald-950/70 to-slate-950 p-5 shadow-2xl">
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {CONFETTI_PIECES.map((c, idx) => (
              <span
                key={idx}
                style={{ left: c.left, backgroundColor: c.color, animationDelay: c.delay }}
                className="animate-confetti-drop absolute top-0 w-2 h-2.5 rounded-sm"
              />
            ))}
          </div>
          <div className="relative z-10 flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-300 to-yellow-500 text-slate-950 flex items-center justify-center shadow-lg shrink-0 animate-bounce">
              <Trophy className="w-7 h-7" />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-xs font-black uppercase">
                <Sparkles className="w-3 h-3" /> {winnerName ? 'VICTORY CELEBRATION' : 'HARD-FOUGHT DRAW / TIE'}
              </div>
              <h3 className="text-lg sm:text-xl font-black text-white break-words">
                {winnerName ? `🏆 Congratulations ${winnerName}!` : `${match.team1Name} & ${match.team2Name} Share Honors!`}
              </h3>
              <p className="text-xs text-emerald-200 font-bold">
                {match.resultSummary || 'Official Match Completed'}
              </p>
              {mvp && (
                <div className="pt-1 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-950/80 border border-amber-400/40 text-amber-300 text-xs font-black">
                    <Award className="w-3.5 h-3.5" /> Match MVP Impact: {mvp}
                  </span>
                </div>
              )}

              {/* Prototype Golden After Match + MVP + Download Scorecard Trigger */}
              <button
                type="button"
                className="sg-proto-finale-btn"
                onClick={() => setFinaleOpen(true)}
              >
                <span className="sg-proto-trophy-medal" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="currentColor">
                    <path d="M5 3h14v2h3v3a5 5 0 0 1-5 5h-.42A6 6 0 0 1 13 16.92V19h4v2H7v-2h4v-2.08A6 6 0 0 1 7.42 13H7a5 5 0 0 1-5-5V5h3V3Zm0 4H4v1a3 3 0 0 0 3 3V7Zm14 0v4a3 3 0 0 0 3-3V7h-3Z" />
                  </svg>
                </span>
                <span className="sg-proto-finale-copy">
                  <span className="sg-proto-finale-title">After Match + MVP</span>
                  <span className="sg-proto-finale-sub">
                    <span lang="ta">வெற்றி!</span> • MVP points • Download PNG
                  </span>
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Losing Team Grit & Motivation Card */}
        <div className="lg:col-span-5 rounded-3xl border border-cyan-500/35 bg-gradient-to-br from-slate-900 via-blue-950/40 to-slate-950 p-5 flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 flex items-center justify-center shrink-0">
            <HeartHandshake className="w-5 h-5" />
          </div>
          <div className="space-y-1 text-xs">
            <div className="text-xs font-black uppercase text-cyan-300 flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-amber-400" /> Sportsmanship &amp; Comeback Motivation
            </div>
            <h4 className="font-black text-white text-sm">
              {loserName ? `Heads Up, ${loserName}!` : 'Resilience & Sportsmanship'}
            </h4>
            <p className="text-slate-300 leading-relaxed">
              Every contest sharpens championship temperament. Review your Match Analysis, build on key partnerships, and come back stronger next fixture!
            </p>
            <div className="pt-1 flex items-center gap-1.5 text-xs font-bold text-emerald-300">
              <Zap className="w-3.5 h-3.5" /> Official stats synced to Sports Ghuru Athlete Profiles
            </div>
          </div>
        </div>
      </div>

      <AfterMatchFinaleModal
        open={finaleOpen}
        data={finaleData}
        onClose={() => setFinaleOpen(false)}
      />
    </>
  );
};
