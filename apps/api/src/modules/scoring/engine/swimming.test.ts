import assert from 'assert';
import {
  computeFinaPoints,
  computeSwimmingProgression,
  computeSwimmingTeamPointsAndMedals,
  rankSwimmingResults,
  seedSwimmingHeats,
  SwimmingRuleEngine,
  validateRelayDeclaration,
} from './swimming.engine.js';
import { MatchEngineContext } from './types.js';

const engine = new SwimmingRuleEngine();
const ev = (seq: number, eventType: string, teamName: string, actorName: string, payload: any = {}) => ({
  id: `sw-${seq}`,
  sequenceNo: seq,
  sport: 'Swimming',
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

const baseCtx = (rules: any): MatchEngineContext => ({
  matchId: 'sw-1',
  sport: 'Swimming',
  format: '100m Freestyle',
  status: 'LIVE',
  team1Name: 'Chennai AC',
  team2Name: 'Coimbatore SC',
  rulesConfig: rules,
  ruleProfileType: 'OFFICIAL',
  ruleSnapshot: rules,
  team1Lineup: [],
  team2Lineup: [],
  events: [],
  state: {},
  stateVersion: 1,
  lineupConfirmed: true,
});

console.log('🏊 Running Swimming v3.0.0 Rule Engine Tests...');

// 1. Seeding: fastest centre lanes, NT slowest, heats slowest -> fastest
{
  const heats = seedSwimmingHeats([
    { swimmerName: 'NT1', entryTimeSeconds: null },
    { swimmerName: 'Slow', entryTimeSeconds: 60.0 },
    { swimmerName: 'Fast', entryTimeSeconds: 49.5 },
    { swimmerName: 'Mid', entryTimeSeconds: 53.0 },
  ], 8);
  assert.strictEqual(heats.length, 1);
  const fastLane = heats[0].find((s) => s.swimmerName === 'Fast')!.lane;
  assert.strictEqual(fastLane, 4); // centre lane!
  const ntLane = heats[0].find((s) => s.swimmerName === 'NT1')!.lane;
  assert.strictEqual(ntLane, 6); // last/outer slot, never centre
  console.log('  ✅ Seeding (fastest centre lane 4, NT slowest) verified');
}

// 2 & 3. False start & stroke DQ code enforcement
{
  const r = engine.getDefaultRules('100m Breaststroke');
  assert.strictEqual(engine.validateScoringAction(baseCtx(r), { eventType: 'DQ', actorName: 'S1' }).code, 'DQ_CODE_REQUIRED');
  const out = engine.applyScoringAction(
    {
      ...baseCtx(r),
      events: [
        ev(1, 'FALSE_START', 'Club', 'S1'),
        ev(2, 'DQ', 'Club', 'S2', { dqCode: 'BREAST_ONE_HAND_TOUCH' }),
        ev(3, 'SWIM_RESULT', 'Club', 'S3', { timeSeconds: 62.10, timingType: 'AUTO' }),
      ],
    },
    [
      ev(1, 'FALSE_START', 'Club', 'S1'),
      ev(2, 'DQ', 'Club', 'S2', { dqCode: 'BREAST_ONE_HAND_TOUCH' }),
      ev(3, 'SWIM_RESULT', 'Club', 'S3', { timeSeconds: 62.10, timingType: 'AUTO' }),
    ],
    'LIVE'
  ).state;
  assert.strictEqual(out.results[0].swimmerName, 'S3');
  assert.strictEqual(out.results[0].place, 1);
  assert.strictEqual(out.results[1].place, null);
  console.log('  ✅ False start DQ & stroke DQ code enforcement verified');
}

// 4. Shared tie placing (1, 1, 3) & swim-off trigger
{
  const ranked = rankSwimmingResults([
    { swimmerName: 'A', timeSeconds: 50.00, status: 'OK' },
    { swimmerName: 'B', timeSeconds: 50.00, status: 'OK' },
    { swimmerName: 'C', timeSeconds: 50.50, status: 'OK' },
  ]);
  assert.deepStrictEqual(ranked.map((r) => r.place), [1, 1, 3]);
  const prog = computeSwimmingProgression([
    { swimmerName: 'A', timeSeconds: 50.0, status: 'OK' },
    { swimmerName: 'B', timeSeconds: 51.0, status: 'OK' },
    { swimmerName: 'C', timeSeconds: 51.0, status: 'OK' },
  ], 2, 1);
  assert.strictEqual(prog.swimOffRequired, true);
  console.log('  ✅ Shared tie placing (1, 1, 3) & swim-off trigger verified');
}

// 5 & 6. Relay duplicate swimmer blocked + LC/SC & manual-time record guard
{
  const badRelay = validateRelayDeclaration([
    { teamName: 'Team A', swimmers: ['P1', 'P2', 'P3', 'P4'] },
    { teamName: 'Team B', swimmers: ['P4', 'P5', 'P6', 'P7'] },
  ]);
  assert.strictEqual(badRelay.code, 'SWIMMER_ALREADY_IN_RELAY');

  const rLC = engine.getDefaultRules('100m Free', 'OFFICIAL', { presetKey: 'WA_SENIOR_LC', meetRecord: 50.0 });
  assert.strictEqual(engine.validateScoringAction(baseCtx(rLC), { eventType: 'CLAIM_RECORD', payload: { course: 'SC_25M', timingType: 'AUTO' } }).code, 'COURSE_MISMATCH');
  assert.strictEqual(engine.validateScoringAction(baseCtx(rLC), { eventType: 'CLAIM_RECORD', payload: { course: 'LC_50M', timingType: 'MANUAL' } }).code, 'MANUAL_TIME_RECORD_BLOCKED');
  console.log('  ✅ Relay duplicate block & LC/SC + manual-time record guards verified');
}

// 7 & 8. FINA points & Team points (9-7-6-5-4-3-2-1, relay ×2)
{
  assert.strictEqual(computeFinaPoints(50.0, 50.0), 1000);
  const tally = computeSwimmingTeamPointsAndMedals([
    { isRelay: false, results: [{ swimmerName: 'A', club: 'C1', timeSeconds: 50, status: 'OK' }, { swimmerName: 'B', club: 'C2', timeSeconds: 51, status: 'OK' }] },
    { isRelay: true, results: [{ swimmerName: 'R2', club: 'C2', timeSeconds: 200, status: 'OK' }, { swimmerName: 'R1', club: 'C1', timeSeconds: 202, status: 'OK' }] },
  ]);
  assert.strictEqual(tally[0].club, 'C2'); // 7 + 18 = 25 vs 9 + 14 = 23
  assert.strictEqual(tally[0].points, 25);
  console.log('  ✅ FINA points (1000 at WR) & relay ×2 team points (9-7-6-5-4-3-2-1) verified\n');
}
