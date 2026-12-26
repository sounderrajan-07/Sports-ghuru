export interface SeriesMatchInput {
  id: string;
  matchNumber?: number;
  title?: string;
  status?: string;
  team1Name: string;
  team2Name: string;
  team1ScoreDisplay?: string;
  team2ScoreDisplay?: string;
  winnerName?: string | null;
  resultSummary?: string | null;
  scheduledAt?: string | null;
  venue?: string | null;
  playerStats?: Record<
    string,
    {
      teamName?: string;
      runs?: number;
      balls?: number;
      fours?: number;
      sixes?: number;
      dismissals?: number;
      wickets?: number;
      runsConceded?: number;
      ballsBowled?: number;
      maidens?: number;
      catches?: number;
      runOuts?: number;
      stumpings?: number;
      isPotm?: boolean;
      highestScore?: number;
    }
  >;
}

export interface SeriesConfig {
  id: string;
  name: string;
  sport: string;
  format: string;
  team1Name: string;
  team2Name: string;
  totalMatches: number; // e.g., 3, 5, or custom
  venue?: string;
  createdAt?: string;
  matches: SeriesMatchInput[];
}

export interface SeriesStateResult {
  team1Wins: number;
  team2Wins: number;
  ties: number;
  noResults: number;
  completedCount: number;
  remaining: number;
  neededToWin: number;
  status: 'UPCOMING' | 'IN_PROGRESS' | 'WON' | 'DRAWN';
  winner: string | null;
  headline: string;
  clinchMatchNo: number | null;
  isDeadRubberNext: boolean;
  isWhitewash: boolean;
  isComeback: boolean;
  matchLabels: Array<{ matchId: string; matchNumber: number; label: string; isDeadRubber: boolean }>;
}

export function computeSeriesState(series: SeriesConfig): SeriesStateResult {
  const total = Math.max(1, Number(series.totalMatches) || series.matches.length || 3);
  const neededToWin = Math.floor(total / 2) + 1;
  const t1 = series.team1Name;
  const t2 = series.team2Name;
  const sorted = [...series.matches].sort((a, b) => (a.matchNumber || 0) - (b.matchNumber || 0));

  let team1Wins = 0;
  let team2Wins = 0;
  let ties = 0;
  let noResults = 0;
  let completedCount = 0;
  let clinchMatchNo: number | null = null;
  let trailingTeamBeforeWin: 't1' | 't2' | null = null;
  let t1EverTrailed = false;
  let t2EverTrailed = false;

  const matchLabels: Array<{ matchId: string; matchNumber: number; label: string; isDeadRubber: boolean }> = [];

  sorted.forEach((m, idx) => {
    const num = m.matchNumber || idx + 1;
    const st = String(m.status || '').toUpperCase();
    const isCompleted =
      st === 'COMPLETED' || st === 'VERIFIED' || st === 'ABANDONED' || st === 'NO_RESULT' || Boolean(m.winnerName);
    const alreadyClinched = clinchMatchNo !== null;

    if (isCompleted) {
      completedCount += 1;
      const w = (m.winnerName || '').trim();
      if (w && w.toLowerCase() === t1.toLowerCase()) {
        team1Wins += 1;
      } else if (w && w.toLowerCase() === t2.toLowerCase()) {
        team2Wins += 1;
      } else if (st === 'ABANDONED' || st === 'NO_RESULT' || String(m.resultSummary || '').toLowerCase().includes('no result')) {
        noResults += 1;
      } else {
        ties += 1;
      }
      if (team1Wins < team2Wins) t1EverTrailed = true;
      if (team2Wins < team1Wins) t2EverTrailed = true;

      if (clinchMatchNo === null && (team1Wins >= neededToWin || team2Wins >= neededToWin)) {
        clinchMatchNo = num;
        trailingTeamBeforeWin = team1Wins >= neededToWin ? (t1EverTrailed ? 't1' : null) : t2EverTrailed ? 't2' : null;
      }
      matchLabels.push({
        matchId: m.id,
        matchNumber: num,
        label: alreadyClinched ? `Match ${num} (Dead rubber)` : `Match ${num}`,
        isDeadRubber: alreadyClinched,
      });
    } else {
      matchLabels.push({
        matchId: m.id,
        matchNumber: num,
        label: alreadyClinched ? `Match ${num} (Dead rubber)` : `Match ${num}`,
        isDeadRubber: alreadyClinched,
      });
    }
  });

  const remaining = Math.max(0, total - completedCount);
  const t1Max = team1Wins + remaining;
  const t2Max = team2Wins + remaining;

  let winner: string | null = null;
  let status: SeriesStateResult['status'] = 'UPCOMING';
  let headline = `${total}-match series: ${t1} vs ${t2}`;

  if (team1Wins >= neededToWin || (remaining === 0 && team1Wins > team2Wins)) {
    winner = t1;
    status = 'WON';
  } else if (team2Wins >= neededToWin || (remaining === 0 && team2Wins > team1Wins)) {
    winner = t2;
    status = 'WON';
  } else if (remaining === 0 && team1Wins === team2Wins) {
    status = 'DRAWN';
    headline = `Series drawn ${team1Wins}-${team2Wins}`;
  } else if (completedCount > 0) {
    status = 'IN_PROGRESS';
    if (team1Wins > team2Wins) headline = `${t1} lead ${team1Wins}-${team2Wins} in ${total}-match series`;
    else if (team2Wins > team1Wins) headline = `${t2} lead ${team2Wins}-${team1Wins} in ${total}-match series`;
    else headline = `Series level ${team1Wins}-${team2Wins} in ${total}-match series`;
  }

  // Handle early clinch where remaining cannot catch up (e.g. due to ties/NR)
  if (!winner && remaining > 0) {
    if (team1Wins > t2Max) {
      winner = t1;
      status = 'WON';
    } else if (team2Wins > t1Max) {
      winner = t2;
      status = 'WON';
    }
  }

  const isWhitewash =
    remaining === 0 &&
    noResults === 0 &&
    ties === 0 &&
    ((team1Wins === total && team2Wins === 0) || (team2Wins === total && team1Wins === 0));

  const isComeback = Boolean(winner && trailingTeamBeforeWin !== null);

  if (status === 'WON' && winner) {
    const winScore = winner === t1 ? `${team1Wins}-${team2Wins}` : `${team2Wins}-${team1Wins}`;
    if (isWhitewash) headline = `${winner} won series ${winScore} (Whitewash!)`;
    else if (remaining > 0) headline = `${winner} clinched series ${winScore} (${remaining} left)`;
    else if (isComeback) headline = `${winner} won series ${winScore} (Comeback!)`;
    else headline = `${winner} won series ${winScore}`;
  }

  return {
    team1Wins,
    team2Wins,
    ties,
    noResults,
    completedCount,
    remaining,
    neededToWin,
    status,
    winner,
    headline,
    clinchMatchNo,
    isDeadRubberNext: status === 'WON' && remaining > 0,
    isWhitewash,
    isComeback,
    matchLabels,
  };
}

export interface SeriesPlayerAggregate {
  playerName: string;
  teamName: string;
  matches: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  dismissals: number;
  highestScore: number;
  highestScoreMatchId: string | null;
  fifties: number;
  hundreds: number;
  wickets: number;
  runsConceded: number;
  ballsBowled: number;
  maidens: number;
  bestWickets: number;
  bestRunsConceded: number;
  bestFiguresMatchId: string | null;
  fiveFors: number;
  catches: number;
  runOuts: number;
  stumpings: number;
  potmCount: number;
  average: number;
  strikeRate: number;
  economy: number;
  mvpPoints: number;
  mvpBreakdown: {
    runs: number;
    fours: number;
    sixes: number;
    wickets: number;
    maidens: number;
    catches: number;
    runOuts: number;
    stumpings: number;
    potm: number;
    fifties: number;
    hundreds: number;
    fiveFors: number;
  };
}

export function computeSeriesStats(matches: SeriesMatchInput[]) {
  const byPlayer = new Map<string, SeriesPlayerAggregate>();

  for (const m of matches) {
    const pStats = m.playerStats || {};
    for (const [rawName, s] of Object.entries(pStats)) {
      const name = rawName.trim();
      if (!name) continue;
      let agg = byPlayer.get(name);
      if (!agg) {
        agg = {
          playerName: name,
          teamName: s.teamName || '',
          matches: 0,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          dismissals: 0,
          highestScore: 0,
          highestScoreMatchId: null,
          fifties: 0,
          hundreds: 0,
          wickets: 0,
          runsConceded: 0,
          ballsBowled: 0,
          maidens: 0,
          bestWickets: 0,
          bestRunsConceded: 999,
          bestFiguresMatchId: null,
          fiveFors: 0,
          catches: 0,
          runOuts: 0,
          stumpings: 0,
          potmCount: 0,
          average: 0,
          strikeRate: 0,
          economy: 0,
          mvpPoints: 0,
          mvpBreakdown: {
            runs: 0,
            fours: 0,
            sixes: 0,
            wickets: 0,
            maidens: 0,
            catches: 0,
            runOuts: 0,
            stumpings: 0,
            potm: 0,
            fifties: 0,
            hundreds: 0,
            fiveFors: 0,
          },
        };
        byPlayer.set(name, agg);
      }

      agg.matches += 1;
      if (!agg.teamName && s.teamName) agg.teamName = s.teamName;
      const r = Number(s.runs || 0);
      const b = Number(s.balls || 0);
      const w = Number(s.wickets || 0);
      const rc = Number(s.runsConceded || 0);
      const bb = Number(s.ballsBowled || 0);

      agg.runs += r;
      agg.balls += b;
      agg.fours += Number(s.fours || 0);
      agg.sixes += Number(s.sixes || 0);
      agg.dismissals += Number(s.dismissals || 0);
      if (r >= agg.highestScore) {
        if (r > agg.highestScore || !agg.highestScoreMatchId) {
          agg.highestScore = r;
          agg.highestScoreMatchId = m.id;
        }
      }
      if (r >= 100) agg.hundreds += 1;
      else if (r >= 50) agg.fifties += 1;

      agg.wickets += w;
      agg.runsConceded += rc;
      agg.ballsBowled += bb;
      agg.maidens += Number(s.maidens || 0);
      if (w >= 5) agg.fiveFors += 1;
      if (
        w > agg.bestWickets ||
        (w === agg.bestWickets && w > 0 && rc < agg.bestRunsConceded)
      ) {
        agg.bestWickets = w;
        agg.bestRunsConceded = rc;
        agg.bestFiguresMatchId = m.id;
      }

      agg.catches += Number(s.catches || 0);
      agg.runOuts += Number(s.runOuts || 0);
      agg.stumpings += Number(s.stumpings || 0);
      if (s.isPotm) agg.potmCount += 1;
    }
  }

  const rows = Array.from(byPlayer.values()).map((p) => {
    p.average = p.dismissals > 0 ? Number((p.runs / p.dismissals).toFixed(2)) : p.runs;
    p.strikeRate = p.balls > 0 ? Number(((p.runs / p.balls) * 100).toFixed(1)) : 0;
    p.economy = p.ballsBowled > 0 ? Number((p.runsConceded / (p.ballsBowled / 6)).toFixed(2)) : 0;
    p.mvpBreakdown = {
      runs: p.runs * 1,
      fours: p.fours * 1,
      sixes: p.sixes * 2,
      wickets: p.wickets * 20,
      maidens: p.maidens * 5,
      catches: p.catches * 8,
      runOuts: p.runOuts * 8,
      stumpings: p.stumpings * 10,
      potm: p.potmCount * 25,
      fifties: p.fifties * 10,
      hundreds: p.hundreds * 25,
      fiveFors: p.fiveFors * 25,
    };
    p.mvpPoints = Object.values(p.mvpBreakdown).reduce((a, b) => a + b, 0);
    return p;
  });

  const mostRuns = [...rows].sort((a, b) => b.runs - a.runs || b.strikeRate - a.strikeRate)[0] || null;
  const bestScore =
    [...rows].sort((a, b) => b.highestScore - a.highestScore || b.strikeRate - a.strikeRate)[0] || null;
  const mostWickets =
    [...rows].filter((p) => p.wickets > 0).sort((a, b) => b.wickets - a.wickets || a.economy - b.economy)[0] || null;
  const bestBowlingFigures =
    [...rows]
      .filter((p) => p.bestWickets > 0)
      .sort((a, b) => b.bestWickets - a.bestWickets || a.bestRunsConceded - b.bestRunsConceded)[0] || null;
  const mostSixes = [...rows].filter((p) => p.sixes > 0).sort((a, b) => b.sixes - a.sixes)[0] || null;
  const mostFours = [...rows].filter((p) => p.fours > 0).sort((a, b) => b.fours - a.fours)[0] || null;

  return {
    mostRuns,
    bestScore,
    mostWickets,
    bestBowlingFigures,
    mostSixes,
    mostFours,
    playerRows: rows.sort((a, b) => b.mvpPoints - a.mvpPoints),
  };
}

export function computePlayerOfSeries(matches: SeriesMatchInput[]) {
  const { playerRows } = computeSeriesStats(matches);
  const winner = playerRows[0] || null;
  if (!winner) return null;
  return {
    playerName: winner.playerName,
    teamName: winner.teamName,
    mvpPoints: winner.mvpPoints,
    breakdown: winner.mvpBreakdown,
    runnerUp: playerRows[1] ? { playerName: playerRows[1].playerName, mvpPoints: playerRows[1].mvpPoints } : null,
  };
}
