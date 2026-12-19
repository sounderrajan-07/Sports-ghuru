import assert from 'assert';
import { VolleyballRuleEngine } from './volleyball.engine.js';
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
console.log('  ✅ Set completion (25 pts + 2 margin) & set transitions verified\n');
