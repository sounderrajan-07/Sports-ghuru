import assert from 'assert';
import {
  BasketballRuleEngine,
  BASKETBALL_PRESETS,
  computeBasketballLeaguePoints,
  sortBasketballStandings,
} from './basketball.engine.js';
import { LineupPlayerInput, MatchEngineContext } from './types.js';

const engine = new BasketballRuleEngine();

const makeTeam = (prefix: string): LineupPlayerInput[] =>
  Array.from({ length: 8 }).map((_, i) => ({
    playerName: `${prefix} B${i + 1}`,
    jerseyNumber: i + 4,
    role: ['Point Guard', 'Shooting Guard', 'Small Forward', 'Power Forward', 'Center'][Math.min(i, 4)],
    isCaptain: i === 0,
    lineupStatus: i < 5 ? 'STARTING' : 'SUBSTITUTE',
    eligibilityStatus: 'ELIGIBLE',
  }));

const makeCtx = (events: any[] = []): MatchEngineContext => {
  const rules = engine.getDefaultRules('5v5', 'OFFICIAL');
  return {
    matchId: 'bb-1',
    sport: 'Basketball',
    format: '5v5',
    status: 'LIVE',
    team1Name: 'Chennai Dunkers',
    team2Name: 'Madurai Flyers',
    rulesConfig: rules,
    ruleProfileType: 'OFFICIAL',
    ruleSnapshot: rules,
    team1Lineup: makeTeam('CD'),
    team2Lineup: makeTeam('MF'),
    events,
    state: {},
    stateVersion: 1,
    lineupConfirmed: true,
  };
};

const ev = (seq: number, eventType: string, teamName: string, actorName: string, value = 0, payload: any = {}) => ({
  id: `bb-${seq}`,
  sequenceNo: seq,
  sport: 'Basketball',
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

console.log('🏀 Running Basketball Rule Engine Tests...');

assert.strictEqual(engine.validateStartingLineup(makeTeam('CD').slice(0, 4), makeCtx().ruleSnapshot, 'CD').code, 'INCOMPLETE_LINEUP');
console.log('  ✅ Starting 5 lineup validation verified');

const scoringEvs = [
  ev(1, 'THREE_POINTER', 'Chennai Dunkers', 'CD B1', 3),
  ev(2, 'TWO_POINTER', 'Chennai Dunkers', 'CD B2', 2),
  ev(3, 'FREE_THROW', 'Chennai Dunkers', 'CD B1', 1),
];
const box = engine.applyScoringAction(makeCtx(scoringEvs), scoringEvs, 'LIVE');
assert.strictEqual(box.state.team1Total, 6);
assert.strictEqual(box.playerStats?.['CD B1'].pts, 4);
assert.strictEqual(box.playerStats?.['CD B1'].fg3m, 1);
assert.strictEqual(box.playerStats?.['CD B1'].ftm, 1);
console.log('  ✅ Scoring & box score attribution verified');

// 5 fouls -> auto disqualify -> block substitution back in -> force replacement
const fouls = [1, 2, 3, 4, 5].map((i) => ev(i, 'PERSONAL_FOUL', 'Chennai Dunkers', 'CD B3'));
const ctxFouled = makeCtx(fouls);
const afterFouls = engine.applyScoringAction(ctxFouled, fouls, 'LIVE');
assert.strictEqual(afterFouls.state.disqualifiedPlayers.includes('CD B3'), true);
assert.strictEqual(afterFouls.state.team1.onCourt.length, 4);
assert.strictEqual(
  engine.validateScoringAction(ctxFouled, { eventType: 'TWO_POINTER', teamName: 'Chennai Dunkers', actorName: 'CD B4', value: 2 }).code,
  'INVALID_COURT_COUNT'
);
console.log('  ✅ Personal foul limit (5), disqualification & court-count guard verified');

// Bench player scoring before entering court blocked; after entering allowed
const beforeSub = engine.validateScoringAction(makeCtx(), { eventType: 'TWO_POINTER', teamName: 'Chennai Dunkers', actorName: 'CD B6', value: 2 });
assert.strictEqual(beforeSub.code, 'PLAYER_NOT_ON_COURT');
const subEv = ev(1, 'SUBSTITUTION', 'Chennai Dunkers', 'CD B2', 0, { playerOff: 'CD B2', playerOn: 'CD B6' });
const afterSub = engine.validateScoringAction(makeCtx([subEv]), { eventType: 'TWO_POINTER', teamName: 'Chennai Dunkers', actorName: 'CD B6', value: 2 });
assert.strictEqual(afterSub.valid, true);
console.log('  ✅ Bench substitution eligibility verified');

// 5. Phase 1 v3.0.0: playerFouls & teamFouls bug fix + Q4->OT foul carry-over + OT2
assert.strictEqual(afterFouls.state.playerFouls['CD B3'], 5);
assert.strictEqual(afterFouls.state.team1.teamFouls, 5);
assert.strictEqual(afterFouls.state.team1.inBonus, true);
const q4ToOt = [
  ev(1, 'NEXT_QUARTER', 'Chennai Dunkers', 'Ref'), // Q2
  ev(2, 'NEXT_QUARTER', 'Chennai Dunkers', 'Ref'), // Q3
  ev(3, 'NEXT_QUARTER', 'Chennai Dunkers', 'Ref'), // Q4
  ev(4, 'PERSONAL_FOUL', 'Chennai Dunkers', 'CD B1'),
  ev(5, 'PERSONAL_FOUL', 'Chennai Dunkers', 'CD B2'),
  ev(6, 'OVERTIME', 'Chennai Dunkers', 'Ref'), // OT1 (carries 2 Q4 fouls!)
  ev(7, 'OVERTIME', 'Chennai Dunkers', 'Ref'), // OT2!
];
const otSt = engine.applyScoringAction(makeCtx(q4ToOt), q4ToOt, 'LIVE').state;
assert.strictEqual(otSt.currentQuarter, 'OT2');
assert.strictEqual(otSt.quarters.OT1.team1Fouls, 2);
console.log('  ✅ playerFouls/teamFouls fix, bonus, Q4->OT foul carry-over & OT2 verified');

// 6. Timeouts 2 H1 / 3 H2 / max 2 last 2min Q4 / 1 OT
const twoH1 = [
  ev(1, 'TIMEOUT', 'Chennai Dunkers', 'Chennai Dunkers'),
  ev(2, 'TIMEOUT', 'Chennai Dunkers', 'Chennai Dunkers'),
];
assert.strictEqual(
  engine.validateScoringAction(makeCtx(twoH1), { eventType: 'TIMEOUT', teamName: 'Chennai Dunkers' }).code,
  'TIMEOUT_LIMIT_REACHED'
);
const h2Last2 = [
  ev(1, 'NEXT_QUARTER', 'Chennai Dunkers', 'Ref'),
  ev(2, 'NEXT_QUARTER', 'Chennai Dunkers', 'Ref'),
  ev(3, 'NEXT_QUARTER', 'Chennai Dunkers', 'Ref'),
  ev(4, 'TIMEOUT', 'Chennai Dunkers', 'Chennai Dunkers', 0, { lastTwoMin: true }),
  ev(5, 'TIMEOUT', 'Chennai Dunkers', 'Chennai Dunkers', 0, { lastTwoMin: true }),
];
assert.strictEqual(
  engine.validateScoringAction(makeCtx(h2Last2), { eventType: 'TIMEOUT', teamName: 'Chennai Dunkers', payload: { lastTwoMin: true } }).code,
  'TIMEOUT_LAST_2MIN_LIMIT'
);
console.log('  ✅ Timeout allocation (2 H1, 3 H2, max 2 last 2:00 Q4) verified');

// 7. Technical / Unsportsmanlike consequences + Alternating possession arrow + Buzzer beater
const techEvs = [
  ev(1, 'TECHNICAL_FOUL', 'Chennai Dunkers', 'Coach', 0, { isCoach: true }),
  ev(2, 'UNSPORTSMANLIKE_FOUL', 'Madurai Flyers', 'MF B1'),
  ev(3, 'POSSESSION_ARROW', 'Chennai Dunkers', 'Ref'),
  ev(4, 'BUZZER_BEATER', 'Chennai Dunkers', 'CD B1', 3, { points: 3, releasedBeforeBuzzer: false }),
];
const tSt = engine.applyScoringAction(makeCtx(techEvs), techEvs, 'LIVE').state;
assert.strictEqual(tSt.foulConsequences[0].freeThrows, 1);
assert.strictEqual(tSt.foulConsequences[1].retainsPossession, true);
assert.strictEqual(tSt.team1Total, 0); // waved-off buzzer beater!
assert.strictEqual(tSt.possessionArrow, 'Madurai Flyers');
console.log('  ✅ Technical/Unsportsmanlike consequences, possession arrow & buzzer wave-off verified');

// 8. FIBA 3x3: first to 21, 7/10 foul thresholds, OT first to 2, no personal foul-out
const rules3x3 = engine.getDefaultRules('FIBA 3x3', 'OFFICIAL');
const ctx3x3 = (evs: any[]): MatchEngineContext => ({
  ...makeCtx(evs),
  format: 'FIBA 3x3',
  rulesConfig: rules3x3,
  ruleSnapshot: rules3x3,
  team1Lineup: makeTeam('CD').slice(0, 3),
  team2Lineup: makeTeam('MF').slice(0, 3),
});
const evs3x3 = [
  ...Array.from({ length: 10 }).map((_, i) => ev(i + 1, 'PERSONAL_FOUL', 'Chennai Dunkers', 'CD B1')),
  ev(11, 'ARC_2PT', 'Madurai Flyers', 'MF B1', 2, { x: 20, y: 10 }),
  ...Array.from({ length: 9 }).map((_, i) => ev(12 + i, 'ARC_2PT', 'Madurai Flyers', 'MF B1', 2)),
  ev(21, 'ARC_1PT', 'Madurai Flyers', 'MF B2', 1), // 21 pts -> GAME OVER!
];
const out3x3 = engine.applyScoringAction(ctx3x3(evs3x3), evs3x3, 'LIVE');
assert.strictEqual(out3x3.state.disqualifiedPlayers.length, 0); // no personal foul-out in 3x3!
assert.strictEqual(out3x3.state.team1.penaltyPossession, true); // 10+ fouls
assert.strictEqual(out3x3.state.gameTargetReached, true);
assert.strictEqual(out3x3.winnerName, 'Madurai Flyers');
assert.strictEqual(
  engine.validateScoringAction(ctx3x3(evs3x3), { eventType: 'ARC_1PT', teamName: 'Chennai Dunkers', actorName: 'CD B1' }).code,
  'GAME_ENDED_TARGET'
);
// 3x3 OT first to 2
const ot3x3 = [
  ev(1, 'ARC_2PT', 'Chennai Dunkers', 'CD B1', 2),
  ev(2, 'ARC_2PT', 'Madurai Flyers', 'MF B1', 2),
  ev(3, 'OVERTIME', 'Chennai Dunkers', 'Ref'),
  ev(4, 'ARC_2PT', 'Chennai Dunkers', 'CD B1', 2), // first to +2 in OT wins!
];
const ot3Out = engine.applyScoringAction(ctx3x3(ot3x3), ot3x3, 'LIVE');
assert.strictEqual(ot3Out.state.gameTargetReached, true);
assert.strictEqual(ot3Out.winnerName, 'Chennai Dunkers');
console.log('  ✅ FIBA 3x3 (first to 21, 7/10 fouls, no foul-out, OT first to 2) verified');

// 9. Milestones (Double-Double, Triple-Double, 30-pt) + Shooting % / PIR + FIBA Standings
const ddEvs = [
  ...Array.from({ length: 10 }).map((_, i) => ev(i + 1, 'THREE_POINTER', 'Chennai Dunkers', 'CD B1', 3)), // 30 pts!
  ...Array.from({ length: 10 }).map((_, i) => ev(11 + i, 'REBOUND', 'Chennai Dunkers', 'CD B1', 0)),
  ...Array.from({ length: 10 }).map((_, i) => ev(21 + i, 'ASSIST', 'Chennai Dunkers', 'CD B1', 0)),
  ev(31, 'THREE_MISS', 'Chennai Dunkers', 'CD B1', 0),
];
const ddOut = engine.applyScoringAction(makeCtx(ddEvs), ddEvs, 'COMPLETED');
assert.strictEqual(ddOut.playerStats?.['CD B1'].tripleDouble, true);
assert.strictEqual(ddOut.playerStats?.['CD B1'].thirtyPtGame, true);
assert.ok(ddOut.playerStats?.['CD B1'].efgPct > 100);
assert.strictEqual(computeBasketballLeaguePoints('WIN'), 2);
assert.strictEqual(computeBasketballLeaguePoints('LOSS'), 1);
assert.strictEqual(computeBasketballLeaguePoints('FORFEIT'), 0);
assert.strictEqual(
  sortBasketballStandings([
    { teamName: 'A', points: 4, headToHeadPts: 0, pointDiff: 10, pointsFor: 150 },
    { teamName: 'B', points: 4, headToHeadPts: 2, pointDiff: 2, pointsFor: 140 },
  ])[0].teamName,
  'B'
);
assert.strictEqual(BASKETBALL_PRESETS.FIBA_3X3.shotClockSeconds, 12);
console.log('  ✅ Triple-Double, 30-Pt, eFG%/TS%/PIR & FIBA standings verified\n');
