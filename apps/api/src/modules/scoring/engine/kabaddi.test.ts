import assert from 'assert';
import { KabaddiRuleEngine } from './kabaddi.engine.js';
import { LineupPlayerInput, MatchEngineContext } from './types.js';

const engine = new KabaddiRuleEngine();

const makeTeam = (prefix: string): LineupPlayerInput[] =>
  Array.from({ length: 10 }).map((_, i) => ({
    playerName: `${prefix} K${i + 1}`,
    jerseyNumber: i + 1,
    role: i < 3 ? 'Lead Raider' : 'Corner Defender',
    isCaptain: i === 0,
    lineupStatus: i < 7 ? 'STARTING' : 'SUBSTITUTE',
    eligibilityStatus: 'ELIGIBLE',
  }));

const makeCtx = (events: any[] = []): MatchEngineContext => {
  const rules = engine.getDefaultRules('Standard', 'OFFICIAL');
  return {
    matchId: 'kb-1',
    sport: 'Kabaddi',
    format: '2x20m',
    status: 'LIVE',
    team1Name: 'Tamil Thalaivas',
    team2Name: 'Patna Pirates',
    rulesConfig: rules,
    ruleProfileType: 'OFFICIAL',
    ruleSnapshot: rules,
    team1Lineup: makeTeam('TT'),
    team2Lineup: makeTeam('PP'),
    events,
    state: {},
    stateVersion: 1,
    lineupConfirmed: true,
  };
};

const ev = (seq: number, eventType: string, teamName: string, actorName: string, value = 1, payload: any = {}) => ({
  id: `kb-${seq}`,
  sequenceNo: seq,
  sport: 'Kabaddi',
  eventType,
  actorName,
  secondaryActorName: null,
  teamName,
  value,
  payloadJson: JSON.stringify(payload),
  commentary: eventType,
  isReverted: false,
  createdAt: new Date(),
});

console.log('🤼 Running Kabaddi Rule Engine Tests...');

assert.strictEqual(engine.validateStartingLineup(makeTeam('TT').slice(0, 6), makeCtx().ruleSnapshot, 'TT').code, 'INCOMPLETE_LINEUP');
console.log('  ✅ 7-player starting lineup validation verified');

// Super Tackle illegal at 7 on mat; legal after 4 out (3 remaining)
assert.strictEqual(engine.validateScoringAction(makeCtx(), { eventType: 'SUPER_TACKLE', teamName: 'Patna Pirates' }).code, 'SUPER_TACKLE_ILLEGAL');
const fourOuts = [ev(1, 'SUPER_RAID', 'Tamil Thalaivas', 'TT K1', 4)]; // reduces Patna to 3 on mat
const afterFourOuts = makeCtx(fourOuts);
assert.strictEqual(engine.validateScoringAction(afterFourOuts, { eventType: 'SUPER_TACKLE', teamName: 'Patna Pirates', actorName: 'PP K1' }).valid, true);
assert.strictEqual(engine.validateScoringAction(afterFourOuts, { eventType: 'BONUS_POINT', teamName: 'Tamil Thalaivas', actorName: 'TT K1' }).code, 'BONUS_POINT_ILLEGAL');
console.log('  ✅ Super Tackle (<=3 defenders) & Bonus (>=6 defenders) enforced');

// Eliminated player cannot score until revived; all-out resets 7 on mat
const wipeout = [
  ev(1, 'SUPER_RAID', 'Tamil Thalaivas', 'TT K1', 3),
  ev(2, 'RAID_POINT', 'Tamil Thalaivas', 'TT K2', 2),
  ev(3, 'RAID_POINT', 'Tamil Thalaivas', 'TT K1', 2),
];
const ctxWiped = makeCtx(wipeout); // Patna has 0 on mat
const wipedState = engine.applyScoringAction(ctxWiped, wipeout, 'LIVE').state;
assert.strictEqual(wipedState.team2.onMat, 0);
const eliminatedPlayer = wipedState.team2.outQueue[0];
assert.strictEqual(
  engine.validateScoringAction(ctxWiped, { eventType: 'RAID_POINT', teamName: 'Patna Pirates', actorName: eliminatedPlayer }).code,
  'PLAYER_OUT_ON_MAT'
);
assert.strictEqual(engine.validateScoringAction(ctxWiped, { eventType: 'ALL_OUT', teamName: 'Tamil Thalaivas' }).valid, true);
const afterAllOut = engine.applyScoringAction(ctxWiped, [...wipeout, ev(4, 'ALL_OUT', 'Tamil Thalaivas', 'Tamil Thalaivas', 2)], 'LIVE').state;
assert.strictEqual(afterAllOut.team2.onMat, 7);
assert.strictEqual(afterAllOut.team1.total, 9); // 7 raid + 2 all-out
console.log('  ✅ Elimination FIFO revival, out-player blocking & All-Out reset verified\n');
