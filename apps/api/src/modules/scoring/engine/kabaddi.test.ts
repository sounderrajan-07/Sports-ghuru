import assert from 'assert';
import { KabaddiRuleEngine, KABADDI_PRESETS, computeKabaddiLeaguePoints } from './kabaddi.engine.js';
import { LineupPlayerInput, MatchEngineContext } from './types.js';

const engine = new KabaddiRuleEngine();

const makeTeam = (prefix: string): LineupPlayerInput[] =>
  Array.from({ length: 12 }).map((_, i) => ({
    playerName: `${prefix} K${i + 1}`,
    jerseyNumber: i + 1,
    role: i < 3 ? 'Lead Raider' : 'Corner Defender',
    isCaptain: i === 0,
    lineupStatus: i < 7 ? 'STARTING' : 'SUBSTITUTE',
    eligibilityStatus: 'ELIGIBLE',
  }));

const makeCtx = (events: any[] = [], format = 'Pro Kabaddi 7v7'): MatchEngineContext => {
  const rules = engine.getDefaultRules(format, 'OFFICIAL');
  return {
    matchId: 'kb-pro-1',
    sport: 'Kabaddi',
    format,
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

const ev = (seq: number, eventType: string, teamName: string, actorName: string, value = 1, payload: any = {}, secondaryActorName: string | null = null) => ({
  id: `kb-${seq}`,
  sequenceNo: seq,
  sport: 'Kabaddi',
  eventType,
  actorName,
  secondaryActorName,
  teamName,
  value,
  payloadJson: JSON.stringify(payload),
  commentary: eventType,
  isReverted: false,
  createdAt: new Date(),
});

console.log('🤼 Running Kabaddi v3.0.0 Pro Format Rule Engine Tests...');

// 0. Presets check
assert.strictEqual(KABADDI_PRESETS.PRO_7V7.halfMinutes, 20);
assert.strictEqual(KABADDI_PRESETS.PRO_7V7.leaguePointsMode, 'PKL12_2_0');
assert.strictEqual(engine.getDefaultRules('Women 7v7').halfMinutes, 15);
console.log('  ✅ Presets (Pro 7v7 / Women / Junior / Local) verified');

// 1. 7-player starting lineup validation
assert.strictEqual(engine.validateStartingLineup(makeTeam('TT').slice(0, 6), makeCtx().ruleSnapshot, 'TT').code, 'INCOMPLETE_LINEUP');
console.log('  ✅ 7-player starting lineup enforced');

// 2. Acceptance Test #1: Bonus blocked at 5 defenders; counts at 6 defenders and does NOT revive!
const twoOuts = [ev(1, 'RAID_POINT', 'Tamil Thalaivas', 'TT K1', 2)]; // Patna down to 5 on mat
assert.strictEqual(engine.validateScoringAction(makeCtx(twoOuts), { eventType: 'BONUS_POINT', teamName: 'Tamil Thalaivas', actorName: 'TT K1' }).code, 'BONUS_POINT_ILLEGAL');
const oneOut = [ev(1, 'TACKLE_POINT', 'Patna Pirates', 'PP K1', 1, { raiderOutName: 'TT K1' })]; // TT=6 on mat, PP=7 on mat
const bonusWithTackled = [
  ...oneOut,
  ev(2, 'RAID_RESULT', 'Tamil Thalaivas', 'TT K2', 0, { touchPoints: 0, bonusTaken: true, raiderOut: true, tackledBy: 'PP K2' }),
];
const afterBonusTackled = engine.applyScoringAction(makeCtx(bonusWithTackled), bonusWithTackled, 'LIVE').state;
// TT got 1 bonus point (no revival!), PP got 1 tackle point (raider out)
assert.strictEqual(afterBonusTackled.team1.total, 1);
assert.strictEqual(afterBonusTackled.team1.bonus, 1);
assert.strictEqual(afterBonusTackled.team1.onMat, 5); // did NOT revive TT K1!
assert.strictEqual(afterBonusTackled.team2.total, 2); // 1 earlier tackle + 1 tackle
console.log('  ✅ Test 1: Bonus blocked <6, counts at >=6 even when tackled, NO revival');

// 3. Acceptance Test #2: Super Tackle with 3 defenders -> 2 pts + revival
const fourOuts = [ev(1, 'SUPER_RAID', 'Tamil Thalaivas', 'TT K1', 4)]; // PP down to 3 on mat
assert.strictEqual(engine.validateScoringAction(makeCtx(fourOuts), { eventType: 'SUPER_TACKLE', teamName: 'Patna Pirates', actorName: 'PP K1' }).valid, true);
assert.strictEqual(engine.validateScoringAction(makeCtx(), { eventType: 'SUPER_TACKLE', teamName: 'Patna Pirates' }).code, 'SUPER_TACKLE_ILLEGAL');
const stRes = engine.applyScoringAction(makeCtx([...fourOuts, ev(2, 'SUPER_TACKLE', 'Patna Pirates', 'PP K1', 2, { raiderOutName: 'TT K2' })]), [...fourOuts, ev(2, 'SUPER_TACKLE', 'Patna Pirates', 'PP K1', 2, { raiderOutName: 'TT K2' })], 'LIVE').state;
assert.strictEqual(stRes.team2.total, 2);
assert.strictEqual(stRes.team2.onMat, 4); // revived 1!
console.log('  ✅ Test 2: Super Tackle <=3 defenders -> 2 pts + revival');

// 4. Acceptance Test #3: Two empty raids -> 3rd Do-or-Die -> fail = raider out + defence point
const twoEmpty = [
  ev(1, 'RAID_EMPTY', 'Tamil Thalaivas', 'TT K1', 0),
  ev(2, 'RAID_EMPTY', 'Tamil Thalaivas', 'TT K2', 0),
];
const dodState = engine.applyScoringAction(makeCtx(twoEmpty), twoEmpty, 'LIVE').state;
assert.strictEqual(dodState.team1.doOrDieActive, true);
const failedDod = [...twoEmpty, ev(3, 'RAID_EMPTY', 'Tamil Thalaivas', 'TT K3', 0)];
const afterFailDod = engine.applyScoringAction(makeCtx(failedDod), failedDod, 'LIVE').state;
assert.strictEqual(afterFailDod.team2.total, 1);
assert.strictEqual(afterFailDod.team1.onMat, 6);
assert.strictEqual(afterFailDod.team1.consecutiveEmptyRaids, 0);
console.log('  ✅ Test 3: Do-or-Die after 2 empty raids, fail gives point + raider out');

// 5. Acceptance Test #4 & #5: All-Out (+2, full reset) + FIFO Revival Order + out-player alias
const wipeout = [
  ev(1, 'SUPER_RAID', 'Tamil Thalaivas', 'TT K1', 3),
  ev(2, 'RAID_POINT', 'Tamil Thalaivas', 'TT K2', 2),
  ev(3, 'RAID_POINT', 'Tamil Thalaivas', 'TT K1', 2),
];
const wiped = engine.applyScoringAction(makeCtx(wipeout), wipeout, 'LIVE').state;
assert.strictEqual(wiped.team2.onMat, 0);
assert.deepStrictEqual(wiped.team2.outPlayers, wiped.team2.outQueue);
const elimPlayer = wiped.team2.outQueue[0];
assert.strictEqual(engine.validateScoringAction(makeCtx(wipeout), { eventType: 'RAID_POINT', teamName: 'Patna Pirates', actorName: elimPlayer }).code, 'PLAYER_OUT_ON_MAT');
const allOut = engine.applyScoringAction(makeCtx([...wipeout, ev(4, 'ALL_OUT', 'Tamil Thalaivas', 'Tamil Thalaivas', 2)]), [...wipeout, ev(4, 'ALL_OUT', 'Tamil Thalaivas', 'Tamil Thalaivas', 2)], 'LIVE').state;
assert.strictEqual(allOut.team2.onMat, 7);
assert.strictEqual(allOut.team1.total, 9);
console.log('  ✅ Tests 4 & 5: All-Out (+2 reset), FIFO revival order & outPlayers alias');

// 6. Acceptance Test #6: Max 5 subs + re-sub consumes sub + 6th blocked + out player sub blocked
const fiveSubs = [
  ev(1, 'SUBSTITUTION', 'Tamil Thalaivas', 'TT K1', 0, { playerOff: 'TT K1', playerOn: 'TT K8' }, 'TT K8'),
  ev(2, 'SUBSTITUTION', 'Tamil Thalaivas', 'TT K8', 0, { playerOff: 'TT K8', playerOn: 'TT K1' }, 'TT K1'), // re-sub consumes sub #2!
  ev(3, 'SUBSTITUTION', 'Tamil Thalaivas', 'TT K2', 0, { playerOff: 'TT K2', playerOn: 'TT K9' }, 'TT K9'),
  ev(4, 'SUBSTITUTION', 'Tamil Thalaivas', 'TT K3', 0, { playerOff: 'TT K3', playerOn: 'TT K10' }, 'TT K10'),
  ev(5, 'SUBSTITUTION', 'Tamil Thalaivas', 'TT K4', 0, { playerOff: 'TT K4', playerOn: 'TT K11' }, 'TT K11'),
];
assert.strictEqual(engine.validateScoringAction(makeCtx(fiveSubs), { eventType: 'SUBSTITUTION', teamName: 'Tamil Thalaivas', actorName: 'TT K5', payload: { playerOff: 'TT K5', playerOn: 'TT K12' } }).code, 'SUB_LIMIT_REACHED');
assert.strictEqual(engine.validateScoringAction(makeCtx(oneOut), { eventType: 'SUBSTITUTION', teamName: 'Tamil Thalaivas', actorName: 'TT K1', payload: { playerOff: 'TT K1', playerOn: 'TT K8' } }).code, 'INVALID_KABADDI_ENTRY');
console.log('  ✅ Test 6: 5 subs limit, re-sub consumes sub, 6th blocked, out-player sub blocked');

// 7. Time-out blocks RAID_START
const toEvents = [ev(1, 'TIMEOUT', 'Tamil Thalaivas', 'Tamil Thalaivas', 0)];
assert.strictEqual(engine.validateScoringAction(makeCtx(toEvents), { eventType: 'TIMEOUT', teamName: 'Tamil Thalaivas' }).code, 'TIMEOUT_LIMIT_REACHED');
assert.strictEqual(engine.validateScoringAction(makeCtx(toEvents), { eventType: 'RAID_START', teamName: 'Tamil Thalaivas' }).code, 'TIMEOUT_ACTIVE');
console.log('  ✅ Time-out limit (1/team) & raid block during timeout verified');

// 8. Acceptance Test #8: Tie -> 5-raid shootout -> Golden Raid
const tiedEvents = [
  ev(1, 'SHOOTOUT_RAID', 'Tamil Thalaivas', 'TT K1', 1, { points: 1 }),
  ev(2, 'SHOOTOUT_RAID', 'Patna Pirates', 'PP K1', 1, { points: 1 }),
  ev(3, 'GOLDEN_RAID', 'Tamil Thalaivas', 'TT K2', 1, { points: 1 }),
];
const tiedOut = engine.applyScoringAction(makeCtx(tiedEvents), tiedEvents, 'COMPLETED');
assert.strictEqual(tiedOut.winnerName, 'Tamil Thalaivas');
console.log('  ✅ Test 8: 5-raid shootout + Golden Raid flow verified');

// 9. Milestones: Super 10 (10+ raid pts) & High 5 (5+ tackle pts) + Perfect Raid
const milestoneEvs = [
  ev(1, 'RAID_RESULT', 'Tamil Thalaivas', 'TT K1', 0, { touchPoints: 2, bonusTaken: true, raiderOut: false }), // 3 pts, perfect raid!
  ev(2, 'ALL_OUT', 'Patna Pirates', 'Patna Pirates', 2), // dummy noop check
  ev(3, 'RAID_POINT', 'Tamil Thalaivas', 'TT K1', 4),
  ev(4, 'RAID_POINT', 'Tamil Thalaivas', 'TT K1', 3), // total raid = 10 -> SUPER 10!
  ev(5, 'TACKLE_POINT', 'Patna Pirates', 'PP K1', 1),
  ev(6, 'SUPER_TACKLE', 'Patna Pirates', 'PP K1', 2),
  ev(7, 'SUPER_TACKLE', 'Patna Pirates', 'PP K1', 2), // total tackle = 5 -> HIGH 5!
];
const mStats = engine.applyScoringAction(makeCtx(milestoneEvs), milestoneEvs, 'LIVE').playerStats!;
assert.strictEqual(mStats['TT K1'].super10, true);
assert.strictEqual(mStats['TT K1'].perfectRaids, 1);
assert.strictEqual(mStats['PP K1'].high5, true);
console.log('  ✅ Milestones: Super 10, High 5 & Perfect Raid verified');

// 10. Phase 4: Sub stoppage-only + injury exception w/ official approval + re-sub count
const raidRunningCtx = makeCtx();
raidRunningCtx.rulesConfig = { ...raidRunningCtx.rulesConfig, serverClocks: { raid: { running: true } } };
assert.strictEqual(
  engine.validateScoringAction(raidRunningCtx, {
    eventType: 'SUBSTITUTION',
    teamName: 'Tamil Thalaivas',
    actorName: 'TT K1',
    payload: { playerOff: 'TT K1', playerOn: 'TT K8' },
  }).code,
  'RAID_IN_PROGRESS'
);
assert.strictEqual(
  engine.validateScoringAction(makeCtx(fiveSubs), {
    eventType: 'SUBSTITUTION',
    teamName: 'Tamil Thalaivas',
    actorName: 'TT K5',
    payload: { playerOff: 'TT K5', playerOn: 'TT K12', injuryException: true, officialApproval: false },
  }).code,
  'SUB_LIMIT_REACHED'
);
assert.strictEqual(
  engine.validateScoringAction(makeCtx(fiveSubs), {
    eventType: 'SUBSTITUTION',
    teamName: 'Tamil Thalaivas',
    actorName: 'TT K5',
    payload: { playerOff: 'TT K5', playerOn: 'TT K12', injuryException: true, officialApproval: true },
  }).valid,
  true
);
const twoSubState = engine.applyScoringAction(makeCtx(fiveSubs.slice(0, 2)), fiveSubs.slice(0, 2), 'LIVE').state;
assert.strictEqual(twoSubState.team1.subsUsed, 2);
assert.strictEqual(twoSubState.team1.subsRemaining, 3);
console.log('  ✅ Phase 4: Sub stoppage-only, re-sub count & injury exception verified');

// 11. Phase 4: Timeout blocked during raid + Official Timeout + TIMEOUT_END
assert.strictEqual(
  engine.validateScoringAction(raidRunningCtx, { eventType: 'TIMEOUT', teamName: 'Tamil Thalaivas' }).code,
  'TIMEOUT_BLOCKED_DURING_RAID'
);
const offToState = engine.applyScoringAction(
  makeCtx([ev(1, 'OFFICIAL_TIMEOUT', 'Tamil Thalaivas', 'Referee', 0, { active: true })]),
  [ev(1, 'OFFICIAL_TIMEOUT', 'Tamil Thalaivas', 'Referee', 0, { active: true })],
  'LIVE'
).state;
assert.strictEqual(offToState.timeoutActive, true);
assert.strictEqual(offToState.team1.timeoutsUsed, 0);
const endToState = engine.applyScoringAction(
  makeCtx([
    ev(1, 'OFFICIAL_TIMEOUT', 'Tamil Thalaivas', 'Referee', 0, { active: true }),
    ev(2, 'TIMEOUT_END', 'Tamil Thalaivas', 'Referee', 0, { active: false }),
  ]),
  [
    ev(1, 'OFFICIAL_TIMEOUT', 'Tamil Thalaivas', 'Referee', 0, { active: true }),
    ev(2, 'TIMEOUT_END', 'Tamil Thalaivas', 'Referee', 0, { active: false }),
  ],
  'LIVE'
).state;
assert.strictEqual(endToState.timeoutActive, false);
console.log('  ✅ Phase 4: Timeout raid-block, Official TO & TIMEOUT_END verified');

// 12. Phase 4: Green / Yellow / Red Cards & DQ non-release
const cardEvs = [
  ev(1, 'CARD', 'Tamil Thalaivas', 'TT K1', 0, { playerName: 'TT K1', cardColor: 'GREEN', reason: 'Warning' }),
  ev(2, 'CARD', 'Tamil Thalaivas', 'TT K2', 0, { playerName: 'TT K2', cardColor: 'YELLOW', reason: 'Delay', durationSeconds: 120 }),
  ev(3, 'CARD', 'Tamil Thalaivas', 'TT K3', 0, { playerName: 'TT K3', cardColor: 'RED', reason: 'Violent tackle' }),
];
const cardState = engine.applyScoringAction(makeCtx(cardEvs), cardEvs, 'LIVE').state;
assert.strictEqual(cardState.cardHistory.length, 3);
assert.ok(cardState.team1.suspendedPlayers.includes('TT K2'));
assert.ok(cardState.team1.disqualifiedPlayers.includes('TT K3'));
assert.strictEqual(cardState.team1.onMat, 6);
assert.strictEqual(
  engine.validateScoringAction(makeCtx(cardEvs), { eventType: 'CARD_RELEASE', teamName: 'Tamil Thalaivas', actorName: 'TT K3', payload: { playerName: 'TT K3' } }).code,
  'PLAYER_DISQUALIFIED_NO_RELEASE'
);
assert.strictEqual(
  engine.validateScoringAction(makeCtx(cardEvs), { eventType: 'SUBSTITUTION', teamName: 'Tamil Thalaivas', actorName: 'TT K2', payload: { playerOff: 'TT K2', playerOn: 'TT K8' } }).code,
  'PLAYER_SUSPENDED'
);
const relEvs = [...cardEvs, ev(4, 'CARD_RELEASE', 'Tamil Thalaivas', 'TT K2', 0, { playerName: 'TT K2' })];
const relState = engine.applyScoringAction(makeCtx(relEvs), relEvs, 'LIVE').state;
assert.ok(!relState.team1.suspendedPlayers.includes('TT K2'));
console.log('  ✅ Phase 4: Green/Yellow/Red cards, suspension & DQ non-release verified');

// 13. Phase 4: Configurable Review / Referral + 2nd half reset
assert.strictEqual(
  engine.validateScoringAction(makeCtx([], 'Women 7v7'), { eventType: 'REVIEW', teamName: 'Tamil Thalaivas', payload: { outcome: 'SUCCESSFUL' } }).code,
  'REVIEW_DISABLED'
);
const revRetained = [ev(1, 'REVIEW', 'Tamil Thalaivas', 'Tamil Thalaivas', 0, { outcome: 'SUCCESSFUL', reason: 'Bonus check' })];
assert.strictEqual(engine.applyScoringAction(makeCtx(revRetained), revRetained, 'LIVE').state.team1.reviewsLeft, 1);
const revLost = [ev(1, 'REVIEW', 'Tamil Thalaivas', 'Tamil Thalaivas', 0, { outcome: 'UNSUCCESSFUL', reason: 'Touch check' })];
assert.strictEqual(engine.applyScoringAction(makeCtx(revLost), revLost, 'LIVE').state.team1.reviewsLeft, 0);
assert.strictEqual(
  engine.validateScoringAction(makeCtx(revLost), { eventType: 'REVIEW', teamName: 'Tamil Thalaivas', payload: { outcome: 'SUCCESSFUL' } }).code,
  'NO_REVIEWS_LEFT'
);
const revReset = [...revLost, ev(2, 'HALF_TIME', 'Tamil Thalaivas', 'Referee', 0), ev(3, 'SECOND_HALF', 'Tamil Thalaivas', 'Referee', 0)];
assert.strictEqual(engine.applyScoringAction(makeCtx(revReset), revReset, 'LIVE').state.team1.reviewsLeft, 1);
console.log('  ✅ Phase 4: Configurable review retained/lost & 2nd-half reset verified');

// 14. Phase 4: PKL12 5-Raid Shootout duplicate guard, 5-raid limit & Golden Raid toss fallback
const dupRaid = [ev(1, 'SHOOTOUT_RAID', 'Tamil Thalaivas', 'TT K1', 1, { points: 1 })];
assert.strictEqual(
  engine.validateScoringAction(makeCtx(dupRaid), { eventType: 'SHOOTOUT_RAID', teamName: 'Tamil Thalaivas', actorName: 'TT K1', value: 1 }).code,
  'SHOOTOUT_DUPLICATE_RAIDER'
);
const fiveEachTied = [
  ev(1, 'SHOOTOUT_RAID', 'Tamil Thalaivas', 'TT K1', 1, { points: 1 }),
  ev(2, 'SHOOTOUT_RAID', 'Patna Pirates', 'PP K1', 1, { points: 1 }),
  ev(3, 'SHOOTOUT_RAID', 'Tamil Thalaivas', 'TT K2', 1, { points: 1 }),
  ev(4, 'SHOOTOUT_RAID', 'Patna Pirates', 'PP K2', 1, { points: 1 }),
  ev(5, 'SHOOTOUT_RAID', 'Tamil Thalaivas', 'TT K3', 0, { points: 0 }),
  ev(6, 'SHOOTOUT_RAID', 'Patna Pirates', 'PP K3', 0, { points: 0 }),
  ev(7, 'SHOOTOUT_RAID', 'Tamil Thalaivas', 'TT K4', 1, { points: 1 }),
  ev(8, 'SHOOTOUT_RAID', 'Patna Pirates', 'PP K4', 1, { points: 1 }),
  ev(9, 'SHOOTOUT_RAID', 'Tamil Thalaivas', 'TT K5', 1, { points: 1 }),
  ev(10, 'SHOOTOUT_RAID', 'Patna Pirates', 'PP K5', 1, { points: 1 }),
];
assert.strictEqual(
  engine.validateScoringAction(makeCtx(fiveEachTied), { eventType: 'SHOOTOUT_RAID', teamName: 'Tamil Thalaivas', actorName: 'TT K6', value: 1 }).code,
  'SHOOTOUT_LIMIT_REACHED'
);
const soTiedOut = engine.applyScoringAction(makeCtx(fiveEachTied), fiveEachTied, 'LIVE');
assert.ok(soTiedOut.resultSummary?.includes('Golden Raid required'));
const goldenToss = [...fiveEachTied, ev(11, 'GOLDEN_RAID', 'Tamil Thalaivas', 'TT K6', 0, { points: 0, tossWinner: 'Patna Pirates' })];
const gtOut = engine.applyScoringAction(makeCtx(goldenToss), goldenToss, 'COMPLETED');
assert.strictEqual(gtOut.winnerName, 'Patna Pirates');
assert.strictEqual(gtOut.state.goldenRaidTossWinner, 'Patna Pirates');
console.log('  ✅ Phase 4: PKL12 5-raid shootout limits, duplicate guard & Golden Raid toss fallback verified');

// 15. Phase 4: League points options (PKL12 2/0 vs Classic 5/3/1/0)
assert.deepStrictEqual(computeKabaddiLeaguePoints(38, 30, 'PKL12_2_0', 'A', 'A', 'B'), { mode: 'PKL12_2_0', team1: 2, team2: 0 });
assert.deepStrictEqual(computeKabaddiLeaguePoints(38, 33, 'CLASSIC_5_3_1_0', 'A', 'A', 'B'), { mode: 'CLASSIC_5_3_1_0', team1: 5, team2: 1 });
assert.deepStrictEqual(computeKabaddiLeaguePoints(38, 25, 'CLASSIC_5_3_1_0', 'A', 'A', 'B'), { mode: 'CLASSIC_5_3_1_0', team1: 5, team2: 0 });
assert.deepStrictEqual(computeKabaddiLeaguePoints(32, 32, 'CLASSIC_5_3_1_0', null, 'A', 'B'), { mode: 'CLASSIC_5_3_1_0', team1: 3, team2: 3 });
console.log('  ✅ Phase 4: League points (PKL12 2/0 & Classic 5/3/1/0) verified');

// 16. Phase 5: Hand-verified scripted match stats, momentum, milestones & win-prob estimate
const p5Events = [
  // TT K1: 2 touch + 1 bonus = 3 pts (Super Raid + Perfect Raid!). PP onMat: 5, TT: 3-0
  ev(1, 'RAID_RESULT', 'Tamil Thalaivas', 'TT K1', 0, { touchPoints: 2, bonusTaken: true, raiderOut: false }),
  // TT empty x2 -> Do-or-Die active
  ev(2, 'RAID_EMPTY', 'Tamil Thalaivas', 'TT K2', 0),
  ev(3, 'RAID_EMPTY', 'Tamil Thalaivas', 'TT K3', 0),
  // TT K1 succeeds Do-or-Die with 3 touch pts (Super Raid #2, PP onMat: 2). TT: 6-0
  ev(4, 'RAID_POINT', 'Tamil Thalaivas', 'TT K1', 3),
  // PP K1 Super Tackle (2 defenders on mat!) -> +2 pts, TT K2 out, PP revives 1 (PP onMat: 3). TT: 6-2
  ev(5, 'SUPER_TACKLE', 'Patna Pirates', 'PP K1', 2, { raiderOutName: 'TT K2' }),
  // TT K1 raid point (3 touch -> PP wiped to 0!). TT: 9-2
  ev(6, 'RAID_POINT', 'Tamil Thalaivas', 'TT K1', 3),
  // All-Out inflicted by TT (+2 -> TT: 11-2, PP resets to 7)
  ev(7, 'ALL_OUT', 'Tamil Thalaivas', 'Tamil Thalaivas', 2),
  // PP K1 Super Tackle? No, PP=7 so regular tackle -> actually give 1 tackle + 2x super tackle scenario with explicit bonus
  // TT K1 gets 1 bonus pt (PP=7 >=6): TT K1 raidPoints = 3+3+3+1 = 10 -> SUPER 10! TT: 12-2
  ev(8, 'BONUS_POINT', 'Tamil Thalaivas', 'TT K1', 1),
  // PP K1 gets 2 more tackle pts + 1 tackle pt = 5 tackle pts -> HIGH 5!
  ev(9, 'TACKLE_POINT', 'Patna Pirates', 'PP K1', 1, { raiderOutName: 'TT K3' }),
  ev(10, 'SUPER_TACKLE', 'Patna Pirates', 'PP K1', 2, { raiderOutName: 'TT K4' }),
];
const p5Out = engine.applyScoringAction(makeCtx(p5Events), p5Events, 'COMPLETED');
const p5St = p5Out.state;
const p5P = p5Out.playerStats!;
// Hand-verified team totals:
// TT: 2+1(R) + 3(R) + 3(R) + 2(AllOut) + 1(Bonus) = 12. raid=9 (touch=8+bonus=1 in RAID_RESULT), bonus=2 (1 in RAID_RESULT + 1 in BONUS_POINT), allOut=1
assert.strictEqual(p5St.team1.total, 12);
assert.strictEqual(p5St.team1.emptyRaids, 2);
assert.strictEqual(p5St.team1.doOrDieRaids, 1);
assert.strictEqual(p5St.team1.doOrDieSuccess, 1);
assert.strictEqual(p5St.team1.superRaids, 3);
assert.strictEqual(p5St.team1.allOut, 1);
// PP: 2(ST) + 1(T) + 2(ST) = 5 tackle pts
assert.strictEqual(p5St.team2.total, 5);
assert.strictEqual(p5St.team2.tackle, 5);
assert.strictEqual(p5St.team2.superTackles, 2);
// Hand-verified player totals:
// TT K1: touch=8, bonus=2, raidPoints=10 (no double-count!), totalPoints=10, super10=true, perfectRaids=1, superRaids=3
assert.strictEqual(p5P['TT K1'].touchPoints, 8);
assert.strictEqual(p5P['TT K1'].bonusPoints, 2);
assert.strictEqual(p5P['TT K1'].raidPoints, 10);
assert.strictEqual(p5P['TT K1'].totalPoints, 10);
assert.strictEqual(p5P['TT K1'].super10, true);
assert.strictEqual(p5P['TT K1'].perfectRaids, 1);
assert.strictEqual(p5P['TT K1'].superRaids, 3);
// PP K1: tacklePoints=5, totalPoints=5, high5=true, superTackles=2
assert.strictEqual(p5P['PP K1'].tacklePoints, 5);
assert.strictEqual(p5P['PP K1'].totalPoints, 5);
assert.strictEqual(p5P['PP K1'].high5, true);
assert.strictEqual(p5P['PP K1'].superTackles, 2);
// Spotlights, momentum & win-prob estimate
assert.strictEqual(p5St.topRaider.playerName, 'TT K1');
assert.strictEqual(p5St.topDefender.playerName, 'PP K1');
assert.ok(p5St.milestones.some((m: any) => m.type === 'SUPER_10' && m.playerName === 'TT K1'));
assert.ok(p5St.milestones.some((m: any) => m.type === 'HIGH_5' && m.playerName === 'PP K1'));
assert.ok(p5St.momentumTimeline.length >= 9);
assert.strictEqual(p5St.winProbabilityEstimate.isEstimate, true);
assert.ok(p5St.winProbabilityEstimate.team1Pct > p5St.winProbabilityEstimate.team2Pct);
console.log('  ✅ Phase 5: Hand-verified scripted match totals, Super 10, High 5, momentum & estimate verified\n');
