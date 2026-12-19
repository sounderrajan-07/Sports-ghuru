import assert from 'assert';
import { CricketRuleEngine } from './cricket.engine.js';
import { LineupPlayerInput, MatchEngineContext } from './types.js';

const engine = new CricketRuleEngine();

function makeXI(prefix: string, extra?: Partial<LineupPlayerInput>): LineupPlayerInput[] {
  return Array.from({ length: 11 }).map((_, idx) => ({
    playerName: `${prefix} Player ${idx + 1}`,
    jerseyNumber: idx + 1,
    role: idx === 0 ? 'Wicketkeeper-Batter' : idx < 6 ? 'Batter' : 'Fast Bowler',
    isCaptain: idx === 0,
    isViceCaptain: idx === 1,
    isWicketkeeper: idx === 0,
    lineupStatus: 'STARTING',
    eligibilityStatus: 'ELIGIBLE',
    ...(idx === 5 ? extra : {}),
  }));
}

function makeCtx(overrides: Partial<MatchEngineContext> = {}): MatchEngineContext {
  const rules = engine.getDefaultRules('T10', 'OFFICIAL');
  return {
    matchId: 'match-cricket-1',
    sport: 'Cricket',
    format: 'T10',
    status: 'LIVE',
    team1Name: 'Super Kings',
    team2Name: 'Royals XI',
    rulesConfig: rules,
    ruleProfileType: 'OFFICIAL',
    ruleSnapshot: rules,
    team1Lineup: makeXI('SK'),
    team2Lineup: makeXI('RY'),
    events: [],
    state: {},
    stateVersion: 1,
    lineupConfirmed: true,
    tossWinner: 'Super Kings',
    tossDecision: 'Bat First',
    ...overrides,
  };
}

function ev(seq: number, eventType: string, actorName: string, secondaryActorName: string, value: number, payload: any = {}, extra: any = {}) {
  return {
    id: `ev-${seq}`,
    sequenceNo: seq,
    sport: 'Cricket',
    eventType,
    actorName,
    secondaryActorName,
    teamName: 'Super Kings',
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

console.log('🏏 Running Cricket Rule Engine Tests...');

test('1. Reject incomplete standard XI (10 players instead of 11)', () => {
  const ctx = makeCtx();
  const res = engine.validateStartingLineup(makeXI('SK').slice(0, 10), ctx.ruleSnapshot, 'Super Kings');
  assert.strictEqual(res.valid, false);
  assert.strictEqual(res.code, 'INCOMPLETE_LINEUP');
});

test('2. Reject lineup without required wicketkeeper', () => {
  const xi = makeXI('SK').map((p) => ({ ...p, isWicketkeeper: false, role: 'Batter' }));
  const res = engine.validateStartingLineup(xi, makeCtx().ruleSnapshot, 'Super Kings');
  assert.strictEqual(res.valid, false);
  assert.strictEqual(res.code, 'WICKETKEEPER_REQUIRED');
});

test('3. Reject duplicate players in lineup', () => {
  const xi = makeXI('SK');
  xi[2].playerName = xi[0].playerName;
  const res = engine.validateStartingLineup(xi, makeCtx().ruleSnapshot, 'Super Kings');
  assert.strictEqual(res.valid, false);
  assert.strictEqual(res.code, 'DUPLICATE_PLAYER');
});

test('4. Reject lineup without a captain when required', () => {
  const xi = makeXI('SK').map((p) => ({ ...p, isCaptain: false }));
  const res = engine.validateStartingLineup(xi, makeCtx().ruleSnapshot, 'Super Kings');
  assert.strictEqual(res.valid, false);
  assert.strictEqual(res.code, 'CAPTAIN_REQUIRED');
});

test('5. Reject identical captain and vice-captain', () => {
  const xi = makeXI('SK').map((p, idx) => ({ ...p, isCaptain: idx === 0, isViceCaptain: idx === 0 }));
  const res = engine.validateStartingLineup(xi, makeCtx().ruleSnapshot, 'Super Kings');
  assert.strictEqual(res.valid, false);
  assert.strictEqual(res.code, 'SAME_CAPTAIN_AND_VC');
});

test('6. Reject incoming batter when no dismissal or retirement exists', () => {
  const ctx = makeCtx({
    events: [ev(1, 'BALL', 'SK Player 1', 'RY Player 2', 1, { runsOffBat: 1, striker: 'SK Player 1', bowler: 'RY Player 2' })],
  });
  const res = engine.validateScoringAction(ctx, {
    eventType: 'SET_PLAYERS',
    payload: { striker: 'SK Player 3', nonStriker: 'SK Player 1' },
  });
  assert.strictEqual(res.valid, false);
  assert.strictEqual(res.code, 'ILLEGAL_BATTER_REPLACEMENT');
});

test('7 & 8. Allow valid new batter after wicket and reject dismissed batter returning', () => {
  const wEv = ev(1, 'BALL', 'SK Player 1', 'RY Player 2', 0, {
    runsOffBat: 0,
    isWicket: true,
    wicketType: 'Bowled',
    dismissedBatter: 'SK Player 1',
    nextBatter: 'SK Player 3',
    striker: 'SK Player 1',
    bowler: 'RY Player 2',
  });
  const ctx = makeCtx({ events: [wEv] });
  const out = engine.applyScoringAction(ctx, ctx.events, 'LIVE');
  assert.strictEqual(out.state.innings[0].striker, 'SK Player 3');

  const returnRes = engine.validateScoringAction(ctx, {
    eventType: 'BALL',
    actorName: 'SK Player 1',
    secondaryActorName: 'RY Player 2',
    value: 1,
    payload: { runsOffBat: 1 },
  });
  assert.strictEqual(returnRes.valid, false);
  assert.strictEqual(returnRes.code, 'DISMISSED_BATTER_RETURN');
});

test('9 & 10. Allow retired-hurt return after wicket & reject retired-out return', () => {
  const ctxHurt = makeCtx({
    events: [
      ev(1, 'BALL', 'SK Player 1', 'RY Player 2', 4, { runsOffBat: 4 }),
      ev(2, 'RETIRE_HURT', 'SK Player 1', '', 0, { batter: 'SK Player 1', nextBatter: 'SK Player 3' }),
      ev(3, 'BALL', 'SK Player 3', 'RY Player 2', 0, { isWicket: true, wicketType: 'Caught', dismissedBatter: 'SK Player 3', bowler: 'RY Player 2' }),
    ],
  });
  const retHurt = engine.validateScoringAction(ctxHurt, { eventType: 'RETURN_RETIRED_HURT', actorName: 'SK Player 1' });
  assert.strictEqual(retHurt.valid, true);
  const appliedHurt = engine.applyScoringAction(ctxHurt, [
    ...ctxHurt.events,
    ev(4, 'RETURN_RETIRED_HURT', 'SK Player 1', '', 0, { batter: 'SK Player 1' }),
  ], 'LIVE');
  const p1Card = appliedHurt.state.innings[0].battingCard.find((b: any) => b.playerName === 'SK Player 1');
  assert.strictEqual(p1Card.runs, 4);

  const ctxOut = makeCtx({
    events: [ev(1, 'RETIRE_OUT', 'SK Player 1', '', 0, { batter: 'SK Player 1', nextBatter: 'SK Player 3' })],
  });
  const retOut = engine.validateScoringAction(ctxOut, { eventType: 'SET_PLAYERS', payload: { striker: 'SK Player 1', nonStriker: 'SK Player 2' } });
  assert.strictEqual(retOut.valid, false);
  assert.strictEqual(retOut.code, 'RETIRED_OUT_RETURN');
});

test('11. Reject ineligible or non-squad bowler (and Wicketkeeper)', () => {
  const xi2 = makeXI('RY');
  xi2[6].eligibilityStatus = 'SUSPENDED';
  const ctx = makeCtx({ team2Lineup: xi2 });
  const nonSquad = engine.validateScoringAction(ctx, { eventType: 'BALL', actorName: 'SK Player 1', secondaryActorName: 'Outsider', value: 0 });
  assert.strictEqual(nonSquad.valid, false);
  assert.strictEqual(nonSquad.code, 'PLAYER_NOT_IN_BOWLING_XI');

  const susp = engine.validateScoringAction(ctx, { eventType: 'BALL', actorName: 'SK Player 1', secondaryActorName: 'RY Player 7', value: 0 });
  assert.strictEqual(susp.valid, false);
  assert.strictEqual(susp.code, 'BOWLER_INELIGIBLE');

  const wk = engine.validateScoringAction(ctx, { eventType: 'BALL', actorName: 'SK Player 1', secondaryActorName: 'RY Player 1', value: 0 });
  assert.strictEqual(wk.valid, false);
  assert.strictEqual(wk.code, 'WICKETKEEPER_BOWL_RESTRICTED');
});

test('12. Reject bowler bowling consecutive overs', () => {
  const balls = Array.from({ length: 6 }).map((_, i) =>
    ev(i + 1, 'BALL', 'SK Player 1', 'RY Player 7', 0, { runsOffBat: 0, bowler: 'RY Player 7' })
  );
  const ctx = makeCtx({ events: balls });
  const res = engine.validateScoringAction(ctx, { eventType: 'BALL', actorName: 'SK Player 2', secondaryActorName: 'RY Player 7', value: 1 });
  assert.strictEqual(res.valid, false);
  assert.strictEqual(res.code, 'CONSECUTIVE_OVER_ILLEGAL');
});

test('13. Reject bowler exceeding max overs quota (T10 max = 2 overs)', () => {
  const over1 = Array.from({ length: 6 }).map((_, i) => ev(i + 1, 'BALL', 'SK Player 1', 'RY Player 7', 0, { runsOffBat: 0, bowler: 'RY Player 7' }));
  const over2 = Array.from({ length: 6 }).map((_, i) => ev(i + 7, 'BALL', 'SK Player 2', 'RY Player 8', 0, { runsOffBat: 0, bowler: 'RY Player 8' }));
  const over3 = Array.from({ length: 6 }).map((_, i) => ev(i + 13, 'BALL', 'SK Player 1', 'RY Player 7', 0, { runsOffBat: 0, bowler: 'RY Player 7' }));
  const over4 = Array.from({ length: 6 }).map((_, i) => ev(i + 19, 'BALL', 'SK Player 2', 'RY Player 8', 0, { runsOffBat: 0, bowler: 'RY Player 8' }));
  const ctx = makeCtx({ events: [...over1, ...over2, ...over3, ...over4] });
  const res = engine.validateScoringAction(ctx, { eventType: 'BALL', actorName: 'SK Player 1', secondaryActorName: 'RY Player 7', value: 0 });
  assert.strictEqual(res.valid, false);
  assert.strictEqual(res.code, 'BOWLER_MAX_OVERS_EXCEEDED');
});

test('14. Correctly handle interrupted over bowler change with reason', () => {
  const partial = [
    ev(1, 'BALL', 'SK Player 1', 'RY Player 7', 1, { runsOffBat: 1, bowler: 'RY Player 7' }),
    ev(2, 'BALL', 'SK Player 2', 'RY Player 7', 0, { runsOffBat: 0, bowler: 'RY Player 7' }),
  ];
  const ctx = makeCtx({ events: partial });
  const illegalSwitch = engine.validateScoringAction(ctx, { eventType: 'BALL', actorName: 'SK Player 2', secondaryActorName: 'RY Player 8', value: 0 });
  assert.strictEqual(illegalSwitch.valid, false);
  assert.strictEqual(illegalSwitch.code, 'MID_OVER_BOWLER_CHANGE_REQUIRES_REASON');

  const validSwitch = engine.validateScoringAction(ctx, {
    eventType: 'CHANGE_BOWLER',
    reason: 'Bowler ankle injury',
    payload: { bowler: 'RY Player 8' },
  });
  assert.strictEqual(validSwitch.valid, true);
});

test('15-20 & 22 & 27. Wides, No-Balls, Extras, Bowling runs, Run-Out vs Bowled, Reversal & Reconciliation', () => {
  const events = [
    ev(1, 'BALL', 'SK Player 1', 'RY Player 7', 1, { runsOffBat: 0, isWide: true, extraRuns: 1 }),
    ev(2, 'BALL', 'SK Player 1', 'RY Player 7', 1, { runsOffBat: 0, isNoBall: true, extraRuns: 1 }),
    ev(3, 'BALL', 'SK Player 1', 'RY Player 7', 4, { runsOffBat: 4 }),
    ev(4, 'BALL', 'SK Player 1', 'RY Player 7', 2, { runsOffBat: 2, isBye: true }),
    ev(5, 'BALL', 'SK Player 1', 'RY Player 7', 0, { runsOffBat: 0, isWicket: true, wicketType: 'Run Out', dismissedBatter: 'SK Player 1', nextBatter: 'SK Player 3' }),
    ev(6, 'BALL', 'SK Player 3', 'RY Player 7', 0, { runsOffBat: 0, isWicket: true, wicketType: 'Bowled', dismissedBatter: 'SK Player 3', nextBatter: 'SK Player 4' }),
  ];
  const ctx = makeCtx({ events });
  const out = engine.applyScoringAction(ctx, events, 'LIVE');
  const inn = out.state.innings[0];
  assert.strictEqual(inn.legalBalls, 4); // wide + nb excluded
  assert.strictEqual(inn.runs, 8); // 1 wd + 1 nb + 4 bat + 2 byes
  assert.strictEqual(inn.extras.wides, 1);
  assert.strictEqual(inn.extras.noBalls, 1);
  assert.strictEqual(inn.extras.byes, 2);
  const bw = inn.bowlingCard[0];
  assert.strictEqual(bw.runsConceded, 6); // 1 wd + 1 nb + 4 bat (2 byes excluded!)
  assert.strictEqual(bw.wickets, 1); // Run Out NOT credited to bowler; Bowled IS credited

  // Test reversal (undo last ball)
  const reverted = events.map((e, i) => (i === events.length - 1 ? { ...e, isReverted: true } : e));
  const outUndo = engine.applyScoringAction(ctx, reverted, 'LIVE');
  assert.strictEqual(outUndo.state.innings[0].wickets, 1);
  assert.strictEqual(outUndo.state.innings[0].legalBalls, 3);
});

test('25 & 26. Correctly complete innings and match chase', () => {
  const rules = engine.getDefaultRules('CUSTOM', 'FRIENDLY', { overs: 1, playersPerSide: 3, wicketsLimit: 2 });
  const events = [
    ev(1, 'BALL', 'SK Player 1', 'RY Player 7', 6, { runsOffBat: 6 }),
    ev(2, 'BALL', 'SK Player 1', 'RY Player 7', 0, { runsOffBat: 0, isWicket: true, wicketType: 'Bowled', dismissedBatter: 'SK Player 1', nextBatter: 'SK Player 3' }),
    ev(3, 'BALL', 'SK Player 3', 'RY Player 7', 0, { runsOffBat: 0, isWicket: true, wicketType: 'Bowled', dismissedBatter: 'SK Player 3' }),
    ev(4, 'START_INNINGS', 'RY Player 1', 'SK Player 7', 0, { inningsNumber: 2, battingTeam: 'Royals XI', striker: 'RY Player 1', nonStriker: 'RY Player 2', bowler: 'SK Player 7' }),
    ev(5, 'BALL', 'RY Player 1', 'SK Player 7', 6, { runsOffBat: 6 }),
    ev(6, 'BALL', 'RY Player 1', 'SK Player 7', 1, { runsOffBat: 1 }),
  ];
  const ctx = makeCtx({ format: 'CUSTOM', rulesConfig: rules, ruleSnapshot: rules, events });
  const out = engine.applyScoringAction(ctx, events, 'LIVE');
  assert.strictEqual(out.state.innings[0].isCompleted, true);
  assert.strictEqual(out.state.innings[1].isCompleted, true);
  assert.strictEqual(out.winnerName, 'Royals XI');
});

test('28. applyScoringAction emits batting, bowling & fielding playerStats with athleteProfileId and recomputes cleanly on undo', () => {
  const t1 = makeXI('SK').map((p, idx) => ({ ...p, athleteProfileId: `ath-sk-${idx + 1}` }));
  const t2 = makeXI('RY').map((p, idx) => ({ ...p, athleteProfileId: `ath-ry-${idx + 1}` }));
  const events = [
    ev(1, 'BALL', 'SK Player 1', 'RY Player 7', 6, { runsOffBat: 6, shotZone: 'Straight' }),
    ev(2, 'BALL', 'SK Player 1', 'RY Player 7', 4, { runsOffBat: 4, shotZone: 'Covers' }),
    ev(3, 'BALL', 'SK Player 1', 'RY Player 7', 0, {
      runsOffBat: 0,
      isWicket: true,
      wicketType: 'Caught',
      dismissedBatter: 'SK Player 1',
      fielderName: 'RY Player 3',
      nextBatter: 'SK Player 3',
    }),
    ev(4, 'BALL', 'SK Player 3', 'RY Player 7', 1, {
      runsOffBat: 1,
      isWicket: true,
      wicketType: 'Run Out',
      dismissedBatter: 'SK Player 3',
      fielderName: 'RY Player 4',
      nextBatter: 'SK Player 4',
    }),
  ];
  const ctx = makeCtx({ team1Lineup: t1, team2Lineup: t2, events });
  const out = engine.applyScoringAction(ctx, events, 'COMPLETED');

  assert.ok(out.playerStats && Object.keys(out.playerStats).length > 0, 'playerStats should be emitted');

  const p1 = out.playerStats['SK Player 1'];
  assert.ok(p1, 'SK Player 1 stats present');
  assert.strictEqual(p1.athleteProfileId, 'ath-sk-1');
  assert.strictEqual(p1.runs, 10);
  assert.strictEqual(p1.balls, 3);
  assert.strictEqual(p1.fours, 1);
  assert.strictEqual(p1.sixes, 1);
  assert.strictEqual(p1.dismissals, 1);

  const bowler = out.playerStats['RY Player 7'];
  assert.ok(bowler, 'Bowler stats present');
  assert.strictEqual(bowler.athleteProfileId, 'ath-ry-7');
  assert.strictEqual(bowler.wickets, 1); // Caught credited, Run Out excluded
  assert.strictEqual(bowler.runsConceded, 11);
  assert.strictEqual(bowler.ballsBowled, 4);

  const catcher = out.playerStats['RY Player 3'];
  assert.strictEqual(catcher?.athleteProfileId, 'ath-ry-3');
  assert.strictEqual(catcher?.catches, 1);

  const runOutFielder = out.playerStats['RY Player 4'];
  assert.strictEqual(runOutFielder?.athleteProfileId, 'ath-ry-4');
  assert.strictEqual(runOutFielder?.runOuts, 1);

  // Undo last ball (Run Out) and ensure fielding & batter stats recalculate cleanly
  const undone = events.map((e, i) => (i === 3 ? { ...e, isReverted: true } : e));
  const afterUndo = engine.applyScoringAction(ctx, undone, 'LIVE');
  const roAfter = afterUndo.playerStats?.['RY Player 4'];
  assert.strictEqual(roAfter?.runOuts || 0, 0);
  const p3After = afterUndo.playerStats?.['SK Player 3'];
  assert.strictEqual(p3After?.runs || 0, 0);
});

console.log(`\n🎉 Cricket Engine Suite Passed: ${passed} test groups verified.\n`);
