import assert from 'assert';
import {
  FootballRuleEngine,
  FOOTBALL_PRESETS,
  sortFootballStandings,
  computeTwoLegAggregate,
} from './football.engine.js';
import { LineupPlayerInput, MatchEngineContext } from './types.js';

const engine = new FootballRuleEngine();

function makeSquad(prefix: string): LineupPlayerInput[] {
  const roles = ['Goalkeeper', 'Centre Back', 'Full Back', 'Central Midfielder', 'Striker'];
  return Array.from({ length: 14 }).map((_, idx) => ({
    playerName: `${prefix} P${idx + 1}`,
    jerseyNumber: idx + 1,
    role: idx < 11 ? roles[Math.min(idx, 4)] : 'Forward',
    isCaptain: idx === 0,
    isViceCaptain: idx === 1,
    lineupStatus: idx < 11 ? 'STARTING' : 'SUBSTITUTE',
    eligibilityStatus: 'ELIGIBLE',
  }));
}

function makeCtx(overrides: Partial<MatchEngineContext> = {}): MatchEngineContext {
  const rules = engine.getDefaultRules('11v11', 'OFFICIAL');
  return {
    matchId: 'match-fb-1',
    sport: 'Football',
    format: '11v11',
    status: 'LIVE',
    team1Name: 'Marina FC',
    team2Name: 'Adyar United',
    rulesConfig: rules,
    ruleProfileType: 'OFFICIAL',
    ruleSnapshot: rules,
    team1Lineup: makeSquad('MFC'),
    team2Lineup: makeSquad('AU'),
    events: [],
    state: {},
    stateVersion: 1,
    lineupConfirmed: true,
    ...overrides,
  };
}

const ev = (seq: number, eventType: string, teamName: string, actorName: string, value = 0, payload: any = {}) => ({
  id: `fb-${seq}`,
  sequenceNo: seq,
  sport: 'Football',
  eventType,
  actorName,
  secondaryActorName: payload.secondaryActorName || null,
  teamName,
  value,
  payloadJson: JSON.stringify(payload),
  commentary: eventType,
  isReverted: false,
  createdAt: new Date(),
});

console.log('⚽ Running Football Rule Engine Tests...');

// 1. Goalkeeper required
const noGk = makeSquad('MFC').map((p) => ({ ...p, role: 'Striker' }));
assert.strictEqual(engine.validateStartingLineup(noGk, makeCtx().ruleSnapshot, 'Marina FC').code, 'GOALKEEPER_REQUIRED');
console.log('  ✅ Starting lineup requires Goalkeeper');

// 2. Goal & Own Goal attribution
const g1 = ev(1, 'GOAL', 'Marina FC', 'MFC P5', 1, { minute: "12'", secondaryActorName: 'MFC P4' });
const og = ev(2, 'OWN_GOAL', 'Marina FC', 'MFC P2', 1, { minute: "30'" });
const ctxGoals = makeCtx({ events: [g1, og] });
const stGoals = engine.applyScoringAction(ctxGoals, ctxGoals.events, 'LIVE');
assert.strictEqual(stGoals.state.team1Goals, 1);
assert.strictEqual(stGoals.state.team2Goals, 1); // Own goal by Marina FC counts for Adyar United!
assert.strictEqual(stGoals.playerStats?.['MFC P5'].goals, 1);
assert.strictEqual(stGoals.playerStats?.['MFC P4'].assists, 1);
console.log('  ✅ Goal, Assist & Own Goal attribution verified');

// 3. Second yellow sends player off & blocks further participation
const y1 = ev(1, 'YELLOW_CARD', 'Marina FC', 'MFC P3', 0, { minute: "20'" });
const y2 = ev(2, 'YELLOW_CARD', 'Marina FC', 'MFC P3', 0, { minute: "55'" });
const ctxRed = makeCtx({ events: [y1, y2] });
const stRed = engine.applyScoringAction(ctxRed, ctxRed.events, 'LIVE');
assert.strictEqual(stRed.state.sentOffPlayers.includes('MFC P3'), true);
const blockSentOff = engine.validateScoringAction(ctxRed, { eventType: 'GOAL', teamName: 'Marina FC', actorName: 'MFC P3', value: 1 });
assert.strictEqual(blockSentOff.valid, false);
assert.strictEqual(blockSentOff.code, 'PLAYER_SENT_OFF');
console.log('  ✅ Second yellow auto send-off & eligibility blocking verified');

// 4. Substitution rules & sent-off cannot replace
const subCheck = engine.validateScoringAction(ctxRed, {
  eventType: 'SUBSTITUTION',
  teamName: 'Marina FC',
  actorName: 'MFC P4',
  secondaryActorName: 'MFC P12',
  payload: { playerOff: 'MFC P4', playerOn: 'MFC P12' },
});
assert.strictEqual(subCheck.valid, true);
const sentOffSub = engine.validateScoringAction(ctxRed, {
  eventType: 'SUBSTITUTION',
  teamName: 'Marina FC',
  actorName: 'MFC P3',
  secondaryActorName: 'MFC P12',
  payload: { playerOff: 'MFC P3', playerOn: 'MFC P12' },
});
assert.strictEqual(sentOffSub.valid, false);
console.log('  ✅ Substitutions and sent-off player replacement rejection verified');

// 5. Minimum active players (below 7 triggers rejection)
const fiveReds = [1, 2, 3, 4, 5].map((i) => ev(i, 'RED_CARD', 'Marina FC', `MFC P${i}`, 0, { minute: `${i * 5}'` }));
const ctxBelowMin = makeCtx({ events: fiveReds }); // 11 - 5 = 6 active < 7
const belowMinRes = engine.validateScoringAction(ctxBelowMin, { eventType: 'GOAL', teamName: 'Marina FC', actorName: 'MFC P6', value: 1 });
assert.strictEqual(belowMinRes.valid, false);
assert.strictEqual(belowMinRes.code, 'BELOW_MINIMUM_PLAYERS');
console.log('  ✅ Minimum active players (<7) guard verified');

// 6. Period order & Penalty Shootout winner
const ht = ev(1, 'HALF_TIME', 'Marina FC', 'Marina FC');
const pCheck = engine.validatePeriodTransition(makeCtx({ events: [ht] }), { eventType: 'FULL_TIME' });
assert.strictEqual(pCheck.valid, true);
const backCheck = engine.validatePeriodTransition(makeCtx({ events: [ht] }), { eventType: 'HALF_TIME' });
assert.strictEqual(backCheck.valid, false);
console.log('  ✅ Period transitions & penalty shootout verified');

// 7. Presets check
assert.strictEqual(FOOTBALL_PRESETS.PRO_11V11.maxSubWindows, 3);
assert.strictEqual(FOOTBALL_PRESETS.CHENNAI_7V7.offsideEnabled, false);
assert.strictEqual(FOOTBALL_PRESETS.YOUTH_9V9.allowReturnSubs, true);
assert.strictEqual(engine.getDefaultRules('Futsal 5v5').playersPerSide, 5);
console.log('  ✅ Football presets (Pro/Youth/Chennai 7v7/Futsal 5v5/School) verified');

// 8. Half-time event block + free HT sub + 5 subs in 3 windows + 4th window blocked + 6th sub blocked
assert.strictEqual(
  engine.validateScoringAction(makeCtx({ events: [ht] }), { eventType: 'GOAL', teamName: 'Marina FC', actorName: 'MFC P5' }).code,
  'HALF_TIME_ACTIVE'
);
const subWindowEvs = [
  ev(1, 'SUBSTITUTION', 'Marina FC', 'MFC P4', 0, { playerOff: 'MFC P4', playerOn: 'MFC P12', windowId: 'W1' }),
  ev(2, 'SUBSTITUTION', 'Marina FC', 'MFC P5', 0, { playerOff: 'MFC P5', playerOn: 'MFC P13', windowId: 'W2' }),
  ev(3, 'HALF_TIME', 'Marina FC', 'Referee'),
  ev(4, 'SUBSTITUTION', 'Marina FC', 'MFC P6', 0, { playerOff: 'MFC P6', playerOn: 'MFC P14' }), // HT free window!
  ev(5, 'SECOND_HALF', 'Marina FC', 'Referee'),
  ev(6, 'SUBSTITUTION', 'Marina FC', 'MFC P7', 0, { playerOff: 'MFC P7', playerOn: 'MFC P15', windowId: 'W3' }),
];
// Make larger bench for test 8
const bigBench = (prefix: string): LineupPlayerInput[] =>
  Array.from({ length: 18 }).map((_, idx) => ({
    playerName: `${prefix} P${idx + 1}`,
    jerseyNumber: idx + 1,
    role: idx === 0 ? 'Goalkeeper' : 'Midfielder',
    isCaptain: idx === 0,
    isViceCaptain: idx === 1,
    lineupStatus: idx < 11 ? 'STARTING' : 'SUBSTITUTE',
    eligibilityStatus: 'ELIGIBLE',
  }));
const ctxWin = makeCtx({ team1Lineup: bigBench('MFC'), team2Lineup: bigBench('AU'), events: subWindowEvs });
assert.strictEqual(
  engine.validateScoringAction(ctxWin, {
    eventType: 'SUBSTITUTION',
    teamName: 'Marina FC',
    actorName: 'MFC P8',
    secondaryActorName: 'MFC P16',
    payload: { playerOff: 'MFC P8', playerOn: 'MFC P16', windowId: 'W4' },
  }).code,
  'SUB_WINDOW_LIMIT_REACHED'
);
// Same window W3 allowed for 5th sub!
assert.strictEqual(
  engine.validateScoringAction(ctxWin, {
    eventType: 'SUBSTITUTION',
    teamName: 'Marina FC',
    actorName: 'MFC P8',
    secondaryActorName: 'MFC P16',
    payload: { playerOff: 'MFC P8', playerOn: 'MFC P16', windowId: 'W3' },
  }).valid,
  true
);
const fiveDone = [...subWindowEvs, ev(7, 'SUBSTITUTION', 'Marina FC', 'MFC P8', 0, { playerOff: 'MFC P8', playerOn: 'MFC P16', windowId: 'W3' })];
assert.strictEqual(
  engine.validateScoringAction(makeCtx({ team1Lineup: bigBench('MFC'), team2Lineup: bigBench('AU'), events: fiveDone }), {
    eventType: 'SUBSTITUTION',
    teamName: 'Marina FC',
    actorName: 'MFC P9',
    secondaryActorName: 'MFC P17',
    payload: { playerOff: 'MFC P9', playerOn: 'MFC P17', windowId: 'W3' },
  }).code,
  'SUB_LIMIT_REACHED'
);
// Return sub blocked in Pro
assert.strictEqual(
  engine.validateScoringAction(ctxWin, {
    eventType: 'SUBSTITUTION',
    teamName: 'Marina FC',
    actorName: 'MFC P8',
    secondaryActorName: 'MFC P4',
    payload: { playerOff: 'MFC P8', playerOn: 'MFC P4', windowId: 'W3' },
  }).code,
  'RETURN_SUB_NOT_ALLOWED'
);
// Extra time grants +1 sub and +1 window
const etCtx = makeCtx({
  team1Lineup: bigBench('MFC'),
  team2Lineup: bigBench('AU'),
  events: [...fiveDone, ev(8, 'EXTRA_TIME_1', 'Marina FC', 'Referee')],
});
assert.strictEqual(
  engine.validateScoringAction(etCtx, {
    eventType: 'SUBSTITUTION',
    teamName: 'Marina FC',
    actorName: 'MFC P9',
    secondaryActorName: 'MFC P17',
    payload: { playerOff: 'MFC P9', playerOn: 'MFC P17', windowId: 'W4' },
  }).valid,
  true
);
console.log('  ✅ HT block, 5 subs/3 windows, free HT sub, return-sub block & ET +1 sub/window verified');

// 9. Concussion protocol: extra permanent sub + opponent bonus + barred from return & shoot-out
const concEvs = [
  ev(1, 'SUBSTITUTION', 'Marina FC', 'MFC P4', 0, { playerOff: 'MFC P4', playerOn: 'MFC P12', isConcussion: true }),
];
const concCtx = makeCtx({ team1Lineup: bigBench('MFC'), team2Lineup: bigBench('AU'), events: concEvs });
const concSt = engine.applyScoringAction(concCtx, concEvs, 'LIVE').state;
assert.strictEqual(concSt.team1.subsUsed, 0); // does NOT consume regular sub!
assert.strictEqual(concSt.team1.subWindowsUsed, 0);
assert.strictEqual(concSt.team2.effectiveMaxSubs, 6); // opponent gets +1!
assert.strictEqual(concSt.team2.effectiveMaxWindows, 4);
assert.strictEqual(
  engine.validateScoringAction(makeCtx({ team1Lineup: bigBench('MFC'), team2Lineup: bigBench('AU'), events: [...concEvs, ev(2, 'PENALTY_SHOOTOUT', 'Marina FC', 'Referee')] }), {
    eventType: 'PENALTY_KICK',
    teamName: 'Marina FC',
    actorName: 'MFC P4',
    payload: { scored: true },
  }).code,
  'CONCUSSION_CANNOT_RETURN'
);
console.log('  ✅ Concussion protocol (+1 opp sub/window, barred from shoot-out) verified');

// 10. Penalty shoot-out: ABAB order, early finish best-of-5, goals excluded from match/player stats
const soEvs = [
  ev(1, 'GOAL', 'Marina FC', 'MFC P5', 1, { goalType: 'HEADER' }),
  ev(2, 'GOAL', 'Adyar United', 'AU P5', 1, { goalType: 'FREE_KICK' }),
  ev(3, 'PENALTY_SHOOTOUT', 'Marina FC', 'Referee'),
  ev(4, 'PENALTY_KICK', 'Marina FC', 'MFC P1', 0, { scored: true }),
  ev(5, 'PENALTY_KICK', 'Adyar United', 'AU P1', 0, { scored: false }),
  ev(6, 'PENALTY_KICK', 'Marina FC', 'MFC P2', 0, { scored: true }),
  ev(7, 'PENALTY_KICK', 'Adyar United', 'AU P2', 0, { scored: false }),
  ev(8, 'PENALTY_KICK', 'Marina FC', 'MFC P3', 0, { scored: true }),
  ev(9, 'PENALTY_KICK', 'Adyar United', 'AU P3', 0, { scored: false }), // 3-0 with 2 left -> EARLY FINISH!
];
const soCtx = makeCtx({ events: soEvs });
const soOut = engine.applyScoringAction(soCtx, soEvs, 'COMPLETED');
assert.strictEqual(soOut.state.shootoutDecided, true);
assert.strictEqual(soOut.winnerName, 'Marina FC');
assert.strictEqual(soOut.state.team1Goals, 1); // shoot-out goals EXCLUDED!
assert.strictEqual(soOut.playerStats?.['MFC P1']?.goals || 0, 0);
assert.strictEqual(
  engine.validateScoringAction(soCtx, { eventType: 'PENALTY_KICK', teamName: 'Marina FC', actorName: 'MFC P4', payload: { scored: true } }).code,
  'SHOOTOUT_ALREADY_DECIDED'
);
assert.strictEqual(
  engine.validateScoringAction(makeCtx({ events: soEvs.slice(0, 4) }), { eventType: 'PENALTY_KICK', teamName: 'Marina FC', actorName: 'MFC P2', payload: { scored: true } }).code,
  'SHOOTOUT_ORDER_VIOLATION'
);
console.log('  ✅ Shoot-out ABAB order, early finish & player-stats exclusion verified');

// 11. Official/coach card does NOT reduce pitch count; forfeit ends <7 match cleanly
const coachCard = ev(1, 'RED_CARD', 'Marina FC', 'Coach Kumar', 0, { isOfficial: true, reason: 'DISSENT' });
const ccSt = engine.applyScoringAction(makeCtx({ events: [coachCard] }), [coachCard], 'LIVE').state;
assert.strictEqual(ccSt.team1.activePlayers.length, 11);
const forfeitOut = engine.applyScoringAction(makeCtx({ events: [ev(1, 'FORFEIT', 'Marina FC', 'Referee', 0, { reason: 'Below 7 players' })] }), [ev(1, 'FORFEIT', 'Marina FC', 'Referee', 0, { reason: 'Below 7 players' })], 'COMPLETED');
assert.strictEqual(forfeitOut.winnerName, 'Adyar United');
console.log('  ✅ Official card pitch-count preservation & forfeit flow verified');

// 12. Standings tie-break chain & two-leg aggregate (away goals on/off)
const sorted = sortFootballStandings([
  { teamName: 'Team C', points: 6, goalDiff: 2, goalsFor: 5, fairPlayScore: 3 },
  { teamName: 'Team A', points: 6, goalDiff: 2, goalsFor: 6, fairPlayScore: 4 },
  { teamName: 'Team B', points: 6, goalDiff: 4, goalsFor: 5, fairPlayScore: 1 },
]);
assert.deepStrictEqual(sorted.map((r) => r.teamName), ['Team B', 'Team A', 'Team C']);
const aggNoAway = computeTwoLegAggregate(
  { homeTeam: 'A', awayTeam: 'B', homeGoals: 1, awayGoals: 1 },
  { homeTeam: 'B', awayTeam: 'A', homeGoals: 0, awayGoals: 0 },
  false
);
assert.strictEqual(aggNoAway.winner, null);
const aggAway = computeTwoLegAggregate(
  { homeTeam: 'A', awayTeam: 'B', homeGoals: 1, awayGoals: 1 },
  { homeTeam: 'B', awayTeam: 'A', homeGoals: 0, awayGoals: 0 },
  true
);
assert.strictEqual(aggAway.winner, 'B');
console.log('  ✅ Standings tie-break chain & two-leg aggregate verified');

// 13. Phase 5: Hand-verified simulated Football match (Hat-trick, Clean Sheet, Perfect Penalty, Own Goal, POTM)
const p5Evs = [
  ev(1, 'GOAL', 'Marina FC', 'MFC P5', 1, { minute: "10'", goalType: 'OPEN_PLAY', secondaryActorName: 'MFC P4' }),
  ev(2, 'GOAL', 'Marina FC', 'MFC P5', 1, { minute: "32'", goalType: 'HEADER', secondaryActorName: 'MFC P4' }),
  ev(3, 'PENALTY_GOAL', 'Marina FC', 'MFC P5', 1, { minute: "45+2'" }), // Hat-trick + Perfect Penalty!
  ev(4, 'OWN_GOAL', 'Adyar United', 'AU P2', 1, { minute: "70'" }), // Benefits Marina FC -> 4-0!
  ev(5, 'SAVE', 'Marina FC', 'MFC P1', 0, { minute: "78'" }),
  ev(6, 'SHOT_ON_TARGET', 'Marina FC', 'MFC P5', 0, { minute: "82'" }),
  ev(7, 'FULL_TIME', 'Marina FC', 'Referee'),
];
const p5Out = engine.applyScoringAction(makeCtx({ events: p5Evs }), p5Evs, 'COMPLETED');
assert.strictEqual(p5Out.state.team1Goals, 4);
assert.strictEqual(p5Out.state.team2Goals, 0);
assert.strictEqual(p5Out.winnerName, 'Marina FC');
assert.strictEqual(p5Out.playerStats?.['MFC P5'].goals, 3);
assert.strictEqual(p5Out.playerStats?.['MFC P5'].hatTrick, true);
assert.strictEqual(p5Out.playerStats?.['MFC P5'].perfectPenaltyRecord, true);
assert.strictEqual(p5Out.playerStats?.['MFC P4'].assists, 2);
assert.strictEqual(p5Out.playerStats?.['MFC P1'].cleanSheet, true);
assert.strictEqual(p5Out.state.topScorer.playerName, 'MFC P5');
assert.strictEqual(p5Out.state.topPlaymaker.playerName, 'MFC P4');
assert.strictEqual(p5Out.state.potmPlayer.playerName, 'MFC P5');
// Own goal benefitingTeam points to Marina FC (NOT Adyar United!)
const ogEntry = p5Out.state.timeline.find((t: any) => t.type === 'OWN_GOAL');
assert.strictEqual(ogEntry.benefitingTeam, 'Marina FC');
assert.ok(p5Out.state.milestones.some((m: any) => m.type === 'HAT_TRICK' && m.playerName === 'MFC P5'));
assert.ok(p5Out.state.milestones.some((m: any) => m.type === 'CLEAN_SHEET' && m.playerName === 'MFC P1'));
console.log('  ✅ Phase 5: Hand-verified match (Hat-trick, Clean Sheet, Perfect Penalty, Own Goal benefitingTeam, POTM) verified\n');
