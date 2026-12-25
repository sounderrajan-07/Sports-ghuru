import assert from 'assert';
import {
  computeHockeyCarryOverSuspensions,
  HockeyRuleEngine,
  sortHockeyStandings,
} from './hockey.engine.js';
import { LineupPlayerInput, MatchEngineContext } from './types.js';

const engine = new HockeyRuleEngine();
const ev = (seq: number, eventType: string, teamName: string, actorName: string, payload: any = {}, secondaryActorName?: string) => ({
  id: `hk-${seq}`,
  sequenceNo: seq,
  sport: 'Hockey',
  eventType,
  actorName,
  secondaryActorName: secondaryActorName || null,
  teamName,
  value: 1,
  payloadJson: JSON.stringify(payload),
  commentary: eventType,
  isReverted: false,
  createdAt: new Date(),
});

const mkXI = (prefix: string): LineupPlayerInput[] =>
  Array.from({ length: 11 }, (_, i) => ({
    playerName: `${prefix}${i + 1}`,
    role: i === 0 ? 'GK' : 'FWD',
    lineupStatus: 'STARTING',
    isCaptain: i === 1,
    eligibilityStatus: 'ELIGIBLE',
  }));

const baseCtx = (rules: any): MatchEngineContext => ({
  matchId: 'hk-1',
  sport: 'Hockey',
  format: 'FIH 4x15',
  status: 'LIVE',
  team1Name: 'India',
  team2Name: 'Australia',
  tossWinner: 'India',
  rulesConfig: rules,
  ruleProfileType: 'OFFICIAL',
  ruleSnapshot: rules,
  team1Lineup: mkXI('IND'),
  team2Lineup: mkXI('AUS'),
  events: [],
  state: {},
  stateVersion: 1,
  lineupConfirmed: true,
});

console.log('🏑 Running Field Hockey v3.0.0 Rule Engine Tests...');

// 1. Circle rule + goal types + assist
{
  const r = engine.getDefaultRules('FIH 4x15');
  const blocked = engine.validateScoringAction(baseCtx(r), {
    eventType: 'FIELD_GOAL',
    teamName: 'India',
    actorName: 'IND2',
    payload: { outsideCircle: true, circleTouch: false },
  });
  assert.strictEqual(blocked.code, 'GOAL_OUTSIDE_CIRCLE');
  const evs = [
    ev(1, 'FIELD_GOAL', 'India', 'IND2', {}, 'IND3'),
    ev(2, 'PC_AWARDED', 'India', 'IND4'),
    ev(3, 'PC_GOAL', 'India', 'IND4'),
    ev(4, 'PENALTY_STROKE_GOAL', 'Australia', 'AUS2'),
  ];
  const out = engine.applyScoringAction({ ...baseCtx(r), events: evs }, evs, 'LIVE');
  assert.strictEqual(out.state.team1.goals, 2);
  assert.strictEqual(out.state.team2.goals, 1);
  assert.strictEqual(out.playerStats!.IND3.assists, 1);
  assert.strictEqual(out.state.team1.pcConversionPct, 100);
  console.log('  ✅ Circle rule, goal types (Field/PC/PS), assist & PC% verified');
}

// 2 & 3. PC awarded at quarter expiry prolongs quarter until sequence ends
{
  const r = engine.getDefaultRules('FIH 4x15');
  const evs = [ev(1, 'PC_AWARDED', 'India', 'IND2')];
  const blocked = engine.validateScoringAction({ ...baseCtx(r), events: evs }, { eventType: 'END_PERIOD' });
  assert.strictEqual(blocked.code, 'PROLONGED_TIME_ACTIVE');
  const afterSave = [...evs, ev(2, 'PC_SAVED', 'India', 'AUS1')];
  assert.strictEqual(engine.validateScoringAction({ ...baseCtx(r), events: afterSave }, { eventType: 'END_PERIOD' }).valid, true);
  console.log('  ✅ Prolonged quarter during active PC/PS verified');
}

// 4 & 8. Green 2m, Yellow >=5m, Red no-replace + carry-over
{
  const r = engine.getDefaultRules('FIH 4x15');
  const badY = engine.validateScoringAction(baseCtx(r), { eventType: 'CARD', teamName: 'India', actorName: 'IND5', payload: { cardType: 'YELLOW', durationMinutes: 3 } });
  assert.strictEqual(badY.code, 'INVALID_YELLOW_DURATION');
  const evs = [
    ev(1, 'CARD', 'India', 'IND5', { cardType: 'GREEN', reason: 'Foot' }),
    ev(2, 'CARD', 'Australia', 'AUS5', { cardType: 'YELLOW', durationMinutes: 5, reason: 'Stick' }),
    ev(3, 'CARD', 'India', 'IND6', { cardType: 'RED', reason: 'Dangerous' }),
  ];
  const st = engine.applyScoringAction({ ...baseCtx(r), events: evs }, evs, 'LIVE').state;
  assert.strictEqual(st.team1.activeCount, 9); // 1 green + 1 red
  assert.strictEqual(st.team2.activeCount, 10);
  const subSusp = engine.validateScoringAction({ ...baseCtx(r), events: evs }, { eventType: 'SUBSTITUTION', teamName: 'India', actorName: 'IND5', secondaryActorName: 'IND12' });
  assert.strictEqual(subSusp.code, 'PLAYER_SUSPENDED');
  const noRelRed = engine.validateScoringAction({ ...baseCtx(r), events: evs }, { eventType: 'RELEASE_SUSPENSION', teamName: 'India', actorName: 'IND6' });
  assert.strictEqual(noRelRed.code, 'RED_CARD_NO_RELEASE');
  assert.strictEqual(computeHockeyCarryOverSuspensions(st.cards).length, 1);
  console.log('  ✅ Green 2m / Yellow ≥5m / Red DQ + carry-over verified');
}

// 5 & 6. Rolling sub blocked during PC setup + Referral retain/consume
{
  const r = engine.getDefaultRules('FIH 4x15');
  const pcEvs = [ev(1, 'PC_AWARDED', 'India', 'IND2')];
  assert.strictEqual(
    engine.validateScoringAction({ ...baseCtx(r), events: pcEvs }, { eventType: 'SUBSTITUTION', teamName: 'India', actorName: 'IND3', secondaryActorName: 'IND12' }).code,
    'SUB_BLOCKED_DURING_PC'
  );
  const refEvs = [
    ev(1, 'REFERRAL', 'India', 'IND2', { outcome: 'SUCCESSFUL' }),
    ev(2, 'REFERRAL', 'India', 'IND2', { outcome: 'UNSUCCESSFUL' }),
  ];
  const refSt = engine.applyScoringAction({ ...baseCtx(r), events: refEvs }, refEvs, 'LIVE').state;
  assert.strictEqual(refSt.team1.referralsLeft, 0);
  assert.strictEqual(engine.validateScoringAction({ ...baseCtx(r), events: refEvs }, { eventType: 'REFERRAL', teamName: 'India' }).code, 'NO_REFERRALS_LEFT');
  console.log('  ✅ PC sub block & video referral retained/lost verified');
}

// 7. Shoot-out (early finish, kept separate from match score)
{
  const r = engine.getDefaultRules('FIH 4x15');
  const evs = [
    ev(1, 'FIELD_GOAL', 'India', 'IND2'),
    ev(2, 'FIELD_GOAL', 'Australia', 'AUS2'),
    ev(3, 'SHOOTOUT_GOAL', 'India', 'IND2'),
    ev(4, 'SHOOTOUT_MISS', 'Australia', 'AUS2'),
    ev(5, 'SHOOTOUT_GOAL', 'India', 'IND3'),
    ev(6, 'SHOOTOUT_MISS', 'Australia', 'AUS3'),
    ev(7, 'SHOOTOUT_GOAL', 'India', 'IND4'),
    ev(8, 'SHOOTOUT_MISS', 'Australia', 'AUS4'),
  ];
  const out = engine.applyScoringAction({ ...baseCtx(r), events: evs }, evs, 'LIVE');
  assert.strictEqual(out.state.team1.goals, 1); // SO NEVER added to match goals!
  assert.strictEqual(out.state.team2.goals, 1);
  assert.strictEqual(out.state.shootout.winner, 'India');
  assert.ok(String(out.resultSummary).includes('3-0 SO'));
  console.log('  ✅ Shoot-out early finish & match-score separation verified');
}

// 9. Hat-trick, Clean Sheet & FIH standings tie-break
{
  const r = engine.getDefaultRules('FIH 4x15');
  const evs = [
    ev(1, 'FIELD_GOAL', 'India', 'IND2'),
    ev(2, 'PC_GOAL', 'India', 'IND2'),
    ev(3, 'PENALTY_STROKE_GOAL', 'India', 'IND2'),
  ];
  const out = engine.applyScoringAction({ ...baseCtx(r), events: evs }, evs, 'COMPLETED');
  const codes = out.state.milestones.map((m: any) => m.code);
  assert.ok(codes.includes('HATTRICK'));
  assert.ok(codes.includes('CLEAN_SHEET'));
  const table = sortHockeyStandings([
    { teamName: 'Team B', points: 6, won: 2, drawn: 0, lost: 1, gf: 5, ga: 3 },
    { teamName: 'Team A', points: 6, won: 2, drawn: 0, lost: 1, gf: 8, ga: 2 },
  ]);
  assert.strictEqual(table[0].teamName, 'Team A');
  console.log('  ✅ Hat-trick, Clean Sheet & FIH standings tie-breaks verified\n');
}
