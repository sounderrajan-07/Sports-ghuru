import { prisma } from '../../utils/prisma.js';
import { recordAuditLog } from '../../utils/audit.js';
import {
  computeMvpScore,
  extractCricketMvpRaceFromMatch,
  getTournamentSportConfig,
  MVP_FORMULA_VERSION,
} from '@sports-ghuru/shared';
import { canUserScoreTournamentMatch, isMainAdmin } from './tournament-engine.js';

function fail(message: string, statusCode: number, code: string): never {
  throw Object.assign(new Error(message), { statusCode, code });
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function numScore(display?: string | null): number {
  if (!display) return 0;
  const first = String(display).split(/[/(]/)[0].trim();
  const v = Number(first.replace(/[^0-9.-]/g, ''));
  return Number.isFinite(v) ? v : 0;
}

export interface RawPlayerAccum {
  playerName: string;
  teamName: string;
  athleteProfileId: string | null;
  matchesPlayedSet: Set<string>;
  mvpCount: number;
  metrics: Record<string, number>;
}

/**
 * Pure per-match event extractor: derives raw numeric metrics strictly from
 * non-reverted MatchEvent rows + match/lineup metadata across all 6 sports.
 */
export function extractSingleMatchStats(
  sport: string,
  match: {
    id: string;
    format?: string | null;
    status: string;
    team1Name: string;
    team2Name: string;
    team1ScoreDisplay?: string | null;
    team2ScoreDisplay?: string | null;
    winnerName?: string | null;
  },
  events: any[],
  lineups: any[],
  athleteLookup?: Map<string, string>
) {
  const players = new Map<string, {
    playerName: string;
    teamName: string;
    athleteProfileId: string | null;
    metrics: Record<string, number>;
  }>();

  const lineupAthleteMap = new Map<string, string>();
  const lineupTeamMap = new Map<string, string>();
  const lineupRoleMap = new Map<string, string>();

  for (const lp of lineups || []) {
    const key = String(lp.playerName || '').trim().toLowerCase();
    if (!key) continue;
    if (lp.athleteProfileId) lineupAthleteMap.set(key, lp.athleteProfileId);
    if (lp.teamName) lineupTeamMap.set(key, lp.teamName);
    if (lp.role) lineupRoleMap.set(key, String(lp.role));
  }

  const ensurePlayer = (name?: string | null, teamHint?: string | null) => {
    const clean = String(name || '').trim();
    if (!clean || ['BYE', 'TBD', 'Extras', 'Team'].includes(clean)) return null;
    const norm = clean.toLowerCase();
    const resolvedTeam = teamHint?.trim() || lineupTeamMap.get(norm) || match.team1Name;
    const mapKey = `${resolvedTeam.toLowerCase()}::${norm}`;
    let entry = players.get(mapKey);
    if (!entry) {
      entry = {
        playerName: clean,
        teamName: resolvedTeam,
        athleteProfileId: lineupAthleteMap.get(norm) || athleteLookup?.get(norm) || null,
        metrics: {},
      };
      players.set(mapKey, entry);
    }
    return entry;
  };

  // Seed starters into players map so clean sheets / wins count even with 0 events on GK/player
  for (const lp of lineups || []) {
    if (lp.lineupStatus === 'STARTING' || lp.lineupStatus === 'SUBSTITUTE') {
      ensurePlayer(lp.playerName, lp.teamName);
    }
  }

  const inc = (p: ReturnType<typeof ensurePlayer>, k: string, amt = 1) => {
    if (!p) return;
    p.metrics[k] = (p.metrics[k] || 0) + amt;
  };

  const sportLower = String(sport || 'Cricket').trim().toLowerCase();
  const batterDismissed = new Set<string>();
  const batterBatted = new Set<string>();
  const bowlerOverRuns = new Map<string, number>();
  const bowlerOverBalls = new Map<string, number>();
  const footballGoalsInMatch = new Map<string, number>();

  for (const ev of events || []) {
    if (ev.isReverted) continue;
    let payload: any = {};
    try { payload = JSON.parse(ev.payloadJson || '{}'); } catch {}
    const type = String(ev.eventType || '').toUpperCase();
    const actor = ev.actorName || payload.striker || payload.playerName;
    const secActor = ev.secondaryActorName || payload.bowler || payload.assistPlayer;
    const val = Number(ev.value ?? payload.runs ?? payload.points ?? 0);

    if (sportLower === 'cricket') {
      const battingTeam = ev.teamName || match.team1Name;
      const bowlingTeam = battingTeam === match.team1Name ? match.team2Name : match.team1Name;
      const batterName = payload.striker || actor;
      const bowlerName = payload.bowler || (type === 'BALL' ? secActor : undefined);

      if (type === 'BALL' || ['RUN', 'FOUR', 'SIX', 'DOT', 'WIDE', 'NO_BALL', 'BYE', 'LEG_BYE', 'WICKET'].includes(type)) {
        const isWide = type === 'WIDE' || payload.extraType === 'WIDE' || payload.isWide;
        const isNoBall = type === 'NO_BALL' || payload.extraType === 'NO_BALL' || payload.isNoBall;
        const isBye = type === 'BYE' || payload.extraType === 'BYE';
        const isLegBye = type === 'LEG_BYE' || payload.extraType === 'LEG_BYE';
        const isLegal = payload.isLegal !== undefined ? Boolean(payload.isLegal) : (!isWide && !isNoBall);
        const runsOffBat =
          payload.runsOffBat !== undefined
            ? Number(payload.runsOffBat)
            : isWide || isBye || isLegBye
              ? 0
              : val;
        const extraRuns = Number(payload.extras ?? (isWide || isNoBall ? Math.max(1, val - runsOffBat) : isBye || isLegBye ? val : 0));

        const batP = ensurePlayer(batterName, battingTeam);
        if (batP) {
          batterBatted.add(`${battingTeam.toLowerCase()}::${batterName.toLowerCase()}`);
          if (!isWide) inc(batP, 'balls', 1);
          if (runsOffBat > 0) inc(batP, 'runs', runsOffBat);
          if (runsOffBat === 4) inc(batP, 'fours', 1);
          if (runsOffBat === 6) inc(batP, 'sixes', 1);
        }

        if (bowlerName) {
          const bowlP = ensurePlayer(bowlerName, bowlingTeam);
          if (bowlP) {
            if (isLegal) inc(bowlP, 'ballsBowled', 1);
            const conceded = isBye || isLegBye ? 0 : runsOffBat + extraRuns;
            if (conceded > 0) inc(bowlP, 'runsConceded', conceded);

            const overKey = `${bowlerName.toLowerCase()}::${payload.inningsNumber || 1}::${payload.overNumber ?? Math.floor((ev.sequenceNo || 1) / 6)}`;
            bowlerOverRuns.set(overKey, (bowlerOverRuns.get(overKey) || 0) + conceded);
            if (isLegal) bowlerOverBalls.set(overKey, (bowlerOverBalls.get(overKey) || 0) + 1);
          }
        }

        const isWicket = Boolean(payload.isWicket || payload.wicketType || type === 'WICKET');
        if (isWicket) {
          const disName = payload.dismissedBatter || batterName;
          const wType = String(payload.wicketType || payload.dismissalType || '').toUpperCase();
          if (disName) batterDismissed.add(`${battingTeam.toLowerCase()}::${disName.toLowerCase()}`);
          if (bowlerName && wType !== 'RUN_OUT' && wType !== 'RETIRED_HURT' && wType !== 'RETIRED_OUT') {
            inc(ensurePlayer(bowlerName, bowlingTeam), 'wickets', 1);
          }
          const fielderName = payload.fielder || payload.catcher;
          if (fielderName) {
            const fldP = ensurePlayer(fielderName, bowlingTeam);
            inc(fldP, 'catches', 1);
            const roleStr = lineupRoleMap.get(fielderName.toLowerCase()) || '';
            if (wType === 'STUMPED' || roleStr.toLowerCase().includes('keeper')) {
              inc(fldP, 'wkDismissals', 1);
            }
          }
        }
      }
    } else if (sportLower === 'kabaddi') {
      const p = ensurePlayer(actor, ev.teamName);
      const oppTeam = ev.teamName === match.team1Name ? match.team2Name : match.team1Name;
      if (type === 'RAID_RESULT') {
        const touchPts = Math.max(0, Number(payload.touchPoints || 0));
        const bonusPts = payload.bonusTaken ? 1 : 0;
        const totalAward = touchPts + bonusPts;
        inc(p, 'raids', 1);
        if (totalAward > 0) {
          inc(p, 'successfulRaids', 1);
          inc(p, 'raidPoints', totalAward);
          inc(p, 'totalPoints', totalAward);
          if (touchPts > 0) inc(p, 'touchPoints', touchPts);
          if (bonusPts > 0) inc(p, 'bonusPoints', bonusPts);
        } else {
          inc(p, 'emptyRaids', 1);
        }
        if (totalAward >= 3) inc(p, 'superRaids', 1);
        if (touchPts > 0 && bonusPts > 0) inc(p, 'perfectRaids', 1);
        if (payload.raiderOut) {
          const defName = payload.tackledBy || secActor;
          if (defName) {
            const defP = ensurePlayer(defName, oppTeam);
            const defPts = Math.max(1, Number(payload.tacklePoints || 1));
            inc(defP, 'tackles', 1);
            inc(defP, 'tacklePoints', defPts);
            inc(defP, 'totalPoints', defPts);
            if (defPts >= 2) inc(defP, 'superTackles', 1);
          }
        }
      } else if (type === 'RAID_EMPTY') {
        inc(p, 'raids', 1);
        inc(p, 'emptyRaids', 1);
      } else if (type.includes('RAID') && type !== 'SHOOTOUT_RAID' && type !== 'GOLDEN_RAID') {
        inc(p, 'raids', 1);
        if (val > 0) {
          inc(p, 'successfulRaids', 1);
          inc(p, 'raidPoints', val);
          inc(p, 'touchPoints', val);
          inc(p, 'totalPoints', val);
        }
        if (type.includes('SUPER_RAID') || val >= 3) inc(p, 'superRaids', 1);
        if (type.includes('DO_OR_DIE')) inc(p, 'doOrDiePoints', Math.max(1, val));
      } else if (type.includes('TACKLE')) {
        inc(p, 'tackles', 1);
        const pts = type.includes('SUPER_TACKLE') ? Math.max(2, val) : Math.max(1, val);
        inc(p, 'tacklePoints', pts);
        inc(p, 'totalPoints', pts);
        if (type.includes('SUPER_TACKLE')) inc(p, 'superTackles', 1);
      } else if (type.includes('BONUS')) {
        const bPts = Math.max(1, val);
        inc(p, 'bonusPoints', bPts);
        inc(p, 'raidPoints', bPts);
        inc(p, 'totalPoints', bPts);
      } else if (type.includes('ALL_OUT')) {
        inc(p, 'allOutsInflicted', 1);
      }
    } else if (sportLower === 'football') {
      const p = ensurePlayer(actor, ev.teamName);
      if ((type.includes('GOAL') && !type.includes('OWN')) || type === 'PENALTY_GOAL') {
        inc(p, 'goals', 1);
        inc(p, 'goalInvolvements', 1);
        if (p) footballGoalsInMatch.set(p.playerName, (footballGoalsInMatch.get(p.playerName) || 0) + 1);
        const min = Number(payload.minute ?? 0);
        if (p && min > 0 && (!p.metrics.fastestGoalMinute || min < p.metrics.fastestGoalMinute)) {
          p.metrics.fastestGoalMinute = min;
        }
        if (secActor && secActor !== actor) {
          const astP = ensurePlayer(secActor, ev.teamName);
          inc(astP, 'assists', 1);
          inc(astP, 'goalInvolvements', 1);
        }
      } else if (type.includes('SAVE')) {
        inc(p, 'saves', 1);
      } else if (type.includes('SHOT_ON_TARGET')) {
        inc(p, 'shotsOnTarget', 1);
      } else if (type.includes('SECOND_YELLOW') || type.includes('RED_CARD')) {
        inc(p, 'redCards', 1);
      } else if (type.includes('YELLOW_CARD')) {
        inc(p, 'yellowCards', 1);
      }
    } else if (sportLower === 'badminton') {
      const p = ensurePlayer(actor, ev.teamName);
      const pts = Math.max(1, val || 1);
      inc(p, 'pointsWon', pts);
      if (type.includes('SMASH') || String(payload.shotType || '').toUpperCase().includes('SMASH')) {
        inc(p, 'smashWinners', 1);
        inc(p, 'winners', 1);
      }
      if (type.includes('ACE')) {
        inc(p, 'aces', 1);
      }
    } else if (sportLower === 'volleyball') {
      const p = ensurePlayer(actor, ev.teamName);
      if (type.includes('SPIKE') || type.includes('KILL')) {
        inc(p, 'kills', 1);
        inc(p, 'attempts', 1);
        inc(p, 'points', 1);
      } else if (type.includes('BLOCK')) {
        inc(p, 'blocks', 1);
        inc(p, 'points', 1);
      } else if (type.includes('ACE')) {
        inc(p, 'aces', 1);
        inc(p, 'points', 1);
      } else if (type.includes('DIG')) {
        inc(p, 'digs', 1);
      } else if (type.includes('ASSIST')) {
        inc(p, 'assists', 1);
      } else if (type.includes('ATTEMPT') || type.includes('ERROR')) {
        inc(p, 'attempts', 1);
      } else if (val > 0) {
        inc(p, 'points', val);
      }
    } else if (sportLower === 'basketball') {
      const p = ensurePlayer(actor, ev.teamName);
      if (type.includes('THREE') || val === 3) {
        inc(p, 'pts', 3);
        inc(p, 'fg3m', 1);
        inc(p, 'fg3a', 1);
        inc(p, 'fgm', 1);
        inc(p, 'fga', 1);
      } else if (type.includes('TWO') || val === 2) {
        inc(p, 'pts', 2);
        inc(p, 'fgm', 1);
        inc(p, 'fga', 1);
      } else if (type.includes('FREE_THROW') || type === 'FT_MADE' || val === 1) {
        inc(p, 'pts', 1);
        inc(p, 'ftm', 1);
        inc(p, 'fta', 1);
      } else if (type.includes('MISSED')) {
        if (payload.shotType === '3PT') inc(p, 'fg3a', 1);
        if (payload.shotType === 'FT') inc(p, 'fta', 1);
        else inc(p, 'fga', 1);
      } else if (type.includes('REBOUND')) {
        inc(p, 'reb', 1);
      } else if (type.includes('ASSIST')) {
        inc(p, 'ast', 1);
      } else if (type.includes('STEAL')) {
        inc(p, 'stl', 1);
      } else if (type.includes('BLOCK')) {
        inc(p, 'blk', 1);
      } else if (type.includes('TURNOVER')) {
        inc(p, 'tov', 1);
      }
    }
  }

  // Post-pass match-level bonuses & single-match records
  const s1 = numScore(match.team1ScoreDisplay);
  const s2 = numScore(match.team2ScoreDisplay);
  const isFinished = ['COMPLETED', 'VERIFIED', 'RESULT_PENDING_APPROVAL'].includes(String(match.status).toUpperCase());

  if (sportLower === 'cricket') {
    for (const [overKey, legalCount] of bowlerOverBalls.entries()) {
      if (legalCount >= 6 && (bowlerOverRuns.get(overKey) || 0) === 0) {
        const bowlerLow = overKey.split('::')[0];
        for (const p of players.values()) {
          if (p.playerName.toLowerCase() === bowlerLow) inc(p, 'maidens', 1);
        }
      }
    }
    for (const [key, p] of players.entries()) {
      const m = p.metrics;
      if (batterBatted.has(key)) {
        m.inningsBatted = 1;
        if (!batterDismissed.has(key)) m.notOuts = 1;
      }
      const r = m.runs || 0;
      m.highestScore = r;
      if (r >= 100) m.hundreds = 1;
      else if (r >= 50) m.fifties = 1;
      if ((m.wickets || 0) >= 5) m.fiveWicketHauls = 1;
      if ((m.wickets || 0) > 0) {
        m.bestWickets = m.wickets;
        m.bestRuns = m.runsConceded || 0;
      }
    }
  } else if (sportLower === 'kabaddi') {
    for (const p of players.values()) {
      const m = p.metrics;
      if ((m.raidPoints || 0) >= 10) m.super10s = 1;
      if ((m.tacklePoints || 0) >= 5) m.high5s = 1;
    }
  } else if (sportLower === 'football') {
    for (const p of players.values()) {
      if ((footballGoalsInMatch.get(p.playerName) || 0) >= 3) inc(p, 'hatTricks', 1);
      if (isFinished) {
        const oppConceded = p.teamName === match.team1Name ? s2 : s1;
        const roleLow = (lineupRoleMap.get(p.playerName.toLowerCase()) || '').toLowerCase();
        if (oppConceded === 0 && (roleLow.includes('goal') || roleLow.includes('gk'))) {
          inc(p, 'cleanSheets', 1);
        }
      }
    }
  } else if (sportLower === 'badminton' && isFinished) {
    for (const p of players.values()) {
      const won = match.winnerName && match.winnerName.toLowerCase() === p.teamName.toLowerCase();
      const myPts = p.teamName === match.team1Name ? s1 : s2;
      const oppPts = p.teamName === match.team1Name ? s2 : s1;
      inc(p, 'pointDiff', myPts - oppPts);
      if (won) {
        inc(p, 'wins', 1);
        inc(p, 'matchesWon', 1);
        if (oppPts === 0) inc(p, 'straightGameWins', 1);
      }
    }
  } else if (sportLower === 'basketball') {
    for (const p of players.values()) {
      const m = p.metrics;
      m.highestGameScore = m.pts || 0;
      const tens = [m.pts || 0, m.reb || 0, m.ast || 0, m.stl || 0, m.blk || 0].filter((x) => x >= 10).length;
      if (tens >= 2) m.doubleDoubles = 1;
    }
  }

  return Array.from(players.values());
}

/**
 * Pure Kabaddi tournament awards calculator (MVP, Top Raider, Top Defender, Super 10s, High 5s).
 */
export function computeKabaddiTournamentAwards(
  playerRows: Array<{
    playerName: string;
    teamName: string;
    metrics: Record<string, number>;
  }>
) {
  const bestBy = (key: string) => {
    const eligible = playerRows.filter((r) => (Number(r.metrics?.[key]) || 0) > 0);
    if (eligible.length === 0) return null;
    eligible.sort((a, b) => (Number(b.metrics?.[key]) || 0) - (Number(a.metrics?.[key]) || 0));
    const top = eligible[0];
    return {
      playerName: top.playerName,
      teamName: top.teamName,
      value: Number(top.metrics?.[key]) || 0,
    };
  };
  return {
    mvp: bestBy('mvpPoints'),
    topRaider: bestBy('raidPoints'),
    topDefender: bestBy('tacklePoints'),
    mostSuper10s: bestBy('super10s'),
    mostHigh5s: bestBy('high5s'),
    mostSuperRaids: bestBy('superRaids'),
    mostSuperTackles: bestBy('superTackles'),
  };
}

/**
 * Pure Football tournament awards calculator (Golden Boot, Golden Glove, Playmaker, POTM, Hat-tricks).
 */
export function computeFootballTournamentAwards(
  playerRows: Array<{
    playerName: string;
    teamName: string;
    metrics: Record<string, number>;
  }>
) {
  const bestBy = (key: string) => {
    const eligible = playerRows.filter((r) => (Number(r.metrics?.[key]) || 0) > 0);
    if (eligible.length === 0) return null;
    eligible.sort((a, b) => (Number(b.metrics?.[key]) || 0) - (Number(a.metrics?.[key]) || 0));
    const top = eligible[0];
    return {
      playerName: top.playerName,
      teamName: top.teamName,
      value: Number(top.metrics?.[key]) || 0,
    };
  };
  return {
    goldenBoot: bestBy('goals'),
    goldenGlove: bestBy('cleanSheets'),
    playmaker: bestBy('assists'),
    potm: bestBy('mvpPoints'),
    mostHatTricks: bestBy('hatTricks'),
  };
}

/**
 * Pure Basketball tournament awards calculator (Scoring, Rebounds, Assists, Double/Triple-Doubles, MVP).
 */
export function computeBasketballTournamentAwards(
  playerRows: Array<{
    playerName: string;
    teamName: string;
    metrics: Record<string, number>;
  }>
) {
  const bestBy = (key: string) => {
    const eligible = playerRows.filter((r) => (Number(r.metrics?.[key]) || 0) > 0);
    if (eligible.length === 0) return null;
    eligible.sort((a, b) => (Number(b.metrics?.[key]) || 0) - (Number(a.metrics?.[key]) || 0));
    const top = eligible[0];
    return {
      playerName: top.playerName,
      teamName: top.teamName,
      value: Number(top.metrics?.[key]) || 0,
    };
  };
  return {
    scoringChampion: bestBy('pts'),
    reboundLeader: bestBy('reb'),
    assistLeader: bestBy('ast'),
    mostDoubleDoubles: bestBy('doubleDoubles'),
    mostTripleDoubles: bestBy('tripleDoubles'),
    mvp: bestBy('mvpPoints'),
  };
}

/**
 * Pure Volleyball tournament awards calculator (Best Scorer, Blocker, Server, Setter, MVP).
 */
export function computeVolleyballTournamentAwards(
  playerRows: Array<{
    playerName: string;
    teamName: string;
    metrics: Record<string, number>;
  }>
) {
  const bestBy = (key: string) => {
    const eligible = playerRows.filter((r) => (Number(r.metrics?.[key]) || 0) > 0);
    if (eligible.length === 0) return null;
    eligible.sort((a, b) => (Number(b.metrics?.[key]) || 0) - (Number(a.metrics?.[key]) || 0));
    const top = eligible[0];
    return {
      playerName: top.playerName,
      teamName: top.teamName,
      value: Number(top.metrics?.[key]) || 0,
    };
  };
  return {
    bestScorer: bestBy('points'),
    bestBlocker: bestBy('blocks'),
    bestServer: bestBy('aces'),
    bestSetter: bestBy('assists'),
    bestLibero: bestBy('digs'),
    mvp: bestBy('mvpPoints'),
  };
}

/**
 * Computes derived rate/percentage fields from accumulated totals cleanly.
 */
function finalizeDerivedStats(sport: string, metrics: Record<string, number>, matchesPlayed: number) {
  const m = { ...metrics };
  const sLower = String(sport || 'Cricket').trim().toLowerCase();

  if (sLower === 'cricket') {
    const outs = Math.max(0, (m.inningsBatted || 0) - (m.notOuts || 0));
    m.overs = round2((m.ballsBowled || 0) / 6);
    m.battingAverage = (m.inningsBatted || 0) > 0 ? round2((m.runs || 0) / Math.max(1, outs)) : 0;
    m.bowlingAverage = (m.wickets || 0) > 0 ? round2((m.runsConceded || 0) / m.wickets) : 0;
    m.strikeRate = (m.balls || 0) > 0 ? round2(((m.runs || 0) * 100) / m.balls) : 0;
    m.economy = (m.ballsBowled || 0) > 0 ? round2((m.runsConceded || 0) / ((m.ballsBowled || 0) / 6)) : 0;
  } else if (sLower === 'kabaddi') {
    m.raidStrikeRate = (m.raids || 0) > 0 ? round2(((m.successfulRaids || 0) * 100) / m.raids) : 0;
    m.tackleSuccessPct = (m.tackles || 0) > 0 ? round2(((m.tacklePoints || 0) * 100) / m.tackles) : 0;
  } else if (sLower === 'badminton') {
    m.winPct = matchesPlayed > 0 ? round2(((m.wins || 0) * 100) / matchesPlayed) : 0;
  } else if (sLower === 'volleyball') {
    m.attackSuccessPct = (m.attempts || 0) > 0 ? round2(((m.kills || 0) * 100) / m.attempts) : 0;
  } else if (sLower === 'basketball') {
    m.fgPct = (m.fga || 0) > 0 ? round2(((m.fgm || 0) * 100) / m.fga) : 0;
    m.fg3Pct = (m.fg3a || 0) > 0 ? round2(((m.fg3m || 0) * 100) / m.fg3a) : 0;
    m.ftPct = (m.fta || 0) > 0 ? round2(((m.ftm || 0) * 100) / m.fta) : 0;
  }

  const mvpCalc = computeMvpScore(sport, m);
  m.mvpPoints = mvpCalc.score;
  return m;
}

export async function rebuildTournamentStats(tournamentId: string) {
  const tournament = await prisma.tournament.findUnique({ where: { id: tournamentId } });
  if (!tournament) return [];

  const [stages, fixtures, teams, scoringMatches] = await Promise.all([
    prisma.tournamentStage.findMany({ where: { tournamentId } }),
    prisma.tournamentFixture.findMany({ where: { tournamentId } }),
    prisma.tournamentTeam.findMany({ where: { tournamentId } }),
    prisma.scoringMatch.findMany({
      where: { tournamentId },
      include: {
        events: { where: { isReverted: false }, orderBy: { sequenceNo: 'asc' } },
        lineups: true,
      },
    }),
  ]);

  const stageById = new Map(stages.map((s) => [s.id, s.stageKey]));
  const fxByMatchId = new Map(
    fixtures.filter((f) => f.scoringMatchId).map((f) => [f.scoringMatchId!, f])
  );

  // Build athlete lookup from tournament teams
  const athleteLookup = new Map<string, string>();
  for (const tm of teams) {
    let squad: any[] = [];
    try { squad = JSON.parse(tm.squadSnapshotJson || '[]'); } catch {}
    for (const pl of squad) {
      if (pl.playerName && pl.athleteProfileId) {
        athleteLookup.set(String(pl.playerName).trim().toLowerCase(), pl.athleteProfileId);
      }
    }
  }

  const buckets = new Map<string, RawPlayerAccum>();
  const addIntoBucket = (
    stageKey: string,
    teamName: string,
    playerName: string,
    athleteProfileId: string | null,
    matchId: string,
    metrics: Record<string, number>,
    isMvpInMatch: boolean
  ) => {
    const key = `${stageKey}::${teamName.toLowerCase()}::${playerName.toLowerCase()}`;
    let cur = buckets.get(key);
    if (!cur) {
      cur = {
        playerName,
        teamName,
        athleteProfileId,
        matchesPlayedSet: new Set<string>(),
        mvpCount: 0,
        metrics: {},
      };
      buckets.set(key, cur);
    }
    if (!cur.athleteProfileId && athleteProfileId) cur.athleteProfileId = athleteProfileId;
    cur.matchesPlayedSet.add(matchId);
    if (isMvpInMatch) cur.mvpCount += 1;

    for (const [k, v] of Object.entries(metrics)) {
      if (k === 'highestScore' || k === 'highestGameScore') {
        cur.metrics[k] = Math.max(cur.metrics[k] || 0, v);
      } else if (k === 'fastestGoalMinute') {
        cur.metrics[k] = cur.metrics[k] ? Math.min(cur.metrics[k], v) : v;
      } else {
        cur.metrics[k] = (cur.metrics[k] || 0) + v;
      }
    }
  };

  for (const match of scoringMatches) {
    const fx = fxByMatchId.get(match.id);
    const stageKey =
      (fx?.stageId && stageById.get(fx.stageId)) ||
      (match.tournamentStageId && stageById.get(match.tournamentStageId)) ||
      'ELIMINATOR';

    const matchPlayers = extractSingleMatchStats(
      match.sport,
      match,
      match.events,
      match.lineups,
      athleteLookup
    );

    // Determine match MVP: confirmed fixture MVP OR auto-suggested leader when completed
    let matchMvpName = fx?.mvpPlayerName || null;
    if (!matchMvpName && ['COMPLETED', 'VERIFIED', 'RESULT_PENDING_APPROVAL'].includes(match.status) && matchPlayers.length > 0) {
      const ranked = [...matchPlayers]
        .map((p) => ({ p, score: computeMvpScore(match.sport, p.metrics).score }))
        .sort((a, b) => b.score - a.score || a.p.playerName.localeCompare(b.p.playerName));
      if (ranked[0] && ranked[0].score > 0) matchMvpName = ranked[0].p.playerName;
    }

    for (const mp of matchPlayers) {
      const isMvp = Boolean(matchMvpName && mp.playerName.toLowerCase() === matchMvpName.toLowerCase());
      addIntoBucket('OVERALL', mp.teamName, mp.playerName, mp.athleteProfileId, match.id, mp.metrics, isMvp);
      addIntoBucket(stageKey, mp.teamName, mp.playerName, mp.athleteProfileId, match.id, mp.metrics, isMvp);
    }
  }

  const teamIdByName = new Map(teams.map((tm) => [tm.nameEn.toLowerCase(), tm.id]));

  const rowsToCreate = Array.from(buckets.entries()).map(([compositeKey, acc]) => {
    const stageKey = compositeKey.split('::')[0];
    const matchesPlayed = acc.matchesPlayedSet.size;
    const finalized = finalizeDerivedStats(tournament.sport, { ...acc.metrics, mvpCount: acc.mvpCount }, matchesPlayed);
    return {
      tournamentId,
      sport: tournament.sport,
      stageKey,
      teamId: teamIdByName.get(acc.teamName.toLowerCase()) || null,
      teamName: acc.teamName,
      athleteProfileId: acc.athleteProfileId,
      playerName: acc.playerName,
      matchesPlayed,
      statsJson: JSON.stringify(finalized),
      mvpCount: acc.mvpCount,
      isQualified: true,
    };
  });

  await prisma.$transaction(async (tx) => {
    await tx.playerTournamentStat.deleteMany({ where: { tournamentId } });
    if (rowsToCreate.length > 0) {
      await tx.playerTournamentStat.createMany({ data: rowsToCreate });
    }
  });

  return rowsToCreate;
}

export async function getTournamentLeaderboardStats(
  tournamentId: string,
  opts?: { stageKey?: string; teamName?: string; metricKey?: string; includeUnqualified?: boolean }
) {
  const tournament = await prisma.tournament.findUnique({ where: { id: tournamentId } });
  if (!tournament) fail('Tournament not found', 404, 'NOT_FOUND');

  const cfg = getTournamentSportConfig(tournament.sport);
  const stageKey = opts?.stageKey && opts.stageKey !== 'ALL' ? opts.stageKey : 'OVERALL';

  let rows = await prisma.playerTournamentStat.findMany({
    where: { tournamentId, stageKey },
  });

  if (rows.length === 0) {
    await rebuildTournamentStats(tournamentId);
    rows = await prisma.playerTournamentStat.findMany({
      where: { tournamentId, stageKey },
    });
  }

  const filtered = opts?.teamName && opts.teamName !== 'ALL'
    ? rows.filter((r) => r.teamName.toLowerCase() === opts.teamName!.toLowerCase())
    : rows;

  const metricDef =
    cfg.statsDefinitions.find((d) => d.key === opts?.metricKey) || cfg.statsDefinitions[0];

  // Fetch athlete shareSlugs for public profile linking where athleteProfileId exists
  const athleteIds = Array.from(new Set(filtered.map((r) => r.athleteProfileId).filter((x): x is string => Boolean(x))));
  const athletes = athleteIds.length
    ? await prisma.athleteProfile.findMany({
        where: { id: { in: athleteIds } },
        select: { id: true, shareSlug: true },
      })
    : [];
  const athleteMap = new Map(athletes.map((a) => [a.id, a]));

  const parsed = filtered.map((r) => {
    let stats: Record<string, number> = {};
    try { stats = JSON.parse(r.statsJson || '{}'); } catch {}
    const athlete = r.athleteProfileId ? athleteMap.get(r.athleteProfileId) : null;
    const minVal = metricDef.minQualificationValue ?? 0;
    const qualFieldVal = metricDef.minQualificationField
      ? metricDef.minQualificationField === 'matchesPlayed'
        ? r.matchesPlayed
        : Number(stats[metricDef.minQualificationField] || 0)
      : 1;
    const qualified = metricDef.minQualificationField ? qualFieldVal >= minVal : true;

    return {
      id: r.id,
      playerName: r.playerName,
      teamName: r.teamName,
      athleteProfileId: r.athleteProfileId,
      athleteSlug: athlete?.shareSlug || null,
      matchesPlayed: r.matchesPlayed,
      mvpCount: r.mvpCount,
      stats,
      metricValue: Number(stats[metricDef.key] ?? 0),
      isQualifiedForMetric: qualified,
    };
  });

  const sorted = parsed
    .filter((p) => (opts?.includeUnqualified ? true : p.isQualifiedForMetric))
    .sort((a, b) => {
      if (a.metricValue !== b.metricValue) {
        return metricDef.sortOrder === 'asc'
          ? a.metricValue - b.metricValue
          : b.metricValue - a.metricValue;
      }
      // PDF Rule: ties broken by fewer matches, then alphabetical
      if (a.matchesPlayed !== b.matchesPlayed) return a.matchesPlayed - b.matchesPlayed;
      return a.playerName.localeCompare(b.playerName);
    });

  const mvpShortlist = [...parsed]
    .sort(
      (a, b) =>
        (b.stats.mvpPoints || 0) - (a.stats.mvpPoints || 0) ||
        b.mvpCount - a.mvpCount ||
        a.matchesPlayed - b.matchesPlayed ||
        a.playerName.localeCompare(b.playerName)
    )
    .slice(0, 5);

  return {
    sport: cfg.sport,
    stageKey,
    metric: metricDef,
    availableMetrics: cfg.statsDefinitions,
    leaders: sorted,
    mvpShortlist,
  };
}

export async function suggestMatchMvp(matchId: string) {
  const match = await prisma.scoringMatch.findUnique({
    where: { id: matchId },
    include: {
      events: { where: { isReverted: false }, orderBy: { sequenceNo: 'asc' } },
      lineups: true,
    },
  });
  if (!match) fail('Match not found', 404, 'NOT_FOUND');

  const cfg = getTournamentSportConfig(match.sport);
  let candidates: any[] = [];
  let formulaDescription = '';

  if (match.sport === 'Cricket') {
    let parsedState = {};
    let parsedRules = {};
    try { parsedState = JSON.parse(match.stateJson || '{}'); } catch {}
    try { parsedRules = JSON.parse(match.rulesConfigJson || '{}'); } catch {}
    const race = extractCricketMvpRaceFromMatch({
      ...match,
      state: parsedState,
      rulesConfig: parsedRules,
      events: match.events,
    });
    formulaDescription = `${MVP_FORMULA_VERSION}: 1 run = 1 pt, 1 wicket = 10 pts (+ bonuses)`;
    candidates = race.map((r) => ({
      playerName: r.playerName,
      teamName: r.teamName,
      athleteProfileId: r.athleteProfileId,
      mvpScore: r.totalPoints,
      rank: r.rank,
      tieBreakReason: r.tieBreakReason,
      formulaVersion: r.formulaVersion,
      breakdown: r.breakdown.map((b) => ({
        label: b.label,
        labelTa: b.labelTa,
        value: b.value,
        unitPoints: b.unitPoints,
        points: b.points,
      })),
      shortSummary: r.shortSummary,
    }));
  } else {
    const extracted = extractSingleMatchStats(match.sport, match, match.events, match.lineups);
    candidates = extracted
      .map((p) => {
        const mvp = computeMvpScore(match.sport, p.metrics);
        return {
          playerName: p.playerName,
          teamName: p.teamName,
          athleteProfileId: p.athleteProfileId,
          mvpScore: mvp.score,
          breakdown: mvp.breakdown,
          metrics: p.metrics,
        };
      })
      .sort((a, b) => b.mvpScore - a.mvpScore || a.playerName.localeCompare(b.playerName));
  }

  const fixture = match.tournamentFixtureId
    ? await prisma.tournamentFixture.findUnique({ where: { id: match.tournamentFixtureId } })
    : null;

  return {
    matchId: match.id,
    sport: match.sport,
    formula: cfg.mvpFormula,
    formulaLabel: formulaDescription || undefined,
    formulaVersion: match.sport === 'Cricket' ? MVP_FORMULA_VERSION : 'legacy_v1',
    suggestedMvp: candidates[0] || null,
    candidates: candidates.slice(0, 10),
    confirmedMvp: fixture?.mvpPlayerName
      ? {
          mvpPlayerName: fixture.mvpPlayerName,
          mvpAthleteProfileId: fixture.mvpAthleteProfileId,
          mvpReason: fixture.mvpReason,
        }
      : null,
  };
}

export async function confirmFixtureMvp(
  tournamentId: string,
  fixtureId: string,
  actorId: string,
  actorRole: string,
  input: { mvpPlayerName: string; mvpAthleteProfileId?: string | null; reason?: string | null; isOverride?: boolean }
) {
  const fx = await prisma.tournamentFixture.findUnique({ where: { id: fixtureId } });
  if (!fx || fx.tournamentId !== tournamentId) fail('Fixture not found', 404, 'NOT_FOUND');

  const allowed =
    isMainAdmin(actorRole) ||
    (await canUserScoreTournamentMatch(tournamentId, fixtureId, actorId, actorRole));
  if (!allowed) fail('Only creator, main admin or assigned scorer can confirm match MVP.', 403, 'FORBIDDEN');

  if (input.isOverride && (!input.reason || input.reason.trim().length < 4)) {
    fail('Provide a brief reason when overriding the formula-suggested MVP.', 400, 'OVERRIDE_REASON_REQUIRED');
  }

  const updated = await prisma.tournamentFixture.update({
    where: { id: fx.id },
    data: {
      mvpPlayerName: input.mvpPlayerName.trim(),
      mvpAthleteProfileId: input.mvpAthleteProfileId || null,
      mvpReason: input.reason?.trim() || (input.isOverride ? 'Organiser override' : 'Confirmed by formula'),
    },
  });

  await recordAuditLog({
    userId: actorId,
    action: 'TOURNAMENT_FIXTURE_MVP_SET',
    resourceType: 'TournamentFixture',
    resourceId: fx.id,
    details: { tournamentId, ...input },
  });

  await rebuildTournamentStats(tournamentId);
  return updated;
}
