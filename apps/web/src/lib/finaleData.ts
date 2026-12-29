export interface FinalePointRow {
  label: string;
  calc: string;
  pts: number;
}

export interface FinaleSection {
  title: string;
  rows: [string, string][];
}

export interface FinaleData {
  sportKey: string;
  accent: string;
  accent2: string;
  kicker: string;
  winner: string;
  tamil: string;
  result: string;
  margin: string;
  mvpName: string;
  initials: string;
  mvpPhotoUrl?: string | null;
  mvpMeta: string;
  mvpHeadline: string;
  formulaVersion?: string;
  resultStatus?: string;
  points: FinalePointRow[];
  sections: FinaleSection[];
  confetti: string[];
}

/**
 * Fixed owner anchors: 1 run = 1 pt, 1 wicket = 10 pts.
 * Bonus values below are a PROPOSAL pending owner approval at the Phase 4 gate.
 */
export const MVP_FORMULA_VERSION_PROPOSAL = 'mvp_formula_v1_proposal';

export const MVP_BONUS_TABLE_PROPOSAL = {
  run: 1, // FIXED owner anchor
  wicket: 10, // FIXED owner anchor
  four: 1, // proposal
  six: 2, // proposal
  fifty: 10, // proposal
  hundred: 25, // proposal
  catchOrStumping: 5, // proposal
  directRunOut: 8, // proposal
  maiden: 5, // proposal
  fiveWicketHaul: 25, // proposal
  hatTrick: 20, // proposal
  duckPenalty: -5, // proposal
  playerOfMatch: 10, // proposal
} as const;

export interface CricketMvpStatsInput {
  runs?: number;
  balls?: number;
  fours?: number;
  sixes?: number;
  wickets?: number;
  catches?: number;
  stumpings?: number;
  directRunOuts?: number;
  maidens?: number;
  hasHatTrick?: boolean;
  isOutForZero?: boolean;
  isPlayerOfMatch?: boolean;
}

export function computeCricketMvpPoints(
  stats: CricketMvpStatsInput,
  bonuses = MVP_BONUS_TABLE_PROPOSAL
): { formulaVersion: string; lines: FinalePointRow[]; total: number } {
  const lines: FinalePointRow[] = [];
  const runs = Math.max(0, Number(stats.runs || 0));
  const fours = Math.max(0, Number(stats.fours || 0));
  const sixes = Math.max(0, Number(stats.sixes || 0));
  const wickets = Math.max(0, Number(stats.wickets || 0));
  const catchesAndStumps = Math.max(0, Number(stats.catches || 0) + Number(stats.stumpings || 0));
  const directRunOuts = Math.max(0, Number(stats.directRunOuts || 0));
  const maidens = Math.max(0, Number(stats.maidens || 0));

  if (runs > 0) lines.push({ label: 'Runs', calc: `${runs} runs × ${bonuses.run}`, pts: runs * bonuses.run });
  if (fours > 0) lines.push({ label: 'Fours', calc: `${fours} fours × ${bonuses.four}`, pts: fours * bonuses.four });
  if (sixes > 0) lines.push({ label: 'Sixes', calc: `${sixes} sixes × ${bonuses.six}`, pts: sixes * bonuses.six });
  if (runs >= 100) lines.push({ label: 'Century bonus', calc: '100+ runs', pts: bonuses.hundred });
  else if (runs >= 50) lines.push({ label: 'Fifty bonus', calc: '50+ runs', pts: bonuses.fifty });
  if (wickets > 0) lines.push({ label: 'Wickets', calc: `${wickets} wickets × ${bonuses.wicket}`, pts: wickets * bonuses.wicket });
  if (wickets >= 5) lines.push({ label: '5-wicket haul', calc: '5+ wickets', pts: bonuses.fiveWicketHaul });
  if (stats.hasHatTrick) lines.push({ label: 'Hat-trick', calc: '3 in 3', pts: bonuses.hatTrick });
  if (maidens > 0) lines.push({ label: 'Maidens', calc: `${maidens} × ${bonuses.maiden}`, pts: maidens * bonuses.maiden });
  if (catchesAndStumps > 0) lines.push({ label: 'Catches / Stumpings', calc: `${catchesAndStumps} × ${bonuses.catchOrStumping}`, pts: catchesAndStumps * bonuses.catchOrStumping });
  if (directRunOuts > 0) lines.push({ label: 'Direct run-outs', calc: `${directRunOuts} × ${bonuses.directRunOut}`, pts: directRunOuts * bonuses.directRunOut });
  if (stats.isOutForZero && runs === 0) lines.push({ label: 'Duck penalty', calc: 'Out for 0', pts: bonuses.duckPenalty });
  if (stats.isPlayerOfMatch) lines.push({ label: 'Player of the Match', calc: 'Match award', pts: bonuses.playerOfMatch });

  const total = lines.reduce((sum, l) => sum + l.pts, 0);
  return { formulaVersion: MVP_FORMULA_VERSION_PROPOSAL, lines, total };
}

export function finaleTotal(d: FinaleData): number {
  return d.points.reduce((sum, p) => sum + p.pts, 0);
}

function getInitials(name: string): string {
  const parts = String(name || 'SG').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
  return (parts[0] || 'SG').slice(0, 2).toUpperCase();
}

export const FINALE_DEMO_BY_SPORT: Record<string, FinaleData> = {
  cricket: {
    sportKey: 'cricket', accent: '#ffd60a', accent2: '#ff8a00', kicker: 'Match result',
    winner: 'CSK WIN!', tamil: 'வெற்றி!',
    result: 'CSK 186/4 (20 ov) beat RCB 172/8 (20 ov)', margin: 'CSK won by 14 runs',
    mvpName: 'R. Jadeja', initials: 'RJ', mvpMeta: 'CSK • All-rounder',
    mvpHeadline: '48* (24) with the bat • 3/28 with the ball',
    points: [
      { label: 'Batting', calc: '48 runs × 1', pts: 48 },
      { label: 'Bowling', calc: '3 wickets × 10', pts: 30 },
    ],
    sections: [
      { title: 'CSK 186/4 (20 ov)', rows: [['R. Gaikwad', '68 • 42b • 7×4 3×6'], ['R. Jadeja', '48* • 24b • 4×4 2×6'], ['S. Dube', '36 • 20b • 2×4 3×6']] },
      { title: 'RCB 172/8 (20 ov)', rows: [['V. Kohli', '74 • 48b • 8×4 2×6'], ['G. Maxwell', '41 • 22b • 3×4 3×6']] },
      { title: 'Best bowling', rows: [['R. Jadeja (CSK)', '3/28 • 4 ov'], ['M. Siraj (RCB)', '2/31 • 4 ov']] },
    ],
    confetti: ['#ffd60a', '#ffffff', '#22d3ee', '#ff8a00'],
  },
  kabaddi: {
    sportKey: 'kabaddi', accent: '#ffb300', accent2: '#ff8a00', kicker: 'Match result',
    winner: 'CHE WIN!', tamil: 'வெற்றி!',
    result: 'CHE 35 beat PAT 24', margin: 'CHE won by 11 points',
    mvpName: 'A. Karthik', initials: 'AK', mvpMeta: 'CHE • Raider',
    mvpHeadline: '14 raid points • 2 super raids',
    points: [
      { label: 'Raid points', calc: '14 raid points', pts: 14 },
      { label: 'Super raids', calc: '2 super raids × 5', pts: 10 },
      { label: 'Bonus points', calc: '3 bonus points', pts: 3 },
    ],
    sections: [
      { title: 'CHE 35', rows: [['A. Karthik', '14 raid pts'], ['M. Deepak', '6 tackle pts']] },
      { title: 'PAT 24', rows: [['Top raider', '9 raid pts'], ['Top defender', '4 tackle pts']] },
      { title: 'Key moments', rows: [['Super Raid', 'A. Karthik • 4 pts'], ['All Out', 'CHE • +3 bonus']] },
    ],
    confetti: ['#ffb300', '#ffd60a', '#ffffff', '#ff8a00'],
  },
  football: {
    sportKey: 'football', accent: '#00e5a0', accent2: '#22d3ee', kicker: 'Full time',
    winner: 'CFC WIN!', tamil: 'வெற்றி!',
    result: 'CFC 3 beat KBFC 1', margin: 'Hat-trick hero seals the win',
    mvpName: 'V. Rahul', initials: 'VR', mvpMeta: 'CFC • Striker',
    mvpHeadline: 'Hat-trick • 1 assist',
    points: [
      { label: 'Goals', calc: '3 goals × 25', pts: 75 },
      { label: 'Assists', calc: '1 assist × 10', pts: 10 },
    ],
    sections: [
      { title: 'CFC 3', rows: [['V. Rahul', "23' • 56' • 78'"]] },
      { title: 'KBFC 1', rows: [['KBFC goal', "64'"]] },
      { title: 'Key moments', rows: [['Penalty saved', "S. Vishal • 89'"], ['Hat-trick goal', "V. Rahul • 78'"]] },
    ],
    confetti: ['#00e5a0', '#22d3ee', '#ffffff', '#ffd60a'],
  },
  badminton: {
    sportKey: 'badminton', accent: '#22d3ee', accent2: '#00e5a0', kicker: 'Match result',
    winner: 'ARJ WIN!', tamil: 'வெற்றி!',
    result: 'K. Arjun beat VIK 2–1', margin: 'Comeback win after losing game 2',
    mvpName: 'K. Arjun', initials: 'KA', mvpMeta: 'Singles • Champion',
    mvpHeadline: 'Won 2–1 • 14 smash winners',
    points: [
      { label: 'Games won', calc: '2 games × 20', pts: 40 },
      { label: 'Smash winners', calc: '14 winners × 2', pts: 28 },
    ],
    sections: [
      { title: 'Game scores', rows: [['Game 1', '21–19'], ['Game 2', '18–21'], ['Game 3', '21–19']] },
      { title: 'Top stats', rows: [['Fastest smash', '312 km/h'], ['Smash winners', '14']] },
    ],
    confetti: ['#22d3ee', '#ffffff', '#00e5a0', '#ffd60a'],
  },
  volleyball: {
    sportKey: 'volleyball', accent: '#a78bfa', accent2: '#22d3ee', kicker: 'Match result',
    winner: 'CHE WIN!', tamil: 'வெற்றி!',
    result: 'CHE beat HYD 3–1 in sets', margin: 'CHE close it out in set 4',
    mvpName: 'R. Naveen', initials: 'RN', mvpMeta: 'CHE • Spiker',
    mvpHeadline: '18 spike points • 4 aces • 3 blocks',
    points: [
      { label: 'Spike points', calc: '18 spike points', pts: 18 },
      { label: 'Aces', calc: '4 aces × 3', pts: 12 },
      { label: 'Blocks', calc: '3 blocks × 4', pts: 12 },
    ],
    sections: [
      { title: 'Set scores', rows: [['Set 1', '25–21'], ['Set 2', '23–25'], ['Set 3', '25–18'], ['Set 4', '25–20']] },
      { title: 'Top performers', rows: [['R. Naveen', '18 spike pts'], ['D. Surya', '5 blocks']] },
    ],
    confetti: ['#a78bfa', '#22d3ee', '#ffffff', '#ffd60a'],
  },
  basketball: {
    sportKey: 'basketball', accent: '#ff8a00', accent2: '#ff5a2e', kicker: 'Full time',
    winner: 'CHE WIN!', tamil: 'வெற்றி!',
    result: 'CHE 72 beat MUM 71', margin: 'Buzzer beater wins it at the death',
    mvpName: 'J. Prince', initials: 'JP', mvpMeta: 'CHE • Guard',
    mvpHeadline: '28 points • 9 rebounds • 7 assists',
    points: [
      { label: 'Points scored', calc: '28 points', pts: 28 },
      { label: 'Rebounds', calc: '9 rebounds × 2', pts: 18 },
      { label: 'Assists', calc: '7 assists × 3', pts: 21 },
    ],
    sections: [
      { title: 'CHE 72', rows: [['J. Prince', '28 pts • 9 reb • 7 ast']] },
      { title: 'MUM 71', rows: [['Top scorer', '24 pts']] },
      { title: 'Key moment', rows: [['Buzzer beater', 'J. Prince • Q4']] },
    ],
    confetti: ['#ff8a00', '#ff5a2e', '#ffffff', '#ffd60a'],
  },
  tennis: {
    sportKey: 'tennis', accent: '#a3e635', accent2: '#00e5a0', kicker: 'Match result',
    winner: 'PRI WIN!', tamil: 'வெற்றி!',
    result: 'A. Priya beat ANK 6–4, 6–4', margin: 'Straight-sets champion',
    mvpName: 'A. Priya', initials: 'AP', mvpMeta: 'Singles • Champion',
    mvpHeadline: '8 aces • 24 winners • 4 breaks',
    points: [
      { label: 'Aces', calc: '8 aces × 3', pts: 24 },
      { label: 'Winners', calc: '24 winners', pts: 24 },
      { label: 'Breaks of serve', calc: '4 breaks × 5', pts: 20 },
    ],
    sections: [
      { title: 'Set scores', rows: [['Set 1', '6–4'], ['Set 2', '6–4']] },
      { title: 'Top stats', rows: [['Aces', '8'], ['Winners', '24'], ['Breaks', '4']] },
    ],
    confetti: ['#a3e635', '#ffffff', '#00e5a0', '#ffd60a'],
  },
  tabletennis: {
    sportKey: 'tabletennis', accent: '#f472b6', accent2: '#a78bfa', kicker: 'Match result',
    winner: 'SAT WIN!', tamil: 'வெற்றி!',
    result: 'K. Sathya beat HAR 4–2', margin: 'Title sealed in game 6',
    mvpName: 'K. Sathya', initials: 'KS', mvpMeta: 'Singles • Champion',
    mvpHeadline: 'Won 4–2 • 12 smash winners',
    points: [
      { label: 'Games won', calc: '4 games × 15', pts: 60 },
      { label: 'Smash winners', calc: '12 winners × 2', pts: 24 },
    ],
    sections: [
      { title: 'Game scores', rows: [['Game 1', '11–8'], ['Game 2', '9–11'], ['Game 3', '11–7'], ['Game 4', '8–11'], ['Game 5', '11–9'], ['Game 6', '11–6']] },
    ],
    confetti: ['#f472b6', '#ffffff', '#a78bfa', '#ffd60a'],
  },
  hockey: {
    sportKey: 'hockey', accent: '#38bdf8', accent2: '#00e5a0', kicker: 'Full time',
    winner: 'CHE WIN!', tamil: 'வெற்றி!',
    result: 'CHE 3 beat MUM 1', margin: 'Hat-trick hero seals the win',
    mvpName: 'R. Manpreet', initials: 'RM', mvpMeta: 'CHE • Forward',
    mvpHeadline: 'Hat-trick • 1 assist',
    points: [
      { label: 'Goals', calc: '3 goals × 25', pts: 75 },
      { label: 'Assists', calc: '1 assist × 10', pts: 10 },
    ],
    sections: [
      { title: 'CHE 3', rows: [['R. Manpreet', '3 goals']] },
      { title: 'MUM 1', rows: [['MUM goal', 'Q2']] },
      { title: 'Key moment', rows: [['Penalty saved', 'P. Sreejesh • Q4']] },
    ],
    confetti: ['#38bdf8', '#00e5a0', '#ffffff', '#ffd60a'],
  },
  athletics: {
    sportKey: 'athletics', accent: '#facc15', accent2: '#ff8a00', kicker: 'Final result',
    winner: 'GOLD!', tamil: 'தங்கம்!',
    result: 'M. Anitha wins the 100m final', margin: 'Gold medal with a national record',
    mvpName: 'M. Anitha', initials: 'MA', mvpMeta: '100m • Lane 4',
    mvpHeadline: 'Gold medal • National record',
    points: [
      { label: 'Gold medal', calc: 'Gold medal', pts: 50 },
      { label: 'National record', calc: 'Record bonus', pts: 30 },
      { label: 'Photo-finish win', calc: 'Finish bonus', pts: 10 },
    ],
    sections: [
      { title: '100m final', rows: [['Position', '1st • Gold'], ['Athlete', 'M. Anitha'], ['Lane', '4'], ['Record', 'National record']] },
    ],
    confetti: ['#facc15', '#ffffff', '#ff8a00', '#00e5a0'],
  },
  swimming: {
    sportKey: 'swimming', accent: '#22d3ee', accent2: '#2563eb', kicker: 'Final result',
    winner: 'GOLD!', tamil: 'தங்கம்!',
    result: 'D. Srihari wins the 100m freestyle', margin: 'Gold medal with a national record',
    mvpName: 'D. Srihari', initials: 'DS', mvpMeta: '100m freestyle • Lane 5',
    mvpHeadline: 'Gold medal • National record',
    points: [
      { label: 'Gold medal', calc: 'Gold medal', pts: 50 },
      { label: 'National record', calc: 'Record bonus', pts: 30 },
      { label: 'Final-touch win', calc: 'Finish bonus', pts: 10 },
    ],
    sections: [
      { title: '100m freestyle final', rows: [['Position', '1st • Gold'], ['Swimmer', 'D. Srihari'], ['Lane', '5'], ['Record', 'National record']] },
    ],
    confetti: ['#22d3ee', '#ffffff', '#2563eb', '#ffd60a'],
  },
  chess: {
    sportKey: 'chess', accent: '#ffd60a', accent2: '#e7e5e4', kicker: 'Match result',
    winner: 'ARA WINS!', tamil: 'வெற்றி!',
    result: 'G. Aravind beat PRA 1–0', margin: 'Checkmate in 34 moves',
    mvpName: 'G. Aravind', initials: 'GA', mvpMeta: 'Round 6 • Winner',
    mvpHeadline: 'Checkmate • 2 brilliant moves',
    points: [
      { label: 'Checkmate win', calc: 'Win points', pts: 50 },
      { label: 'Brilliant moves', calc: '2 moves × 15', pts: 30 },
    ],
    sections: [
      { title: 'Game summary', rows: [['Result', '1–0'], ['Moves', '34'], ['Finish', 'Checkmate'], ['Brilliant moves', '2 • !!']] },
    ],
    confetti: ['#ffd60a', '#ffffff', '#e7e5e4', '#a78bfa'],
  },
};

const SPORT_PALETTE: Record<string, { accent: string; accent2: string; confetti: string[] }> = {
  cricket: { accent: '#ffd60a', accent2: '#ff8a00', confetti: ['#ffd60a', '#ffffff', '#22d3ee', '#ff8a00'] },
  kabaddi: { accent: '#ffb300', accent2: '#ff8a00', confetti: ['#ffb300', '#ffd60a', '#ffffff', '#ff8a00'] },
  football: { accent: '#00e5a0', accent2: '#22d3ee', confetti: ['#00e5a0', '#22d3ee', '#ffffff', '#ffd60a'] },
  badminton: { accent: '#22d3ee', accent2: '#00e5a0', confetti: ['#22d3ee', '#ffffff', '#00e5a0', '#ffd60a'] },
  volleyball: { accent: '#a78bfa', accent2: '#22d3ee', confetti: ['#a78bfa', '#22d3ee', '#ffffff', '#ffd60a'] },
  basketball: { accent: '#ff8a00', accent2: '#ff5a2e', confetti: ['#ff8a00', '#ff5a2e', '#ffffff', '#ffd60a'] },
  tennis: { accent: '#a3e635', accent2: '#00e5a0', confetti: ['#a3e635', '#ffffff', '#00e5a0', '#ffd60a'] },
  tabletennis: { accent: '#f472b6', accent2: '#a78bfa', confetti: ['#f472b6', '#ffffff', '#a78bfa', '#ffd60a'] },
  hockey: { accent: '#38bdf8', accent2: '#00e5a0', confetti: ['#38bdf8', '#00e5a0', '#ffffff', '#ffd60a'] },
  athletics: { accent: '#facc15', accent2: '#ff8a00', confetti: ['#facc15', '#ffffff', '#ff8a00', '#00e5a0'] },
  swimming: { accent: '#22d3ee', accent2: '#2563eb', confetti: ['#22d3ee', '#ffffff', '#2563eb', '#ffd60a'] },
  chess: { accent: '#ffd60a', accent2: '#e7e5e4', confetti: ['#ffd60a', '#ffffff', '#e7e5e4', '#a78bfa'] },
};

function normalizeSportKey(sport?: string): string {
  const s = String(sport || 'cricket').toLowerCase();
  if (s.includes('kabaddi')) return 'kabaddi';
  if (s.includes('football') || s.includes('soccer')) return 'football';
  if (s.includes('badminton')) return 'badminton';
  if (s.includes('volley')) return 'volleyball';
  if (s.includes('basket')) return 'basketball';
  if (s.includes('table')) return 'tabletennis';
  if (s.includes('tennis')) return 'tennis';
  if (s.includes('hockey')) return 'hockey';
  if (s.includes('athletic')) return 'athletics';
  if (s.includes('swim')) return 'swimming';
  if (s.includes('chess')) return 'chess';
  return 'cricket';
}

/**
 * Builds live FinaleData directly from any completed Sports Ghuru match object
 * across all 12 sports, using transparent mvp_formula_v1 calculations (1 run = 1 pt, 1 wicket = 10 pts).
 */
export function buildFinaleDataFromMatch(match: any): FinaleData {
  const sportKey = normalizeSportKey(match?.sport);
  const pal = SPORT_PALETTE[sportKey] || SPORT_PALETTE.cricket;
  const t1 = String(match?.team1Name || 'Team 1');
  const t2 = String(match?.team2Name || 'Team 2');
  const t1s = String(match?.team1Short || t1.slice(0, 3).toUpperCase());
  const t2s = String(match?.team2Short || t2.slice(0, 3).toUpperCase());
  const winnerName = match?.winnerName ? String(match.winnerName) : null;
  const winnerShort = winnerName === t1 ? t1s : winnerName === t2 ? t2s : winnerName || '';
  const winnerWord = winnerName
    ? `${winnerShort.length <= 5 ? winnerShort : winnerName.split(' ')[0]} WIN!`
    : 'MATCH DRAW!';

  const activeEvents = (match?.events || []).filter((e: any) => !e.isReverted);

  // Cricket: exact mvp_formula_v1 (1 run = 1 pt, 1 wicket = 10 pts) + full scorecard cards
  if (sportKey === 'cricket' && Array.isArray(match?.state?.innings) && match.state.innings.length > 0) {
    const innings = match.state.innings;
    const statsByPlayer = new Map<string, { runs: number; wickets: number; team: string; balls: number; fours: number; sixes: number; runsConceded: number; overs: string }>();

    const sections: FinaleSection[] = [];
    for (const inn of innings.slice(0, 2)) {
      const bTeam = inn.battingTeam || t1;
      const bShort = bTeam === t1 ? t1s : t2s;
      const topBat = [...(inn.battingCard || [])]
        .sort((a: any, b: any) => Number(b.runs || 0) - Number(a.runs || 0))
        .slice(0, 3);
      sections.push({
        title: `${bShort} ${inn.runs ?? 0}/${inn.wickets ?? 0} (${inn.oversDisplay ?? '0.0'} ov)`,
        rows: topBat.map((p: any) => [
          String(p.playerName || 'Batter'),
          `${p.runs ?? 0}${p.isOut ? '' : '*'} • ${p.balls ?? 0}b • ${p.fours ?? 0}×4 ${p.sixes ?? 0}×6`,
        ]),
      });
      for (const b of inn.battingCard || []) {
        const name = String(b.playerName || '');
        if (!name) continue;
        const cur = statsByPlayer.get(name) || { runs: 0, wickets: 0, team: bShort, balls: 0, fours: 0, sixes: 0, runsConceded: 0, overs: '' };
        cur.runs += Number(b.runs || 0);
        cur.balls += Number(b.balls || 0);
        cur.fours += Number(b.fours || 0);
        cur.sixes += Number(b.sixes || 0);
        statsByPlayer.set(name, cur);
      }
      for (const bw of inn.bowlingCard || []) {
        const name = String(bw.playerName || '');
        if (!name) continue;
        const bwTeam = inn.bowlingTeam === t1 ? t1s : t2s;
        const cur = statsByPlayer.get(name) || { runs: 0, wickets: 0, team: bwTeam, balls: 0, fours: 0, sixes: 0, runsConceded: 0, overs: '' };
        cur.wickets += Number(bw.wickets || 0);
        cur.runsConceded += Number(bw.runsConceded || 0);
        cur.overs = String(bw.overs || '');
        statsByPlayer.set(name, cur);
      }
    }

    const bestBowlers = Array.from(statsByPlayer.entries())
      .filter(([, s]) => s.wickets > 0 || s.overs)
      .sort((a, b) => b[1].wickets - a[1].wickets || a[1].runsConceded - b[1].runsConceded)
      .slice(0, 2);
    if (bestBowlers.length > 0) {
      sections.push({
        title: 'Best bowling',
        rows: bestBowlers.map(([name, s]) => [`${name} (${s.team})`, `${s.wickets}/${s.runsConceded} • ${s.overs || '0'} ov`]),
      });
    }

    // Rank MVP with exact owner anchor: 1 run = 1 pt, 1 wicket = 10 pts
    const ranked = Array.from(statsByPlayer.entries())
      .map(([name, s]) => ({
        name,
        ...s,
        pts: s.runs * 1 + s.wickets * 10,
      }))
      .sort((a, b) => b.pts - a.pts || b.wickets - a.wickets || b.runs - a.runs);
    const mvp = ranked[0] || { name: winnerName || t1, team: winnerShort || t1s, runs: 0, wickets: 0, balls: 0, runsConceded: 0, pts: 0 };

    const points: FinalePointRow[] = [];
    if (mvp.runs > 0) points.push({ label: 'Batting', calc: `${mvp.runs} runs × 1`, pts: mvp.runs });
    if (mvp.wickets > 0) points.push({ label: 'Bowling', calc: `${mvp.wickets} wickets × 10`, pts: mvp.wickets * 10 });
    if (points.length === 0) points.push({ label: 'Match impact', calc: 'Official MVP', pts: 10 });

    const headlineParts: string[] = [];
    if (mvp.runs > 0) headlineParts.push(`${mvp.runs} (${mvp.balls}) with the bat`);
    if (mvp.wickets > 0) headlineParts.push(`${mvp.wickets}/${mvp.runsConceded} with the ball`);

    const summaryLine = innings
      .slice(0, 2)
      .map((inn: any) => `${inn.battingTeam === t1 ? t1s : t2s} ${inn.runs ?? 0}/${inn.wickets ?? 0} (${inn.oversDisplay ?? '0.0'} ov)`)
      .join(' vs ');

    return {
      sportKey,
      ...pal,
      kicker: 'Match result',
      winner: winnerWord.toUpperCase(),
      tamil: winnerName ? 'வெற்றி!' : 'சமன்!',
      result: summaryLine || String(match?.resultSummary || `${t1} vs ${t2}`),
      margin: String(match?.resultSummary || 'Official match completed'),
      mvpName: mvp.name,
      initials: getInitials(mvp.name),
      mvpMeta: `${mvp.team} • ${match.sport || 'Cricket'}`,
      mvpHeadline: headlineParts.join(' • ') || 'Player of the Match',
      points,
      sections,
    };
  }

  // All other 11 sports: aggregate impact from activeEvents + state scores
  const actorMap = new Map<string, { score: number; actions: number; unit: string; mult: number }>();
  for (const ev of activeEvents) {
    const actor = String(ev.actorName || '').trim();
    if (!actor || actor === t1 || actor === t2) continue;
    const evType = String(ev.eventType || '').toUpperCase();
    const isGoal = evType.includes('GOAL');
    const isAce = evType === 'ACE';
    const isWick = Boolean(ev.payload?.isWicket);
    const val = Math.max(1, Number(ev.value || 1));
    const cur = actorMap.get(actor) || {
      score: 0,
      actions: 0,
      unit: isGoal ? 'goals' : isAce ? 'aces' : isWick ? 'wickets' : 'points',
      mult: isGoal ? 25 : isAce ? 3 : isWick ? 10 : 1,
    };
    const gain = isGoal ? 25 : isAce ? 3 : isWick ? 10 : val;
    cur.score += gain;
    cur.actions += isGoal || isAce || isWick ? 1 : val;
    actorMap.set(actor, cur);
  }

  const sorted = Array.from(actorMap.entries()).sort((a, b) => b[1].score - a[1].score);
  const top = sorted[0];
  const mvpName = top?.[0] || winnerName || t1;
  const topStat = top?.[1];

  const t1Score = match?.state?.team1Score ?? match?.state?.team1Total ?? match?.team1Score ?? 0;
  const t2Score = match?.state?.team2Score ?? match?.state?.team2Total ?? match?.team2Score ?? 0;

  return {
    sportKey,
    ...pal,
    kicker: sportKey === 'football' || sportKey === 'basketball' || sportKey === 'hockey' ? 'Full time' : 'Match result',
    winner: winnerWord.toUpperCase(),
    tamil: winnerName ? 'வெற்றி!' : 'சமன்!',
    result: `${t1s} ${t1Score} — ${t2Score} ${t2s}`,
    margin: String(match?.resultSummary || (winnerName ? `${winnerName} wins` : 'Official result completed')),
    mvpName,
    initials: getInitials(mvpName),
    mvpMeta: `${winnerShort || t1s} • ${match?.sport || 'Match'}`,
    mvpHeadline: topStat ? `${topStat.actions} ${topStat.unit} • Match standout` : 'Player of the Match',
    points: topStat
      ? [{ label: topStat.unit.charAt(0).toUpperCase() + topStat.unit.slice(1), calc: `${topStat.actions} × ${topStat.mult}`, pts: topStat.score }]
      : [{ label: 'Match impact', calc: 'Official MVP', pts: 10 }],
    sections: [
      {
        title: `${t1s} vs ${t2s} — Summary`,
        rows: [
          [t1, String(t1Score)],
          [t2, String(t2Score)],
        ],
      },
      ...(sorted.length > 0
        ? [{
            title: 'Top performers',
            rows: sorted.slice(0, 3).map(([name, s]): [string, string] => [name, `${s.score} MVP pts`]),
          }]
        : []),
    ],
  };
}
