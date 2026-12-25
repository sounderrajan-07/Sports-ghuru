import assert from 'assert';
import {
  BadmintonRuleEngine,
  computeBadmintonRankings,
  computeBadmintonTeamTie,
  detectRestTimeWarnings,
  getRecommendedBadmintonPreset,
} from './badminton.engine.js';
import { TennisRuleEngine } from './tennis.engine.js';
import { LineupPlayerInput, MatchEngineContext } from './types.js';

const badEngine = new BadmintonRuleEngine();
const tenEngine = new TennisRuleEngine();

const ev = (seq: number, sport: string, eventType: string, teamName: string, actorName: string, payload: any = {}) => ({
  id: `${sport}-${seq}`,
  sequenceNo: seq,
  sport,
  eventType,
  actorName,
  secondaryActorName: null,
  teamName,
  value: 1,
  payloadJson: JSON.stringify(payload),
  commentary: eventType,
  isReverted: false,
  createdAt: new Date(),
});

console.log('🏸 Running Badminton Rule Engine Tests...');
const doublesRules = badEngine.getDefaultRules('Doubles', 'OFFICIAL');
const p1: LineupPlayerInput[] = [
  { playerName: 'Sindhu', role: 'Doubles', lineupStatus: 'STARTING', eligibilityStatus: 'ELIGIBLE' },
  { playerName: 'Ashwini', role: 'Doubles', lineupStatus: 'STARTING', eligibilityStatus: 'ELIGIBLE' },
];
const p2: LineupPlayerInput[] = [
  { playerName: 'Ananya', role: 'Doubles', lineupStatus: 'STARTING', eligibilityStatus: 'ELIGIBLE' },
  { playerName: 'Meera', role: 'Doubles', lineupStatus: 'STARTING', eligibilityStatus: 'ELIGIBLE' },
];
assert.strictEqual(badEngine.validateStartingLineup(p1.slice(0, 1), doublesRules, 'Pair 1').code, 'INCOMPLETE_LINEUP');
console.log('  ✅ Doubles lineup (2 per side) validation verified');

const badCtx: MatchEngineContext = {
  matchId: 'bd-1',
  sport: 'Badminton',
  format: 'Doubles',
  status: 'LIVE',
  team1Name: 'Pair 1',
  team2Name: 'Pair 2',
  rulesConfig: doublesRules,
  ruleProfileType: 'OFFICIAL',
  ruleSnapshot: doublesRules,
  team1Lineup: p1,
  team2Lineup: p2,
  events: [ev(1, 'Badminton', 'POINT', 'Pair 1', 'Sindhu')], // Pair 1 now leads 1-0 -> ODD_LEFT court, Ashwini serves!
  state: {},
  stateVersion: 1,
  lineupConfirmed: true,
};
const bState = badEngine.applyScoringAction(badCtx, badCtx.events, 'LIVE').state;
assert.strictEqual(bState.serviceCourt, 'ODD_LEFT');
assert.strictEqual(bState.currentServer, 'Sindhu');
const wrongServer = badEngine.validateScoringAction(badCtx, {
  eventType: 'POINT',
  teamName: 'Pair 1',
  payload: { serverName: 'Ashwini' },
});
assert.strictEqual(wrongServer.code, 'INVALID_BADMINTON_SERVER');
const wrongCourt = badEngine.validateScoringAction(badCtx, {
  eventType: 'POINT',
  teamName: 'Pair 1',
  payload: { serviceCourt: 'EVEN_RIGHT' },
});
assert.strictEqual(wrongCourt.code, 'INVALID_SERVICE_COURT');
console.log('  ✅ Even/odd service court & BWF server enforcement verified');

const winGame1 = Array.from({ length: 21 }).map((_, i) => ev(i + 1, 'Badminton', 'POINT', 'Pair 1', 'Sindhu'));
const g1Done = badEngine.applyScoringAction({ ...badCtx, events: winGame1 }, winGame1, 'LIVE').state;
assert.strictEqual(g1Done.sets[0].isCompleted, true);
assert.strictEqual(g1Done.team1SetsWon, 1);
console.log('  ✅ 21-point game completion & set tracking verified');

// Presets & date-aware 3x15 recommendation (effective 4 Jan 2027)
assert.strictEqual(getRecommendedBadmintonPreset('2027-01-03'), 'BWF_3X21');
assert.strictEqual(getRecommendedBadmintonPreset('2027-01-04'), 'BWF_3X15');
const r3x15 = badEngine.getDefaultRules('Singles', 'OFFICIAL', { presetKey: 'BWF_3X15' });
assert.strictEqual(r3x15.pointsPerGame, 15);
assert.strictEqual(r3x15.goldenPointCap, 21);
assert.strictEqual(r3x15.intervalPoint, 8);
assert.strictEqual(r3x15.deciderSwitchPoint, 8);

// 3x21 cap at 30-29 & interval at 11
const seq30Events: any[] = [];
let sq = 1;
for (let i = 0; i < 29; i += 1) {
  seq30Events.push(ev(sq++, 'Badminton', 'POINT', 'Pair 1', 'Sindhu'));
  seq30Events.push(ev(sq++, 'Badminton', 'POINT', 'Pair 2', 'Ananya'));
}
const at29 = badEngine.applyScoringAction({ ...badCtx, events: seq30Events }, seq30Events, 'LIVE').state;
assert.strictEqual(at29.sets[0].intervalTriggered, true);
assert.strictEqual(at29.sets[0].isCompleted, false);
assert.strictEqual(at29.gamePointTeam, 'Pair 1');
seq30Events.push(ev(sq++, 'Badminton', 'POINT', 'Pair 1', 'Sindhu'));
const at30 = badEngine.applyScoringAction({ ...badCtx, events: seq30Events }, seq30Events, 'LIVE').state;
assert.strictEqual(at30.sets[0].team1Points, 30);
assert.strictEqual(at30.sets[0].team2Points, 29);
assert.strictEqual(at30.sets[0].isCompleted, true);
console.log('  ✅ 3x21 deuce, 29-all cap (30-29), interval at 11, and 3x15 date-aware preset verified');

// 3x15 cap at 21-20 & interval at 8
const s15Ctx: MatchEngineContext = {
  ...badCtx,
  format: 'Singles',
  rulesConfig: r3x15,
  ruleSnapshot: r3x15,
  team1Lineup: [{ playerName: 'Lakshya', role: 'Singles', lineupStatus: 'STARTING', eligibilityStatus: 'ELIGIBLE' }],
  team2Lineup: [{ playerName: 'Prannoy', role: 'Singles', lineupStatus: 'STARTING', eligibilityStatus: 'ELIGIBLE' }],
  events: [],
};
const ev15: any[] = [];
let s15 = 1;
for (let i = 0; i < 20; i += 1) {
  ev15.push(ev(s15++, 'Badminton', 'POINT', 'Pair 1', 'Lakshya'));
  ev15.push(ev(s15++, 'Badminton', 'POINT', 'Pair 2', 'Prannoy'));
}
ev15.push(ev(s15++, 'Badminton', 'POINT', 'Pair 1', 'Lakshya'));
const res15 = badEngine.applyScoringAction({ ...s15Ctx, events: ev15 }, ev15, 'LIVE').state;
assert.strictEqual(res15.sets[0].team1Points, 21);
assert.strictEqual(res15.sets[0].team2Points, 20);
assert.strictEqual(res15.sets[0].intervalTriggered, true);
assert.strictEqual(res15.sets[0].isCompleted, true);
console.log('  ✅ 3x15 deuce, 20-all cap (21-20), and interval at 8 verified');

// Challenges (2 unsuccessful exhausted, successful/replay retained)
const chEvents = [
  ev(1, 'Badminton', 'CHALLENGE', 'Pair 1', 'Pair 1', { outcome: 'REPLAY', callType: 'IN_OUT' }),
  ev(2, 'Badminton', 'CHALLENGE', 'Pair 1', 'Pair 1', { outcome: 'SUCCESSFUL', callType: 'IN_OUT' }),
  ev(3, 'Badminton', 'CHALLENGE', 'Pair 1', 'Pair 1', { outcome: 'UNSUCCESSFUL', callType: 'IN_OUT' }),
  ev(4, 'Badminton', 'CHALLENGE', 'Pair 1', 'Pair 1', { outcome: 'UNSUCCESSFUL', callType: 'IN_OUT' }),
];
const chSt = badEngine.applyScoringAction({ ...badCtx, events: chEvents }, chEvents, 'LIVE').state;
assert.strictEqual(chSt.challengesLeft.team1, 0);
assert.strictEqual(chSt.sets[0].team1Points, 1); // SUCCESSFUL awarded rally point
assert.strictEqual(
  badEngine.validateScoringAction({ ...badCtx, events: chEvents }, { eventType: 'CHALLENGE', teamName: 'Pair 1', payload: { outcome: 'UNSUCCESSFUL' } }).code,
  'NO_CHALLENGES_LEFT'
);
console.log('  ✅ Challenges (replay/successful retained, 2 unsuccessful exhausted) verified');

// Cards: Yellow -> Red (+1 pt to opponent) -> Black (DQ)
const cardEvents = [
  ev(1, 'Badminton', 'CARD', 'Pair 1', 'Sindhu', { cardType: 'YELLOW', reason: 'Delay' }),
  ev(2, 'Badminton', 'CARD', 'Pair 1', 'Sindhu', { cardType: 'RED', reason: 'Repeat delay' }),
];
const cardRed = badEngine.applyScoringAction({ ...badCtx, events: cardEvents }, cardEvents, 'LIVE').state;
assert.strictEqual(cardRed.sets[0].team2Points, 1);
const cardBlack = badEngine.applyScoringAction(
  { ...badCtx, events: [...cardEvents, ev(3, 'Badminton', 'CARD', 'Pair 1', 'Sindhu', { cardType: 'BLACK', reason: 'Misconduct' })] },
  [...cardEvents, ev(3, 'Badminton', 'CARD', 'Pair 1', 'Sindhu', { cardType: 'BLACK', reason: 'Misconduct' })],
  'LIVE'
);
assert.strictEqual(cardBlack.winnerName, 'Pair 2');
assert.strictEqual(cardBlack.state.matchEndedBy, 'DISQUALIFICATION');
console.log('  ✅ Cards Yellow -> Red (+1 pt) -> Black (DQ) verified');

// Team tie, rankings & rest-time warnings
const tie = computeBadmintonTeamTie(
  [
    { order: 1, category: 'MS', team1Entry: 'A', team2Entry: 'B', winnerSide: 'TEAM1', status: 'COMPLETED' },
    { order: 2, category: 'WS', team1Entry: 'C', team2Entry: 'D', winnerSide: 'TEAM1', status: 'COMPLETED' },
    { order: 3, category: 'MD', team1Entry: 'E', team2Entry: 'F', winnerSide: 'TEAM1', status: 'COMPLETED' },
    { order: 4, category: 'WD', team1Entry: 'G', team2Entry: 'H', status: 'SCHEDULED' },
    { order: 5, category: 'XD', team1Entry: 'I', team2Entry: 'J', status: 'SCHEDULED' },
  ],
  { playDeadRubbers: false }
);
assert.strictEqual(tie.tieWinner, 'TEAM1');
assert.strictEqual(tie.rubbers[3].status, 'SKIPPED_DEAD_RUBBER');
const ranks = computeBadmintonRankings([
  { playerId: 'p1', playerName: 'A', category: 'MS', points: 1000, ageDays: 365 },
  { playerId: 'p2', playerName: 'B', category: 'MS', points: 900, ageDays: 0 },
], { decayPerYear: 0.25 });
assert.strictEqual(ranks[0].playerName, 'B'); // 900 > 750 after decay
const restWarn = detectRestTimeWarnings([
  { matchId: 'm1', court: 'C1', startTimeIso: '2027-01-10T10:00:00Z', estimatedMinutes: 40, playerNames: ['A'] },
  { matchId: 'm2', court: 'C2', startTimeIso: '2027-01-10T10:50:00Z', estimatedMinutes: 40, playerNames: ['A'] },
], 30);
assert.strictEqual(restWarn.length, 1);
console.log('  ✅ Team tie dead-rubber, category rankings with decay, and rest-time warnings verified\n');

console.log('🎾 Running Tennis Rule Engine Tests...');
const tenRules = tenEngine.getDefaultRules('Singles', 'OFFICIAL');
const tp1: LineupPlayerInput[] = [{ playerName: 'Nagal', role: 'Singles Player', lineupStatus: 'STARTING', eligibilityStatus: 'ELIGIBLE' }];
const tp2: LineupPlayerInput[] = [{ playerName: 'Mukund', role: 'Singles Player', lineupStatus: 'STARTING', eligibilityStatus: 'ELIGIBLE' }];
const tenCtx: MatchEngineContext = {
  matchId: 'tn-1',
  sport: 'Tennis',
  format: 'Singles',
  status: 'LIVE',
  team1Name: 'Nagal',
  team2Name: 'Mukund',
  rulesConfig: tenRules,
  ruleProfileType: 'OFFICIAL',
  ruleSnapshot: tenRules,
  team1Lineup: tp1,
  team2Lineup: tp2,
  events: [
    ev(1, 'Tennis', 'POINT', 'Nagal', 'Nagal'),
    ev(2, 'Tennis', 'POINT', 'Nagal', 'Nagal'),
    ev(3, 'Tennis', 'POINT', 'Nagal', 'Nagal'), // 40-0
    ev(4, 'Tennis', 'POINT', 'Mukund', 'Mukund'),
    ev(5, 'Tennis', 'POINT', 'Mukund', 'Mukund'),
    ev(6, 'Tennis', 'POINT', 'Mukund', 'Mukund'), // 40-40 Deuce!
    ev(7, 'Tennis', 'POINT', 'Nagal', 'Nagal'),   // AD-40
  ],
  state: {},
  stateVersion: 1,
  lineupConfirmed: true,
};
const tAd = tenEngine.applyScoringAction(tenCtx, tenCtx.events, 'LIVE').state;
assert.strictEqual(tAd.pointDisplay1, 'AD');
assert.strictEqual(tAd.pointDisplay2, '40');
assert.strictEqual(tenEngine.validateMatchCompletion(tenCtx).code, 'GAME_OR_TIEBREAK_IN_PROGRESS');

// Winning next point completes Game 1 and rotates server to Mukund!
const afterG1Events = [...tenCtx.events, ev(8, 'Tennis', 'POINT', 'Nagal', 'Nagal')];
const afterG1 = tenEngine.applyScoringAction({ ...tenCtx, events: afterG1Events }, afterG1Events, 'LIVE').state;
assert.strictEqual(afterG1.sets[0].team1Games, 1);
assert.strictEqual(afterG1.currentServer, 'Mukund');
const wrongServe = tenEngine.validateScoringAction({ ...tenCtx, events: afterG1Events }, {
  eventType: 'ACE',
  teamName: 'Nagal',
  payload: { serverName: 'Nagal' },
});
assert.strictEqual(wrongServe.code, 'INVALID_TENNIS_SERVER');

// 2nd consecutive First Serve Fault -> Double Fault -> Point to Nagal (since Mukund is serving!)
const dfEvents = [
  ...afterG1Events,
  ev(9, 'Tennis', 'FIRST_SERVE_FAULT', 'Mukund', 'Mukund'),
  ev(10, 'Tennis', 'FIRST_SERVE_FAULT', 'Mukund', 'Mukund'),
];
const afterDF = tenEngine.applyScoringAction({ ...tenCtx, events: dfEvents }, dfEvents, 'LIVE').state;
assert.strictEqual(afterDF.pointDisplay1, '15');
assert.strictEqual(afterDF.pointDisplay2, '0');
console.log('  ✅ 0/15/30/40/Deuce/Ad, server rotation, double fault & completion guard verified\n');
