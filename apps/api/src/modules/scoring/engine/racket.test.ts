import assert from 'assert';
import { BadmintonRuleEngine } from './badminton.engine.js';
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
console.log('  ✅ 21-point game completion & set tracking verified\n');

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
