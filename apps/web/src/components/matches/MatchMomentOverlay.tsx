import React from 'react';
import { Award, Flame, Sparkles, Trophy, X, Zap } from 'lucide-react';

export interface MatchMoment {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  tier: 'legendary' | 'major' | 'highlight';
  emoji: string;
  sequenceNo?: number;
}

export function getSportVisualTheme(sport: string) {
  switch (sport) {
    case 'Cricket':
      return {
        gradient: 'from-emerald-950/90 via-slate-900 to-slate-950',
        border: 'border-emerald-500/35',
        accent: 'text-emerald-400',
        pill: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
        emoji: '🏏',
      };
    case 'Football':
      return {
        gradient: 'from-green-950/90 via-slate-900 to-slate-950',
        border: 'border-green-500/35',
        accent: 'text-green-400',
        pill: 'bg-green-500/15 text-green-300 border-green-500/30',
        emoji: '⚽',
      };
    case 'Basketball':
      return {
        gradient: 'from-orange-950/85 via-slate-900 to-slate-950',
        border: 'border-orange-500/35',
        accent: 'text-orange-400',
        pill: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
        emoji: '🏀',
      };
    case 'Kabaddi':
      return {
        gradient: 'from-amber-950/85 via-slate-900 to-slate-950',
        border: 'border-amber-500/35',
        accent: 'text-amber-400',
        pill: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
        emoji: '🤼',
      };
    case 'Volleyball':
      return {
        gradient: 'from-cyan-950/85 via-slate-900 to-slate-950',
        border: 'border-cyan-500/35',
        accent: 'text-cyan-400',
        pill: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
        emoji: '🏐',
      };
    default:
      return {
        gradient: 'from-indigo-950/85 via-slate-900 to-slate-950',
        border: 'border-indigo-500/35',
        accent: 'text-indigo-400',
        pill: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
        emoji: sport === 'Tennis' ? '🎾' : '🏸',
      };
  }
}

export function detectLatestMoment(
  sport: string,
  activeEvents: any[],
  state: any
): MatchMoment | null {
  if (!activeEvents || activeEvents.length === 0) return null;
  const latest = activeEvents[0]; // events are ordered newest-first from API
  const p = latest.payload || {};

  if (sport === 'Cricket' && latest.eventType === 'BALL') {
    const recentBalls = activeEvents.filter((e) => e.eventType === 'BALL').slice(0, 3);
    const all3Sixes =
      recentBalls.length === 3 &&
      recentBalls.every((b) => Number(b.payload?.runsOffBat ?? b.value) === 6 && !b.payload?.isWide && !b.payload?.isNoBall);
    const all3Wickets =
      recentBalls.length === 3 && recentBalls.every((b) => Boolean(b.payload?.isWicket));

    if (all3Wickets) {
      return {
        id: `hattrick-w-${latest.id}`,
        title: 'HAT-TRICK OF WICKETS!',
        subtitle: `${latest.secondaryActorName || 'Bowler'} claims 3 wickets in 3 balls!`,
        badge: 'LEGENDARY HAT-TRICK',
        tier: 'legendary',
        emoji: '🔥',
        sequenceNo: latest.sequenceNo,
      };
    }
    if (all3Sixes) {
      return {
        id: `hattrick-6-${latest.id}`,
        title: 'HAT-TRICK OF SIXES!',
        subtitle: `${latest.actorName || 'Batter'} launches 3 maximums in a row!`,
        badge: '6 • 6 • 6 BLITZ',
        tier: 'legendary',
        emoji: '💥',
        sequenceNo: latest.sequenceNo,
      };
    }

    // Check batter milestone (50 / 100) or bowler haul (3W / 5W)
    const inningsList: any[] = Array.isArray(state?.innings) ? state.innings : [];
    const curInn = inningsList[inningsList.length - 1];
    if (curInn && !p.isWicket) {
      const bat = curInn.battingCard?.find((b: any) => b.playerName === (latest.actorName || p.striker));
      const runsBefore = (bat?.runs || 0) - Number(p.runsOffBat ?? latest.value ?? 0);
      if (bat && bat.runs >= 100 && runsBefore < 100) {
        return {
          id: `century-${latest.id}`,
          title: `CENTURY! ${bat.playerName} (${bat.runs}*)`,
          subtitle: `Reached 100 in ${bat.balls} balls • SR ${bat.strikeRate}`,
          badge: '100 MILESTONE',
          tier: 'legendary',
          emoji: '💯',
          sequenceNo: latest.sequenceNo,
        };
      }
      if (bat && bat.runs >= 50 && runsBefore < 50) {
        return {
          id: `fifty-${latest.id}`,
          title: `HALF-CENTURY! ${bat.playerName} (${bat.runs}*)`,
          subtitle: `Reached 50 in ${bat.balls} balls • SR ${bat.strikeRate}`,
          badge: '50 MILESTONE',
          tier: 'major',
          emoji: '🏏',
          sequenceNo: latest.sequenceNo,
        };
      }
    }

    if (p.isWicket) {
      return {
        id: `wicket-${latest.id}`,
        title: `WICKET! ${p.dismissedBatter || latest.actorName}`,
        subtitle: `${p.wicketType || 'Out'} b ${latest.secondaryActorName || p.bowler || 'Bowler'}`,
        badge: 'OUT!',
        tier: 'major',
        emoji: '🎯',
        sequenceNo: latest.sequenceNo,
      };
    }
    if (Number(p.runsOffBat ?? latest.value) === 6) {
      return {
        id: `six-${latest.id}`,
        title: `MAXIMUM SIX! ${latest.actorName || p.striker}`,
        subtitle: p.shotZone ? `Launched over ${p.shotZone}!` : 'Massive hit into the stands!',
        badge: '+6 RUNS',
        tier: 'major',
        emoji: '🚀',
        sequenceNo: latest.sequenceNo,
      };
    }
    if (Number(p.runsOffBat ?? latest.value) === 4) {
      return {
        id: `four-${latest.id}`,
        title: `CRACKING FOUR! ${latest.actorName || p.striker}`,
        subtitle: p.shotZone ? `Pierced ${p.shotZone} for 4!` : 'Races away to the boundary!',
        badge: '+4 BOUNDARY',
        tier: 'highlight',
        emoji: '⚡',
        sequenceNo: latest.sequenceNo,
      };
    }
  }

  if (sport === 'Football') {
    if (latest.eventType === 'GOAL') {
      const actor = latest.actorName || latest.teamName;
      const goalsByActor = activeEvents.filter((e) => e.eventType === 'GOAL' && e.actorName === actor).length;
      if (goalsByActor >= 3) {
        return {
          id: `fb-ht-${latest.id}`,
          title: `HAT-TRICK! ${actor}`,
          subtitle: `3rd goal of the match for ${latest.teamName}!`,
          badge: 'HAT-TRICK HERO',
          tier: 'legendary',
          emoji: '👑',
          sequenceNo: latest.sequenceNo,
        };
      }
      return {
        id: `fb-goal-${latest.id}`,
        title: `GOAL! ${latest.teamName}`,
        subtitle: `${actor} finds the back of the net${goalsByActor === 2 ? ' (BRACE!)' : '!'}`,
        badge: goalsByActor === 2 ? 'BRACE (2)' : 'GOAL +1',
        tier: 'major',
        emoji: '⚽',
        sequenceNo: latest.sequenceNo,
      };
    }
    if (latest.eventType === 'RED_CARD') {
      return {
        id: `fb-red-${latest.id}`,
        title: `RED CARD! ${latest.actorName || latest.teamName}`,
        subtitle: latest.commentary,
        badge: 'SENT OFF',
        tier: 'major',
        emoji: '🟥',
        sequenceNo: latest.sequenceNo,
      };
    }
  }

  if (sport === 'Basketball') {
    if (latest.eventType === 'THREE_POINTER') {
      return {
        id: `bb-3pt-${latest.id}`,
        title: `FROM DOWNTOWN! +3 PT`,
        subtitle: `${latest.actorName || latest.teamName} drains a 3-pointer!`,
        badge: '3-POINTER',
        tier: 'major',
        emoji: '🔥',
        sequenceNo: latest.sequenceNo,
      };
    }
  }

  if (sport === 'Kabaddi') {
    if (latest.eventType === 'SUPER_RAID') {
      return {
        id: `kb-sr-${latest.id}`,
        title: `SUPER RAID (+3)!`,
        subtitle: `${latest.actorName || latest.teamName} stuns the defense!`,
        badge: 'SUPER RAID',
        tier: 'legendary',
        emoji: '💥',
        sequenceNo: latest.sequenceNo,
      };
    }
    if (latest.eventType === 'SUPER_TACKLE') {
      return {
        id: `kb-st-${latest.id}`,
        title: `SUPER TACKLE (+2)!`,
        subtitle: `${latest.actorName || latest.teamName} locks the raider down!`,
        badge: 'SUPER TACKLE',
        tier: 'major',
        emoji: '🛡️',
        sequenceNo: latest.sequenceNo,
      };
    }
    if (latest.eventType === 'ALL_OUT') {
      return {
        id: `kb-ao-${latest.id}`,
        title: `ALL OUT (+2)!`,
        subtitle: `${latest.teamName} wipes out the opposition!`,
        badge: 'ALL OUT',
        tier: 'legendary',
        emoji: '🏆',
        sequenceNo: latest.sequenceNo,
      };
    }
  }

  if (['Badminton', 'Volleyball', 'Tennis'].includes(sport) && latest.payload?.isAce) {
    return {
      id: `ace-${latest.id}`,
      title: `ACE / SMASH WINNER!`,
      subtitle: `${latest.actorName || latest.teamName} delivers an unreturnable shot!`,
      badge: 'WINNER',
      tier: 'major',
      emoji: '⚡',
      sequenceNo: latest.sequenceNo,
    };
  }

  return null;
}

export function extractBestMoments(sport: string, activeEvents: any[]): MatchMoment[] {
  const moments: MatchMoment[] = [];
  const chronological = [...activeEvents].reverse();

  for (let i = 0; i < chronological.length; i++) {
    const ev = chronological[i];
    const p = ev.payload || {};

    if (sport === 'Cricket' && ev.eventType === 'BALL') {
      // Check consecutive 3 sixes or 3 wickets ending at i
      if (i >= 2) {
        const prev2 = chronological.slice(i - 2, i + 1);
        if (prev2.every((b) => b.eventType === 'BALL' && Number(b.payload?.runsOffBat ?? b.value) === 6)) {
          moments.push({
            id: `bm-h6-${ev.id}`,
            title: `Hat-Trick of Sixes — ${ev.actorName || 'Batter'}`,
            subtitle: `3 consecutive maximums (#${ev.sequenceNo})`,
            badge: 'HAT-TRICK 6s',
            tier: 'legendary',
            emoji: '💥',
            sequenceNo: ev.sequenceNo,
          });
        }
        if (prev2.every((b) => b.eventType === 'BALL' && b.payload?.isWicket)) {
          moments.push({
            id: `bm-hw-${ev.id}`,
            title: `Hat-Trick of Wickets — ${ev.secondaryActorName || 'Bowler'}`,
            subtitle: `3 wickets in 3 deliveries (#${ev.sequenceNo})`,
            badge: 'HAT-TRICK W',
            tier: 'legendary',
            emoji: '🔥',
            sequenceNo: ev.sequenceNo,
          });
        }
      }

      if (p.isWicket) {
        moments.push({
          id: `bm-w-${ev.id}`,
          title: `Wicket: ${p.dismissedBatter || ev.actorName}`,
          subtitle: `${p.wicketType || 'Out'} b ${ev.secondaryActorName || 'Bowler'}`,
          badge: 'WICKET',
          tier: 'major',
          emoji: '🎯',
          sequenceNo: ev.sequenceNo,
        });
      } else if (Number(p.runsOffBat ?? ev.value) === 6) {
        moments.push({
          id: `bm-6-${ev.id}`,
          title: `Six by ${ev.actorName || 'Batter'}`,
          subtitle: p.shotZone ? `Over ${p.shotZone} off ${ev.secondaryActorName || 'Bowler'}` : ev.commentary,
          badge: 'SIX',
          tier: 'major',
          emoji: '🚀',
          sequenceNo: ev.sequenceNo,
        });
      }
    } else if (
      ev.eventType === 'GOAL' ||
      ev.eventType === 'RED_CARD' ||
      ev.eventType === 'THREE_POINTER' ||
      ev.eventType === 'SUPER_RAID' ||
      ev.eventType === 'SUPER_TACKLE' ||
      ev.eventType === 'ALL_OUT' ||
      p.isAce
    ) {
      moments.push({
        id: `bm-other-${ev.id}`,
        title: ev.actorName ? `${ev.actorName} (${ev.eventType.replace(/_/g, ' ')})` : ev.eventType.replace(/_/g, ' '),
        subtitle: ev.commentary,
        badge: ev.eventType.replace(/_/g, ' '),
        tier: ['SUPER_RAID', 'ALL_OUT', 'GOAL'].includes(ev.eventType) ? 'legendary' : 'major',
        emoji: ev.eventType === 'GOAL' ? '⚽' : ev.eventType === 'THREE_POINTER' ? '🔥' : '⚡',
        sequenceNo: ev.sequenceNo,
      });
    }
  }

  return moments.reverse().slice(0, 10);
}

export const MatchMomentBanner: React.FC<{
  moment: MatchMoment | null;
  onDismiss: () => void;
}> = ({ moment, onDismiss }) => {
  if (!moment) return null;

  const palette =
    moment.tier === 'legendary'
      ? 'from-amber-500/25 via-rose-500/20 to-emerald-500/25 border-amber-400 text-amber-100'
      : moment.tier === 'major'
      ? 'from-emerald-500/25 via-cyan-500/15 to-slate-900 border-emerald-400 text-emerald-100'
      : 'from-blue-500/25 via-slate-900 to-slate-900 border-blue-400 text-blue-100';

  return (
    <div
      className={`rounded-2xl border-2 bg-gradient-to-r ${palette} px-4 py-3 flex items-center justify-between gap-3 shadow-lg animate-pulse`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="text-2xl shrink-0">{moment.emoji}</span>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2 py-0.5 rounded-full bg-black/40 border border-white/20 text-xs font-black uppercase tracking-wider">
              {moment.badge}
            </span>
            <span className="font-black text-sm text-white truncate">{moment.title}</span>
          </div>
          <p className="text-xs opacity-90 truncate">{moment.subtitle}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="p-1.5 rounded-lg bg-black/30 hover:bg-black/50 text-white/80 shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

export const BestMomentsStrip: React.FC<{ moments: MatchMoment[] }> = ({ moments }) => {
  if (!moments || moments.length === 0) return null;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
      <div className="flex items-center justify-between">
        <h3 className="font-black text-white text-xs uppercase tracking-wider flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-amber-400" /> Game Best Moments &amp; Milestones ({moments.length})
        </h3>
        <span className="text-xs text-slate-400 flex items-center gap-1">
          <Trophy className="w-3 h-3 text-emerald-400" /> Auto-Detected Highlights
        </span>
      </div>
      <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
        {moments.map((m) => (
          <div
            key={m.id}
            className={`min-w-[210px] max-w-[240px] shrink-0 rounded-xl border p-3 space-y-1 ${
              m.tier === 'legendary'
                ? 'bg-gradient-to-br from-amber-950/60 to-slate-950 border-amber-500/40'
                : 'bg-slate-950 border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-base">{m.emoji}</span>
              <span
                className={`text-xs font-black px-2 py-0.5 rounded-full uppercase ${
                  m.tier === 'legendary'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                }`}
              >
                {m.badge}
              </span>
            </div>
            <div className="font-bold text-xs text-white truncate">{m.title}</div>
            <div className="text-xs text-slate-400 line-clamp-2">{m.subtitle}</div>
          </div>
        ))}
      </div>
    </div>
  );
};
