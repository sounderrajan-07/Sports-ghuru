import assert from 'assert';
import {
  applyChessMove,
  canPauseChessClock,
  computeCricketChaseMetrics,
  isKabaddiBonusValid,
  reconcileServerClock,
  validateBasketballShotClockReset,
  validateRecordTimingEntry,
} from '../../../../../web/src/lib/clockMath.js';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ✅ ${name}`);
}

console.log('⏱️ Running Phase 7 — Match Clocks & Records QA Suite...');

test('1. Kabaddi bonus point validity requires 6 or 7 defenders on mat', () => {
  assert.strictEqual(isKabaddiBonusValid(7), true);
  assert.strictEqual(isKabaddiBonusValid(6), true);
  assert.strictEqual(isKabaddiBonusValid(5), false);
  assert.strictEqual(isKabaddiBonusValid(4), false);
});

test('2. Basketball FIBA 24s/14s & 3x3 12s shot clock resets validated', () => {
  assert.strictEqual(validateBasketballShotClockReset({ reason: 'NEW_POSSESSION' }).resetSeconds, 24);
  assert.strictEqual(validateBasketballShotClockReset({ reason: 'OFFENSIVE_REBOUND' }).resetSeconds, 14);
  assert.strictEqual(validateBasketballShotClockReset({ is3x3: true, reason: 'NEW_POSSESSION' }).resetSeconds, 12);
  assert.strictEqual(validateBasketballShotClockReset({ reason: 'INVALID_NON_QUALIFYING' }).valid, false);
});

test('3. Chess 5:00 + 2s increment math, flag fall & arbiter-only pause', () => {
  const after = applyChessMove({ remainingMs: 300_000, elapsedSinceTurnMs: 12_000, incrementMs: 2_000 });
  assert.strictEqual(after.nextRemainingMs, 290_000);
  assert.strictEqual(after.flagFallen, false);

  const fallen = applyChessMove({ remainingMs: 5_000, elapsedSinceTurnMs: 6_500, incrementMs: 2_000 });
  assert.strictEqual(fallen.flagFallen, true);
  assert.strictEqual(fallen.nextRemainingMs, 0);

  assert.strictEqual(canPauseChessClock('ARBITER'), true);
  assert.strictEqual(canPauseChessClock('PLAYER'), false);
  assert.strictEqual(canPauseChessClock('PUBLIC'), false);
});

test('4. Cricket chase CRR/RRR/projected verified & unapproved win% hidden', () => {
  const inn1 = computeCricketChaseMetrics({ inningsNumber: 1, currentRuns: 90, legalBalls: 60, totalOvers: 20 });
  assert.strictEqual(inn1.currentRunRate, 9);
  assert.strictEqual(inn1.projectedScore, 180);
  assert.strictEqual(inn1.winPercent, null);

  const inn2 = computeCricketChaseMetrics({ inningsNumber: 2, targetRuns: 181, currentRuns: 121, legalBalls: 90, totalOvers: 20 });
  assert.strictEqual(inn2.runsNeeded, 60);
  assert.strictEqual(inn2.ballsRemaining, 30);
  assert.strictEqual(inn2.requiredRunRate, 12);
  assert.strictEqual(inn2.winPercent, null);
});

test('5. Server clock drift reconciliation ignores 30s skewed client clock', () => {
  const serverNow = 1_700_000_000_000;
  const res = reconcileServerClock({
    serverNowMs: serverNow,
    clientNowMs: serverNow + 30_000,
    endsAtMs: serverNow + 25_000,
  });
  assert.strictEqual(res.driftMs, 30_000);
  assert.strictEqual(res.driftWarning, true);
  assert.strictEqual(res.trueRemainingMs, 25_000);
});

test('6. Record timings require valid sourceUrl and YYYY-MM-DD verifiedDate', () => {
  assert.strictEqual(
    validateRecordTimingEntry({
      athlete: 'Neeraj Chopra',
      event: 'Javelin Throw',
      value: '89.94m',
      sourceUrl: 'https://worldathletics.org/athletes/india/neeraj-chopra',
      verifiedDate: '2026-12-29',
    }).valid,
    true
  );
  const bad = validateRecordTimingEntry({
    athlete: 'Unknown',
    event: '100m',
    value: '9.00s',
    sourceUrl: '',
    verifiedDate: 'not-a-date',
  });
  assert.strictEqual(bad.valid, false);
  assert.ok(bad.errors.length >= 2);
});

console.log(`🎉 Phase 7 Clocks & Records QA PASSED: ${passed}/6 checks!`);
