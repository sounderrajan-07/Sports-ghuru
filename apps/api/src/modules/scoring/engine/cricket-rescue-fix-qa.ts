import assert from 'assert';
import {
  computeOversLockState,
  computePlayerOfSeries,
  computeSeriesState,
  computeSeriesStats,
  formatCricketSituation,
  formatDateDMY,
  formatDismissalText,
  humanEventLabel,
  humanMatchStatus,
  recommendMaxOversPerBowler,
  validateCustomOvers,
} from '@sports-ghuru/shared';
import { CricketRuleEngine } from './cricket.engine.js';
import { LineupPlayerInput, MatchEngineContext } from './types.js';

const engine = new CricketRuleEngine();

function makeXI(prefix: string, overrideNames?: string[]): LineupPlayerInput[] {
  return Array.from({ length: 11 }).map((_, idx) => ({
    playerName: overrideNames?.[idx] || `${prefix} Player ${idx + 1}`,
    jerseyNumber: idx + 1,
    role: idx === 0 ? 'Wicketkeeper-Batter' : idx < 6 ? 'Batter' : 'Fast Bowler',
    isCaptain: idx === 0,
    isViceCaptain: idx === 1,
    isWicketkeeper: idx === 0,
    lineupStatus: 'STARTING',
    eligibilityStatus: 'ELIGIBLE',
  }));
}

function makeCtx(overrides: Partial<MatchEngineContext> = {}): MatchEngineContext {
  const rules = engine.getDefaultRules('T20', 'OFFICIAL');
  return {
    matchId: 'rescue-qa-1',
    sport: 'Cricket',
    format: 'T20',
    status: 'LIVE',
    team1Name: 'CSK',
    team2Name: 'RCB',
    rulesConfig: rules,
    ruleProfileType: 'OFFICIAL',
    ruleSnapshot: rules,
    team1Lineup: makeXI('CSK'),
    team2Lineup: makeXI('RCB', ['Virat', 'Phil', 'Rajat', 'Maxi', 'Dinesh', 'Krunal', 'Jacob Duffy', 'Siraj', 'Hazlewood', 'Dayal', 'Suyash']),
    events: [],
    state: {},
    stateVersion: 1,
    lineupConfirmed: true,
    tossWinner: 'CSK',
    tossDecision: 'Bat First',
    ...overrides,
  };
}

function ev(seq: number, eventType: string, actorName: string, secondaryActorName: string, value: number, payload: any = {}, extra: any = {}) {
  return {
    id: `qa-ev-${seq}`,
    sequenceNo: seq,
    sport: 'Cricket',
    eventType,
    actorName,
    secondaryActorName,
    teamName: 'CSK',
    value,
    payloadJson: JSON.stringify(payload),
    commentary: `${eventType} #${seq}`,
    isReverted: false,
    createdAt: new Date(),
    ...extra,
  };
}

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ✅ ${name}`);
}

console.log('🛟 Running Cricket Rescue + Fix Pack QA Suite...');

test('1. Human status & event labels never leak raw enums', () => {
  assert.strictEqual(humanMatchStatus('RESULT_PENDING_APPROVAL'), 'Result awaiting approval');
  assert.strictEqual(humanMatchStatus('INNINGS_BREAK'), 'Innings break');
  assert.strictEqual(humanMatchStatus('LIVE'), 'Live');
  assert.strictEqual(humanMatchStatus('COMPLETED'), 'Completed');
  assert.strictEqual(humanMatchStatus('SOME_CUSTOM_STATUS'), 'Some custom status');
  assert.strictEqual(humanEventLabel('SET_DLS_TARGET'), 'Rain target (DLS)');
  assert.strictEqual(humanEventLabel('PENALTY_RUNS'), 'Penalty runs');
  assert.strictEqual(formatDateDMY('2026-12-26'), '26/12/2026');
  assert.strictEqual(formatDateDMY('2026-12-20T16:00:00'), '20/12/2026');
});

test('2. Dry match CSK 53/1 (3.0) vs RCB 35/5 (3.0): NO fake DLS par & Win % hidden by default', () => {
  const inn1Balls: any[] = [];
  for (let i = 1; i <= 18; i++) {
    const isFour = i <= 10;
    const isSix = i === 11 || i === 12;
    const runs = isSix ? 6 : isFour ? 4 : i === 13 ? 1 : 0;
    const bw = i <= 6 ? 'Jacob Duffy' : i <= 12 ? 'Siraj' : 'Hazlewood';
    inn1Balls.push(
      ev(i, 'BALL', i === 1 ? 'CSK Player 1' : 'CSK Player 2', bw, runs, {
        runsOffBat: runs,
        isWicket: i === 1,
        wicketType: i === 1 ? 'Bowled' : undefined,
        dismissedBatter: i === 1 ? 'CSK Player 1' : undefined,
        nextBatter: i === 1 ? 'CSK Player 2' : undefined,
      })
    );
  }
  const start2 = ev(19, 'START_INNINGS', '', '', 0, {
    battingTeam: 'RCB',
    bowlingTeam: 'CSK',
    striker: 'Virat',
    nonStriker: 'Phil',
    bowler: 'CSK Player 7',
  });
  const inn2Balls: any[] = [];
  for (let i = 1; i <= 18; i++) {
    const isWkt = i <= 5;
    const runs = isWkt ? 0 : i === 6 ? 6 : i === 7 ? 6 : i === 8 ? 6 : i === 9 ? 6 : i === 10 ? 6 : i === 11 ? 5 : 0;
    const bw = i <= 6 ? 'CSK Player 7' : i <= 12 ? 'CSK Player 8' : 'CSK Player 9';
    inn2Balls.push(
      ev(19 + i, 'BALL', isWkt ? `RCB_${i}` : 'Maxi', bw, runs, {
        runsOffBat: runs,
        isWicket: isWkt,
        wicketType: isWkt ? 'Caught & Bowled' : undefined,
        dismissedBatter: isWkt ? `RCB_${i}` : undefined,
        nextBatter: isWkt ? (i === 5 ? 'Maxi' : `RCB_${i + 1}`) : undefined,
      }, { actorName: i === 1 ? 'Virat' : isWkt ? `RCB_${i}` : 'Maxi', teamName: 'RCB' })
    );
  }
  const ctx = makeCtx({ events: [...inn1Balls, start2, ...inn2Balls] });
  const out = engine.applyScoringAction(ctx, ctx.events, 'LIVE');

  assert.strictEqual(out.state.hasRainEvent, false);
  assert.strictEqual(out.state.dlsParScore, null, 'MUST NOT invent DLS par without rain event');
  assert.strictEqual(out.state.winProbability, null, 'Win probability MUST be hidden by default');

  const lines = formatCricketSituation({
    inningsIndex: 1,
    totalInnings: 2,
    runs: 35,
    wickets: 5,
    legalBalls: 18,
    maxOvers: 20,
    ballsPerOver: 6,
    target: 54,
    partnershipRuns: 35,
    partnershipBalls: 13,
    striker: 'Maxi',
    nonStriker: 'Phil',
    hasRainEvent: false,
    dlsParScore: null,
  });
  assert.ok(lines.some((l) => l.key === 'rrr' && l.en.includes('Need 19 runs from 102 balls')), 'Plain chase line EN');
  assert.ok(lines.some((l) => l.key === 'rrr' && l.ta.includes('19 runs venum')), 'Plain chase line TA');
  assert.ok(!lines.some((l) => l.key === 'dls'), 'DLS line must not appear without rain');
  assert.ok(!lines.some((l) => l.key === 'projected'), 'Projected score must not appear in 2nd innings');

  // Zero-ball safety guard (no NaN / Infinity)
  const zeroLines = formatCricketSituation({
    inningsIndex: 0,
    totalInnings: 1,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    maxOvers: 20,
    ballsPerOver: 6,
  });
  assert.strictEqual(zeroLines.length, 0, 'Nothing bogus shown at 0 balls');
});

test('3. Rain-enabled match computes DLS par & optional Win Predictor passes sanity', () => {
  const ctx = makeCtx({
    rulesConfig: { ...engine.getDefaultRules('T20', 'OFFICIAL'), showWinPredictor: true },
    ruleSnapshot: { ...engine.getDefaultRules('T20', 'OFFICIAL'), showWinPredictor: true },
    events: [
      ...Array.from({ length: 6 }).map((_, i) => ev(i + 1, 'BALL', 'CSK Player 1', 'Jacob Duffy', 2, { runsOffBat: 2 })),
      ev(7, 'START_INNINGS', '', '', 0, { battingTeam: 'RCB', bowlingTeam: 'CSK', striker: 'Virat', nonStriker: 'Phil', bowler: 'CSK Player 7' }),
      ev(8, 'RAIN_INTERRUPTION', '', '', 0, { note: 'Light rain' }),
      ...Array.from({ length: 6 }).map((_, i) => ev(9 + i, 'BALL', 'Virat', 'CSK Player 7', 1, { runsOffBat: 1 }, { teamName: 'RCB' })),
    ],
  });
  const out = engine.applyScoringAction(ctx, ctx.events, 'LIVE');
  assert.strictEqual(out.state.hasRainEvent, true);
  assert.notStrictEqual(out.state.dlsParScore, null);
  assert.ok(out.state.winProbability && out.state.winProbability.modelLabel.includes('Beta'));
});

test('4. Caught & Bowled end-to-end: "c & b Jacob Duffy", +1 W & +1 catch, undo restores', () => {
  const cnbEv = ev(1, 'BALL', 'CSK Player 1', 'Jacob Duffy', 0, {
    runsOffBat: 0,
    isWicket: true,
    wicketType: 'Caught & Bowled',
    dismissedBatter: 'CSK Player 1',
    nextBatter: 'CSK Player 3',
    striker: 'CSK Player 1',
    bowler: 'Jacob Duffy',
  });
  const ctx = makeCtx({ events: [cnbEv] });
  const out = engine.applyScoringAction(ctx, ctx.events, 'LIVE');
  const batCard = out.state.innings[0].battingCard.find((b: any) => b.playerName === 'CSK Player 1');
  const bwCard = out.state.innings[0].bowlingCard.find((bw: any) => bw.playerName === 'Jacob Duffy');
  assert.strictEqual(batCard.dismissalText, 'c & b Jacob Duffy');
  assert.strictEqual(bwCard.wickets, 1);
  assert.strictEqual(out.playerStats?.['Jacob Duffy']?.catches, 1);

  // Undo restores cleanly
  const undone = engine.applyScoringAction(ctx, [{ ...cnbEv, isReverted: true }], 'LIVE');
  assert.strictEqual(undone.state.innings[0].wickets, 0);
  assert.strictEqual(undone.playerStats?.['Jacob Duffy']?.catches || 0, 0);

  // Fielder required for Caught when flagged by UI
  const blocked = engine.validateScoringAction(makeCtx(), {
    eventType: 'BALL',
    actorName: 'CSK Player 1',
    secondaryActorName: 'Jacob Duffy',
    value: 0,
    payload: { isWicket: true, wicketType: 'Caught', requireFielder: true, fielder: '' },
  });
  assert.strictEqual(blocked.valid, false);
  assert.strictEqual(blocked.code, 'FIELDER_REQUIRED');

  // All dismissal formats standard
  assert.strictEqual(formatDismissalText({ wicketType: 'Caught', fielder: 'Virat', bowler: 'Jacob Duffy' }), 'c Virat b Jacob Duffy');
  assert.strictEqual(formatDismissalText({ wicketType: 'Bowled', bowler: 'Jacob Duffy' }), 'b Jacob Duffy');
  assert.strictEqual(formatDismissalText({ wicketType: 'LBW', bowler: 'Jacob Duffy' }), 'lbw b Jacob Duffy');
  assert.strictEqual(formatDismissalText({ wicketType: 'Run Out', fielder: 'Maxi', directHit: true }), 'run out (Maxi, direct hit)');
  assert.strictEqual(formatDismissalText({ wicketType: 'Stumped', fielder: 'Dinesh', bowler: 'Krunal' }), 'st Dinesh b Krunal');
  assert.strictEqual(formatDismissalText({ wicketType: 'Hit Wicket', bowler: 'Siraj' }), 'hit wicket b Siraj');
});

test('5. Custom overs fix, bowler max ceil(overs/5), validation & lock states', () => {
  assert.strictEqual(engine.getDefaultRules('T10', 'OFFICIAL').overs, 10);
  assert.strictEqual(engine.getDefaultRules('ODI', 'OFFICIAL').overs, 50);
  assert.strictEqual(engine.getDefaultRules('CUSTOM', 'LOCAL').overs, 12);
  assert.strictEqual(recommendMaxOversPerBowler(12), 3);
  assert.strictEqual(recommendMaxOversPerBowler(20), 4);
  assert.strictEqual(recommendMaxOversPerBowler(7), 2);
  assert.strictEqual(validateCustomOvers({ overs: 12, ballsPerOver: 6, maxOversPerBowler: 3, powerplayOvers: 3 }).valid, true);
  assert.strictEqual(validateCustomOvers({ overs: 0 }).valid, false);
  assert.strictEqual(validateCustomOvers({ overs: 51 }).valid, false);
  assert.strictEqual(validateCustomOvers({ overs: 10, maxOversPerBowler: 12 }).valid, false);
  assert.strictEqual(computeOversLockState({ status: 'DRAFT' }), 'draft');
  assert.strictEqual(computeOversLockState({ status: 'SCHEDULED', tossWinner: 'CSK' }), 'toss');
  assert.strictEqual(computeOversLockState({ status: 'LIVE', hasBallEvents: true }), 'live');
});

test('6. Series Planner 3/5 match: clinch, dead rubber, whitewash, comeback, stats & Player of Series', () => {
  // 5-match clinch 3-0 with 2 remaining dead rubbers
  const clinch5 = computeSeriesState({
    id: 's1',
    name: 'CSK vs RCB',
    sport: 'Cricket',
    format: 'T20',
    team1Name: 'CSK',
    team2Name: 'RCB',
    totalMatches: 5,
    matches: [
      { id: '1', matchNumber: 1, team1Name: 'CSK', team2Name: 'RCB', status: 'COMPLETED', winnerName: 'CSK' },
      { id: '2', matchNumber: 2, team1Name: 'CSK', team2Name: 'RCB', status: 'COMPLETED', winnerName: 'CSK' },
      { id: '3', matchNumber: 3, team1Name: 'CSK', team2Name: 'RCB', status: 'COMPLETED', winnerName: 'CSK' },
      { id: '4', matchNumber: 4, team1Name: 'CSK', team2Name: 'RCB', status: 'SCHEDULED' },
      { id: '5', matchNumber: 5, team1Name: 'CSK', team2Name: 'RCB', status: 'SCHEDULED' },
    ],
  });
  assert.strictEqual(clinch5.winner, 'CSK');
  assert.strictEqual(clinch5.clinchMatchNo, 3);
  assert.strictEqual(clinch5.isDeadRubberNext, true);
  assert.strictEqual(clinch5.matchLabels[3].isDeadRubber, true);

  // Whitewash 5-0
  const ww = computeSeriesState({
    id: 's2',
    name: 'Whitewash Test',
    sport: 'Cricket',
    format: 'T20',
    team1Name: 'CSK',
    team2Name: 'RCB',
    totalMatches: 5,
    matches: [1, 2, 3, 4, 5].map((n) => ({ id: String(n), matchNumber: n, team1Name: 'CSK', team2Name: 'RCB', status: 'COMPLETED', winnerName: 'CSK' })),
  });
  assert.strictEqual(ww.isWhitewash, true);

  // 3-match comeback 0-1 -> 2-1
  const cb = computeSeriesState({
    id: 's3',
    name: 'Comeback Test',
    sport: 'Cricket',
    format: 'T20',
    team1Name: 'CSK',
    team2Name: 'RCB',
    totalMatches: 3,
    matches: [
      { id: '1', matchNumber: 1, team1Name: 'CSK', team2Name: 'RCB', status: 'COMPLETED', winnerName: 'RCB' },
      { id: '2', matchNumber: 2, team1Name: 'CSK', team2Name: 'RCB', status: 'COMPLETED', winnerName: 'CSK' },
      { id: '3', matchNumber: 3, team1Name: 'CSK', team2Name: 'RCB', status: 'COMPLETED', winnerName: 'CSK' },
    ],
  });
  assert.strictEqual(cb.winner, 'CSK');
  assert.strictEqual(cb.isComeback, true);

  // Aggregate stats & Player of Series MVP
  const aggMatches = [
    {
      id: 'm1',
      matchNumber: 1,
      team1Name: 'CSK',
      team2Name: 'RCB',
      winnerName: 'CSK',
      status: 'COMPLETED',
      playerStats: {
        Ruturaj: { teamName: 'CSK', runs: 75, balls: 45, fours: 8, sixes: 3, dismissals: 1, isPotm: true },
        'Jacob Duffy': { teamName: 'RCB', wickets: 4, runsConceded: 24, ballsBowled: 24, catches: 1 },
      },
    },
    {
      id: 'm2',
      matchNumber: 2,
      team1Name: 'CSK',
      team2Name: 'RCB',
      winnerName: 'CSK',
      status: 'COMPLETED',
      playerStats: {
        Ruturaj: { teamName: 'CSK', runs: 55, balls: 35, fours: 6, sixes: 2, dismissals: 0 },
        'Jacob Duffy': { teamName: 'RCB', wickets: 2, runsConceded: 30, ballsBowled: 24, maidens: 1 },
      },
    },
  ];
  const stats = computeSeriesStats(aggMatches);
  assert.strictEqual(stats.mostRuns?.playerName, 'Ruturaj');
  assert.strictEqual(stats.mostRuns?.runs, 130);
  assert.strictEqual(stats.mostWickets?.playerName, 'Jacob Duffy');
  assert.strictEqual(stats.mostWickets?.wickets, 6);
  const pos = computePlayerOfSeries(aggMatches);
  assert.ok(pos && pos.mvpPoints > 0 && pos.breakdown.runs >= 0);
});

console.log(`🎉 Cricket Rescue + Fix Pack QA PASSED: ${passed}/6 checks!`);
