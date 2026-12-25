import assert from 'assert';
import {
  allocateSeededLanes,
  AthleticsRuleEngine,
  computeAthleticsTeamPointsAndMedals,
  computeCombinedEventPoints,
  computeHorizontalPlacing,
  computeTrackProgression,
  computeVerticalCountback,
} from './athletics.engine.js';
import { MatchEngineContext } from './types.js';

const engine = new AthleticsRuleEngine();
const ev = (seq: number, eventType: string, teamName: string, actorName: string, payload: any = {}) => ({
  id: `ath-${seq}`,
  sequenceNo: seq,
  sport: 'Athletics',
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
  matchId: 'ath-1',
  sport: 'Athletics',
  format: '100m',
  status: 'LIVE',
  team1Name: 'Chennai AC',
  team2Name: 'Madurai TC',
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

console.log('🏃 Running Athletics (Track & Field) v3.0.0 Rule Engine Tests...');

// 1. Seeded lane draw + Q/q progression incl. tie for last q
{
  const lanes = allocateSeededLanes([
    { athleteName: 'Slow', entryMark: 11.2 },
    { athleteName: 'Fast', entryMark: 10.1 },
    { athleteName: 'Unseeded' },
  ]);
  assert.strictEqual(lanes[0].lane, 4); // top seed gets centre lane 4
  assert.strictEqual(lanes[2].seed, null); // unseeded never top-seeded

  const prog = computeTrackProgression([
    { heatNo: 1, athleteName: 'A1', timeSeconds: 10.10, status: 'OK' },
    { heatNo: 1, athleteName: 'A2', timeSeconds: 10.30, status: 'OK' },
    { heatNo: 1, athleteName: 'A3', timeSeconds: 10.40, status: 'OK' },
    { heatNo: 2, athleteName: 'B1', timeSeconds: 10.15, status: 'OK' },
    { heatNo: 2, athleteName: 'B2', timeSeconds: 10.35, status: 'OK' },
    { heatNo: 2, athleteName: 'B3', timeSeconds: 10.40, status: 'OK' },
  ], 2, 1, { tieMode: 'BOTH_ADVANCE' });
  assert.strictEqual(prog.autoQualifiers.length, 4);
  assert.strictEqual(prog.fastestQualifiers.length, 2); // tie at 10.40 both advance!
  console.log('  ✅ Seeded lane draw & Q/q progression (incl. tie for last q) verified');
}

// 2 & 3. False start DQ vs Combined Events warning + Wind +2.1 w flag
{
  const rInd = engine.getDefaultRules('100m', 'OFFICIAL', { presetKey: 'WA_SENIOR', meetRecord: 10.20 });
  const fsInd = engine.applyScoringAction({ ...baseCtx(rInd), events: [ev(1, 'FALSE_START', 'Club', 'Sprinter1', { reactionSeconds: 0.098 })] }, [ev(1, 'FALSE_START', 'Club', 'Sprinter1', { reactionSeconds: 0.098 })], 'LIVE').state;
  assert.strictEqual(fsInd.falseStarts[0].action, 'DQ');
  assert.strictEqual(fsInd.trackResults[0].reactionWarning, true);

  const rComb = engine.getDefaultRules('Decathlon', 'OFFICIAL', { presetKey: 'COMBINED_EVENTS' });
  const fsComb = engine.applyScoringAction(
    { ...baseCtx(rComb), events: [ev(1, 'FALSE_START', 'Club', 'A'), ev(2, 'FALSE_START', 'Club', 'B')] },
    [ev(1, 'FALSE_START', 'Club', 'A'), ev(2, 'FALSE_START', 'Club', 'B')],
    'LIVE'
  ).state;
  assert.strictEqual(fsComb.falseStarts[0].action, 'FIELD_WARNING');
  assert.strictEqual(fsComb.falseStarts[1].action, 'DQ');

  const windErr = engine.validateScoringAction(baseCtx(rInd), { eventType: 'CLAIM_RECORD', payload: { windMs: 2.1 } });
  assert.strictEqual(windErr.code, 'ILLEGAL_WIND_RECORD');
  const windOut = engine.applyScoringAction({ ...baseCtx(rInd), events: [ev(1, 'TRACK_RESULT', 'Club', 'Fast', { timeSeconds: 10.05, windMs: 2.1 })] }, [ev(1, 'TRACK_RESULT', 'Club', 'Fast', { timeSeconds: 10.05, windMs: 2.1 })], 'LIVE').state;
  assert.strictEqual(windOut.sortedTrack[0].windAssisted, true);
  assert.strictEqual(windOut.records.length, 0); // NOT a Meet Record!
  console.log('  ✅ False start (ind DQ / combined warning), reaction <0.100s & wind +2.1w verified');
}

// 4. Long Jump 3+3 trials, 2nd-best tie-break & legal wind
{
  const lj = computeHorizontalPlacing([
    { athleteName: 'A', trials: [{ mark: 7.80, code: 'MARK', windMs: 1.0 }, { mark: 7.60, code: 'MARK', windMs: 1.0 }, { mark: null, code: 'X' }] },
    { athleteName: 'B', trials: [{ mark: 7.80, code: 'MARK', windMs: 2.5 }, { mark: 7.72, code: 'MARK', windMs: 0.8 }, { mark: null, code: '-' }] },
  ]);
  assert.strictEqual(lj[0].athleteName, 'B'); // 2nd-best 7.72 > 7.60
  assert.strictEqual(lj[0].windAssistedBest, true);
  assert.strictEqual(lj[0].bestLegalMark, 7.72);
  console.log('  ✅ Horizontal jump 2nd-best tie-break & legal wind best verified');
}

// 5. High Jump countback & 3 consecutive failures
{
  const hj = computeVerticalCountback([
    { athleteName: 'J1', attempts: [{ height: 2.00, marks: ['O'] }, { height: 2.05, marks: ['X', 'O'] }, { height: 2.10, marks: ['X', 'X', 'X'] }] },
    { athleteName: 'J2', attempts: [{ height: 2.00, marks: ['O'] }, { height: 2.05, marks: ['O'] }, { height: 2.10, marks: ['X', 'X', 'X'] }] },
  ]);
  assert.strictEqual(hj.standings[0].athleteName, 'J2'); // fewer attempts at 2.05
  assert.strictEqual(hj.standings[0].eliminated, true);
  console.log('  ✅ Vertical jump countback & 3-fail elimination verified');
}

// 6 & 7. Combined Events official WA table + Team Points & Relay ×2 multiplier
{
  // Hand check: 100m in 10.50s => floor(25.4347 * (18 - 10.5)^1.81) = 975 pts
  assert.strictEqual(computeCombinedEventPoints('100M', 10.5), 975);
  const tally = computeAthleticsTeamPointsAndMedals([
    { isRelay: false, standings: [{ club: 'Chennai AC', place: 1 }, { club: 'Madurai TC', place: 2 }] },
    { isRelay: true, standings: [{ club: 'Madurai TC', place: 1 }, { club: 'Chennai AC', place: 2 }] },
  ]);
  assert.strictEqual(tally[0].club, 'Madurai TC'); // 7 + 16 = 23 vs 8 + 14 = 22
  assert.strictEqual(tally[0].points, 23);
  console.log('  ✅ Combined Events WA table (100m 10.50s = 975 pts) & relay ×2 team points verified\n');
}
