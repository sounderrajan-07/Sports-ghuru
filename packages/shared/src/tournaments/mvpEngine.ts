export const MVP_FORMULA_VERSION = 'mvp_formula_v1' as const;

export interface MvpPointsTable {
  version: string;
  // Batting
  run: number; // Owner anchor: 1
  fourBonus: number;
  sixBonus: number;
  fiftyBonus: number;
  hundredBonus: number;
  duckPenalty: number;
  // Bowling
  wicket: number; // Owner anchor: 10
  maiden: number;
  fiveWicketBonus: number;
  hatTrickBonus: number;
  // Fielding
  catchPts: number;
  stumping: number;
  runOutDirect: number;
  runOutIndirect: number;
  // Match
  potmBonus: number;
}

export const DEFAULT_MVP_POINTS_TABLE: MvpPointsTable = {
  version: MVP_FORMULA_VERSION,
  run: 1,
  fourBonus: 1,
  sixBonus: 2,
  fiftyBonus: 10,
  hundredBonus: 25,
  duckPenalty: -5,
  wicket: 10,
  maiden: 5,
  fiveWicketBonus: 25,
  hatTrickBonus: 20,
  catchPts: 5,
  stumping: 5,
  runOutDirect: 8,
  runOutIndirect: 4,
  potmBonus: 10,
};

export interface MvpBreakdownLine {
  key: string;
  label: string;
  labelTa: string;
  value: number;
  unitPoints: number;
  points: number;
}

export interface MvpPlayerStatsInput {
  playerName: string;
  teamName?: string;
  athleteProfileId?: string | null;
  runs?: number;
  balls?: number;
  fours?: number;
  sixes?: number;
  dismissals?: number;
  isOut?: boolean;
  fifties?: number;
  hundreds?: number;
  wickets?: number;
  runsConceded?: number;
  ballsBowled?: number;
  maidens?: number;
  fiveFors?: number;
  hatTricks?: number;
  catches?: number;
  stumpings?: number;
  runOutsDirect?: number;
  runOutsIndirect?: number;
  runOuts?: number; // legacy fallback treated as direct if split not supplied
  isPotm?: boolean;
}

export interface MvpPlayerResult {
  playerName: string;
  teamName: string;
  athleteProfileId: string | null;
  totalPoints: number;
  formulaVersion: string;
  breakdown: MvpBreakdownLine[];
  shortSummary: string;
  // Tie-break fields
  wickets: number;
  runs: number;
  ballsFaced: number;
  economy: number;
  rank: number;
  tieBreakReason: string | null;
}

export function calculatePlayerMvpPoints(
  stats: MvpPlayerStatsInput,
  table: MvpPointsTable = DEFAULT_MVP_POINTS_TABLE
): Omit<MvpPlayerResult, 'rank' | 'tieBreakReason'> {
  const runs = Math.max(0, Number(stats.runs || 0));
  const balls = Math.max(0, Number(stats.balls || 0));
  const fours = Math.max(0, Number(stats.fours || 0));
  const sixes = Math.max(0, Number(stats.sixes || 0));
  const isOut = Boolean(stats.isOut || (stats.dismissals || 0) > 0);
  const fifties =
    stats.fifties !== undefined ? Math.max(0, Number(stats.fifties)) : runs >= 50 && runs < 100 ? 1 : 0;
  const hundreds =
    stats.hundreds !== undefined ? Math.max(0, Number(stats.hundreds)) : runs >= 100 ? 1 : 0;

  const wickets = Math.max(0, Number(stats.wickets || 0));
  const runsConceded = Math.max(0, Number(stats.runsConceded || 0));
  const ballsBowled = Math.max(0, Number(stats.ballsBowled || 0));
  const maidens = Math.max(0, Number(stats.maidens || 0));
  const fiveFors =
    stats.fiveFors !== undefined ? Math.max(0, Number(stats.fiveFors)) : wickets >= 5 ? 1 : 0;
  const hatTricks = Math.max(0, Number(stats.hatTricks || 0));

  const catches = Math.max(0, Number(stats.catches || 0));
  const stumpings = Math.max(0, Number(stats.stumpings || 0));
  const roDirect =
    stats.runOutsDirect !== undefined
      ? Math.max(0, Number(stats.runOutsDirect))
      : Math.max(0, Number(stats.runOuts || 0));
  const roIndirect = Math.max(0, Number(stats.runOutsIndirect || 0));

  const lines: MvpBreakdownLine[] = [];
  const push = (
    key: string,
    label: string,
    labelTa: string,
    value: number,
    unitPoints: number
  ) => {
    if (value === 0) return;
    lines.push({ key, label, labelTa, value, unitPoints, points: value * unitPoints });
  };

  // Owner anchor: 1 run = 1 pt, 1 wicket = 10 pts
  push('runs', `${runs} ${runs === 1 ? 'run' : 'runs'}`, `${runs} runs`, runs, table.run);
  push('fours', `${fours} ${fours === 1 ? 'four' : 'fours'} bonus`, `${fours} four bonus`, fours, table.fourBonus);
  push('sixes', `${sixes} ${sixes === 1 ? 'six' : 'sixes'} bonus`, `${sixes} six bonus`, sixes, table.sixBonus);
  push('fifties', `${fifties} fifty bonus`, `${fifties} fifty bonus`, fifties, table.fiftyBonus);
  push('hundreds', `${hundreds} hundred bonus`, `${hundreds} hundred bonus`, hundreds, table.hundredBonus);

  // Duck penalty: dismissed on 0 runs
  if (isOut && runs === 0 && table.duckPenalty !== 0) {
    lines.push({
      key: 'duck',
      label: 'Duck (out for 0)',
      labelTa: 'Duck (0-la out)',
      value: 1,
      unitPoints: table.duckPenalty,
      points: table.duckPenalty,
    });
  }

  push('wickets', `${wickets} ${wickets === 1 ? 'wicket' : 'wickets'}`, `${wickets} wickets`, wickets, table.wicket);
  push('maidens', `${maidens} maiden ${maidens === 1 ? 'over' : 'overs'}`, `${maidens} maiden over`, maidens, table.maiden);
  push('fiveFors', `${fiveFors} five-wicket bonus`, `${fiveFors} 5-wicket bonus`, fiveFors, table.fiveWicketBonus);
  push('hatTricks', `${hatTricks} hat-trick bonus`, `${hatTricks} hat-trick bonus`, hatTricks, table.hatTrickBonus);

  push('catches', `${catches} ${catches === 1 ? 'catch' : 'catches'}`, `${catches} catch`, catches, table.catchPts);
  push('stumpings', `${stumpings} ${stumpings === 1 ? 'stumping' : 'stumpings'}`, `${stumpings} stumping`, stumpings, table.stumping);
  push('runOutDirect', `${roDirect} direct run-out`, `${roDirect} direct run-out`, roDirect, table.runOutDirect);
  push('runOutIndirect', `${roIndirect} indirect run-out`, `${roIndirect} indirect run-out`, roIndirect, table.runOutIndirect);

  if (stats.isPotm && table.potmBonus !== 0) {
    lines.push({
      key: 'potm',
      label: 'Player of the Match bonus',
      labelTa: 'Aattanayagan bonus',
      value: 1,
      unitPoints: table.potmBonus,
      points: table.potmBonus,
    });
  }

  const totalPoints = lines.reduce((sum, l) => sum + l.points, 0);
  const economy = ballsBowled > 0 ? Number((runsConceded / (ballsBowled / 6)).toFixed(2)) : 99;
  const shortParts: string[] = [];
  if (runs > 0) shortParts.push(`${runs}r`);
  if (wickets > 0) shortParts.push(`${wickets}w`);
  if (catches > 0) shortParts.push(`${catches}c`);
  if (roDirect + roIndirect > 0) shortParts.push(`${roDirect + roIndirect}ro`);

  return {
    playerName: stats.playerName,
    teamName: stats.teamName || '',
    athleteProfileId: stats.athleteProfileId || null,
    totalPoints,
    formulaVersion: table.version || MVP_FORMULA_VERSION,
    breakdown: lines,
    shortSummary: shortParts.length > 0 ? `${shortParts.join(' · ')} = ${totalPoints} pts` : `${totalPoints} pts`,
    wickets,
    runs,
    ballsFaced: balls,
    economy: Number.isFinite(economy) ? economy : 99,
  };
}

/**
 * Ranks players with exact tie-break order from pack spec:
 * 1. Total MVP points (desc)
 * 2. More wickets
 * 3. More runs
 * 4. Fewer balls faced (if both batted)
 * 5. Better bowling economy (if both bowled)
 * 6. Shared MVP
 */
export function rankMvpPlayers(
  players: MvpPlayerStatsInput[],
  table: MvpPointsTable = DEFAULT_MVP_POINTS_TABLE
): MvpPlayerResult[] {
  const scored = players.map((p) => calculatePlayerMvpPoints(p, table));
  scored.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.wickets !== a.wickets) return b.wickets - a.wickets;
    if (b.runs !== a.runs) return b.runs - a.runs;
    if (a.ballsFaced > 0 && b.ballsFaced > 0 && a.ballsFaced !== b.ballsFaced) {
      return a.ballsFaced - b.ballsFaced;
    }
    if (a.economy !== b.economy) return a.economy - b.economy;
    return 0;
  });

  const results: MvpPlayerResult[] = [];
  for (let i = 0; i < scored.length; i++) {
    const cur = scored[i];
    const prev = results[i - 1];
    let rank = i + 1;
    let tieBreakReason: string | null = null;

    if (prev && prev.totalPoints === cur.totalPoints) {
      if (prev.wickets !== cur.wickets) {
        tieBreakReason = `Lower than ${prev.playerName} on fewer wickets (${cur.wickets} vs ${prev.wickets})`;
        prev.tieBreakReason = prev.tieBreakReason || `Tie-break: more wickets (${prev.wickets} vs ${cur.wickets})`;
      } else if (prev.runs !== cur.runs) {
        tieBreakReason = `Lower than ${prev.playerName} on fewer runs (${cur.runs} vs ${prev.runs})`;
        prev.tieBreakReason = prev.tieBreakReason || `Tie-break: more runs (${prev.runs} vs ${cur.runs})`;
      } else if (prev.ballsFaced > 0 && cur.ballsFaced > 0 && prev.ballsFaced !== cur.ballsFaced) {
        tieBreakReason = `Lower than ${prev.playerName} on more balls faced`;
        prev.tieBreakReason = prev.tieBreakReason || `Tie-break: fewer balls faced`;
      } else if (prev.economy !== cur.economy) {
        tieBreakReason = `Lower than ${prev.playerName} on higher economy`;
        prev.tieBreakReason = prev.tieBreakReason || `Tie-break: better bowling economy`;
      } else {
        rank = prev.rank;
        tieBreakReason = 'Shared MVP (all tie-breakers level)';
        prev.tieBreakReason = 'Shared MVP (all tie-breakers level)';
      }
    }

    results.push({ ...cur, rank, tieBreakReason });
  }
  return results;
}

/** Extracts player stats from a Cricket match object (innings batting/bowling cards + fielding). */
export function extractCricketMvpRaceFromMatch(
  match: any,
  customTable?: Partial<MvpPointsTable>
): MvpPlayerResult[] {
  const table: MvpPointsTable = {
    ...DEFAULT_MVP_POINTS_TABLE,
    ...(match?.rulesConfig?.mvpPointsTable || {}),
    ...(customTable || {}),
    // Owner anchor safety: keep run=1 and wicket=10 unless explicitly stored in locked table
    run: Number((customTable?.run ?? match?.rulesConfig?.mvpPointsTable?.run) ?? DEFAULT_MVP_POINTS_TABLE.run),
    wicket: Number((customTable?.wicket ?? match?.rulesConfig?.mvpPointsTable?.wicket) ?? DEFAULT_MVP_POINTS_TABLE.wicket),
  };

  const state = match?.state || {};
  const inningsList: any[] = Array.isArray(state.innings) ? state.innings : [];
  if (inningsList.length === 0) return [];

  const map = new Map<string, MvpPlayerStatsInput>();
  const ensure = (name: string, teamName?: string) => {
    const key = name.trim();
    if (!map.has(key)) {
      map.set(key, {
        playerName: key,
        teamName: teamName || '',
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        dismissals: 0,
        wickets: 0,
        runsConceded: 0,
        ballsBowled: 0,
        maidens: 0,
        catches: 0,
        stumpings: 0,
        runOutsDirect: 0,
        runOutsIndirect: 0,
      });
    }
    const row = map.get(key)!;
    if (!row.teamName && teamName) row.teamName = teamName;
    return row;
  };

  for (const inn of inningsList) {
    for (const b of inn.battingCard || []) {
      const row = ensure(b.playerName, inn.battingTeam);
      row.runs = (row.runs || 0) + Number(b.runs || 0);
      row.balls = (row.balls || 0) + Number(b.balls || 0);
      row.fours = (row.fours || 0) + Number(b.fours || 0);
      row.sixes = (row.sixes || 0) + Number(b.sixes || 0);
      if (b.isOut) row.dismissals = (row.dismissals || 0) + 1;
    }
    for (const bw of inn.bowlingCard || []) {
      const row = ensure(bw.playerName, inn.bowlingTeam);
      row.wickets = (row.wickets || 0) + Number(bw.wickets || 0);
      row.runsConceded = (row.runsConceded || 0) + Number(bw.runsConceded || 0);
      row.ballsBowled = (row.ballsBowled || 0) + Number(bw.balls || 0);
      row.maidens = (row.maidens || 0) + Number(bw.maidens || 0);
    }
  }

  // Extract fielding credits from dismissal text / active events if available
  const activeEvents: any[] = (match?.events || []).filter((e: any) => !e.isReverted);
  for (const ev of activeEvents) {
    const p = (() => {
      if (ev.payload && typeof ev.payload === 'object') return ev.payload;
      if (typeof ev.payloadJson === 'string') {
        try { return JSON.parse(ev.payloadJson); } catch { return {}; }
      }
      return {};
    })();
    if (ev.eventType === 'BALL' && p.isWicket) {
      const wt = String(p.wicketType || '').toLowerCase();
      const bowler = ev.secondaryActorName || p.bowler || '';
      const fielder = String(p.fielder || p.fielderName || '').trim();
      if (wt.includes('caught')) {
        const catcher = wt.includes('bowled') ? bowler : fielder;
        if (catcher) {
          const r = ensure(catcher);
          r.catches = (r.catches || 0) + 1;
        }
      } else if (wt.includes('stump') && fielder) {
        const r = ensure(fielder);
        r.stumpings = (r.stumpings || 0) + 1;
      } else if (wt.includes('run out') && fielder) {
        const r = ensure(fielder);
        if (p.directHit === false) r.runOutsIndirect = (r.runOutsIndirect || 0) + 1;
        else r.runOutsDirect = (r.runOutsDirect || 0) + 1;
      }
    }
  }

  return rankMvpPlayers(Array.from(map.values()), table);
}

/** Check whether an organiser can edit the match MVP points table (locked at 1st ball). */
export function isMvpTableLocked(match: { status?: string; events?: any[]; state?: any }): boolean {
  const st = String(match?.status || '').toUpperCase();
  if (['LIVE', 'PAUSED', 'INNINGS_BREAK', 'COMPLETED', 'VERIFIED', 'RESULT_PENDING_APPROVAL'].includes(st)) {
    return true;
  }
  const hasBalls = (match?.events || []).some((e: any) => !e.isReverted && e.eventType === 'BALL');
  if (hasBalls) return true;
  const inn = Array.isArray(match?.state?.innings) ? match.state.innings[0] : null;
  return Boolean(inn && Number(inn.legalBalls || 0) > 0);
}
