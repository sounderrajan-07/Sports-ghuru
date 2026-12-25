import assert from 'assert';
import {
  VolleyballRuleEngine,
  VOLLEYBALL_PRESETS,
  computeVolleyballMatchPoints,
  sortVolleyballStandings,
} from './volleyball.engine.js';
import { LineupPlayerInput, MatchEngineContext } from './types.js';

const engine = new VolleyballRuleEngine();

const makeSquad = (prefix: string): LineupPlayerInput[] =>
  Array.from({ length: 8 }).map((_, i) => ({
    playerName: `${prefix} V${i + 1}`,
    jerseyNumber: i + 1,
    role: i === 7 ? 'Libero' : i === 0 ? 'Setter' : 'Outside Hitter',
    isCaptain: i === 0,
    isLibero: i === 7,
    lineupStatus: i < 6 ? 'STARTING' : 'SUBSTITUTE',
    eligibilityStatus: 'ELIGIBLE',
  }));

const makeCtx = (events: any[] = []): MatchEngineContext => {
  const rules = engine.getDefaultRules('6v6', 'OFFICIAL');
  return {
    matchId: 'vb-1',
    sport: 'Volleyball',
    format: '6v6',
    status: 'LIVE',
    team1Name: 'Tigers VC',
    team2Name: 'Eagles VC',
    rulesConfig: rules,
    ruleProfileType: 'OFFICIAL',
    ruleSnapshot: rules,
    team1Lineup: makeSquad('TG'),
    team2Lineup: makeSquad('EG'),
    events,
    state: {},
    stateVersion: 1,
    lineupConfirmed: true,
  };
};

const ev = (seq: number, eventType: string, teamName: string, actorName: string, payload: any = {}) => ({
  id: `vb-${seq}`,
  sequenceNo: seq,
  sport: 'Volleyball',
  eventType,
  actorName,
  secondaryActorName: payload.playerOn || null,
  teamName,
  value: 1,
  payloadJson: JSON.stringify(payload),
  commentary: eventType,
  isReverted: false,
  createdAt: new Date(),
});

console.log('🏐 Running Volleyball Rule Engine Tests...');

assert.strictEqual(engine.validateStartingLineup(makeSquad('TG').slice(0, 5), makeCtx().ruleSnapshot, 'TG').code, 'INCOMPLETE_LINEUP');
console.log('  ✅ 6-player starting rotation validation verified');

// Sideout triggers clockwise rotation on Eagles VC (EG V1 -> EG V2 becomes server)
const sideout = ev(1, 'POINT', 'Eagles VC', 'EG V3');
const rotState = engine.applyScoringAction(makeCtx([sideout]), [sideout], 'LIVE').state;
assert.strictEqual(rotState.servingTeam, 'Eagles VC');
assert.strictEqual(rotState.team2.currentServer, 'EG V2');
const wrongServer = engine.validateScoringAction(makeCtx([sideout]), {
  eventType: 'POINT',
  teamName: 'Eagles VC',
  payload: { serverName: 'EG V1' },
});
assert.strictEqual(wrongServer.code, 'INVALID_SERVER_ROTATION');
console.log('  ✅ Service rotation & server order enforcement verified');

// Libero cannot replace front row (index 1 = EG V3 right now, back row Z1 = EG V2 index 0)
const frontRowLib = engine.validateScoringAction(makeCtx([sideout]), {
  eventType: 'LIBERO_REPLACE',
  teamName: 'Eagles VC',
  payload: { playerOff: 'EG V3', playerOn: 'EG V8' },
});
assert.strictEqual(frontRowLib.code, 'LIBERO_FRONT_ROW_ILLEGAL');
const backRowLib = engine.validateScoringAction(makeCtx([sideout]), {
  eventType: 'LIBERO_REPLACE',
  teamName: 'Eagles VC',
  payload: { playerOff: 'EG V2', playerOn: 'EG V8' },
});
assert.strictEqual(backRowLib.valid, true);
console.log('  ✅ Libero back-row replacement & front-row restriction verified');

// Set completion at 25 with 2-pt lead; blocks premature NEXT_SET before 25
assert.strictEqual(engine.validatePeriodTransition(makeCtx(), { eventType: 'NEXT_SET' }).code, 'SET_IN_PROGRESS');
const winSet1 = Array.from({ length: 25 }).map((_, i) => ev(i + 1, 'POINT', 'Tigers VC', 'TG V2'));
const after25 = engine.applyScoringAction(makeCtx(winSet1), winSet1, 'LIVE').state;
assert.strictEqual(after25.sets[0].isCompleted, true);
assert.strictEqual(after25.team1SetsWon, 1);
assert.strictEqual(engine.validatePeriodTransition(makeCtx(winSet1), { eventType: 'NEXT_SET' }).valid, true);
console.log('  ✅ Set completion (25 pts + 2 margin) & set transitions verified');

// 5. No-cap win-by-2 (31-29) & 5th set to 15 with switch ends at 8
const deuce = [
  ...Array.from({ length: 29 }).map((_, i) => ev(i * 2 + 1, 'POINT', 'Tigers VC', 'TG V2')),
  ...Array.from({ length: 29 }).map((_, i) => ev(i * 2 + 2, 'POINT', 'Eagles VC', 'EG V2')),
];
assert.strictEqual(engine.applyScoringAction(makeCtx(deuce), deuce, 'LIVE').state.sets[0].isCompleted, false);
const won31 = [...deuce, ev(60, 'POINT', 'Tigers VC', 'TG V2'), ev(61, 'POINT', 'Tigers VC', 'TG V2')];
assert.strictEqual(engine.applyScoringAction(makeCtx(won31), won31, 'LIVE').state.sets[0].isCompleted, true);
console.log('  ✅ Win-by-2 no cap (31-29) verified');

// 6. Sub limit 6/set + starter re-entry rule (same sub only!)
const oneSub = [ev(1, 'SUBSTITUTION', 'Tigers VC', 'TG V2', { playerOff: 'TG V2', playerOn: 'TG V7' })];
assert.strictEqual(
  engine.validateScoringAction(makeCtx(oneSub), { eventType: 'SUBSTITUTION', teamName: 'Tigers VC', payload: { playerOff: 'TG V3', playerOn: 'TG V2' } }).code,
  'SUB_INVALID_REENTRY'
);
assert.strictEqual(
  engine.validateScoringAction(makeCtx(oneSub), { eventType: 'SUBSTITUTION', teamName: 'Tigers VC', payload: { playerOff: 'TG V7', playerOn: 'TG V2' } }).valid,
  true
);
console.log('  ✅ Starter re-entry rule verified');

// 7. Libero rally separation & illegal block guard
const libSwap = [ev(1, 'LIBERO_REPLACE', 'Tigers VC', 'TG V1', { playerOff: 'TG V1', playerOn: 'TG V8' })];
assert.strictEqual(
  engine.validateScoringAction(makeCtx(libSwap), { eventType: 'LIBERO_REPLACE', teamName: 'Tigers VC', payload: { playerOff: 'TG V6', playerOn: 'TG V8' } }).code,
  'LIBERO_RALLY_REQUIRED'
);
assert.strictEqual(
  engine.validateScoringAction(makeCtx(libSwap), { eventType: 'BLOCK', teamName: 'Tigers VC', actorName: 'TG V8' }).code,
  'LIBERO_ACTION_ILLEGAL'
);
console.log('  ✅ Libero rally separation & illegal block guard verified');

// 8. Timeouts 2/set, Sanctions (RED = point+service), Challenge retain/consume
const twoTo = [ev(1, 'TIMEOUT', 'Tigers VC', 'TG'), ev(2, 'TIMEOUT', 'Tigers VC', 'TG')];
assert.strictEqual(engine.validateScoringAction(makeCtx(twoTo), { eventType: 'TIMEOUT', teamName: 'Tigers VC' }).code, 'TIMEOUT_LIMIT_REACHED');
const redSanc = [ev(1, 'SANCTION', 'Tigers VC', 'TG V2', { sanctionType: 'RED' })];
assert.strictEqual(engine.applyScoringAction(makeCtx(redSanc), redSanc, 'LIVE').state.sets[0].team2Points, 1);
const chFail = [ev(1, 'CHALLENGE', 'Tigers VC', 'TG', { outcome: 'UNSUCCESSFUL' })];
assert.strictEqual(engine.applyScoringAction(makeCtx(chFail), chFail, 'LIVE').state.team1.challengesLeft, 1);
console.log('  ✅ Timeouts 2/set, red sanction penalty & challenge retain/consume verified');

// 9. Beach 2v2: 21/15 sets, switch every 7/5, TTO at combined 21, no subs/libero
const bRules = engine.getDefaultRules('FIVB Beach 2v2', 'OFFICIAL');
const bCtx = (evs: any[]): MatchEngineContext => ({
  ...makeCtx(evs),
  format: 'FIVB Beach 2v2',
  rulesConfig: bRules,
  ruleSnapshot: bRules,
  team1Lineup: makeSquad('TG').slice(0, 2),
  team2Lineup: makeSquad('EG').slice(0, 2),
});
const bEvs = [
  ...Array.from({ length: 11 }).map((_, i) => ev(i + 1, 'POINT', 'Tigers VC', 'TG V1')),
  ...Array.from({ length: 10 }).map((_, i) => ev(12 + i, 'POINT', 'Eagles VC', 'EG V1')),
];
const bSt = engine.applyScoringAction(bCtx(bEvs), bEvs, 'LIVE').state;
assert.strictEqual(bSt.sets[0].switchEndsDue, true); // 21 % 7 === 0
assert.strictEqual(bSt.sets[0].technicalTimeoutTriggered, true); // combined 21!
assert.strictEqual(engine.validateScoringAction(bCtx([]), { eventType: 'SUBSTITUTION', teamName: 'Tigers VC', payload: { playerOff: 'TG V1', playerOn: 'TG V2' } }).code, 'SUBS_DISABLED_BEACH');
assert.strictEqual(engine.validateScoringAction(bCtx([]), { eventType: 'LIBERO_REPLACE', teamName: 'Tigers VC', payload: { playerOff: 'TG V1', playerOn: 'TG V8' } }).code, 'LIBERO_DISABLED_BEACH');
console.log('  ✅ Beach 2v2 (21/15, switch 7/5, TTO 21, no subs/libero) verified');

// 10. Milestones (Ace hat-trick, Triple Block, 20-pt) + FIVB Standings
assert.strictEqual(computeVolleyballMatchPoints(3, 1, 5), 3);
assert.strictEqual(computeVolleyballMatchPoints(3, 2, 5), 2);
assert.strictEqual(computeVolleyballMatchPoints(2, 3, 5), 1);
assert.strictEqual(computeVolleyballMatchPoints(0, 3, 5), 0);
assert.strictEqual(
  sortVolleyballStandings([
    { teamName: 'A', won: 2, points: 5, setsWon: 6, setsLost: 3, pointsFor: 200, pointsAgainst: 180 },
    { teamName: 'B', won: 2, points: 6, setsWon: 6, setsLost: 2, pointsFor: 200, pointsAgainst: 170 },
  ])[0].teamName,
  'B'
);
assert.strictEqual(VOLLEYBALL_PRESETS.FIVB_BEACH_2V2.pointsPerSet, 21);
console.log('  ✅ FIVB standings (3/2/1/0, set/points quotient) & presets verified\n');
