import assert from 'assert';
import {
  canTriggerBirthdayWish,
  FanCamLimiter,
  getSpinOddsTotal,
  REWARD_ECONOMY_PROPOSAL,
  RewardClaimGuard,
  SingleVoteGuard,
  validateAuctionUnit,
  WalkoutCapTracker,
} from '../../../../../web/src/lib/attentionAntiAbuse.js';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ✅ ${name}`);
}

console.log('🔥 Running Phase 8 — Top 10 Attention Anti-Abuse QA Suite...');

test('1. Spin wheel odds sum to exactly 1.0 & real money strictly forbidden', () => {
  assert.strictEqual(getSpinOddsTotal(), 1);
  assert.strictEqual(REWARD_ECONOMY_PROPOSAL.realMoneyPurchaseAllowed, false);
  assert.strictEqual(REWARD_ECONOMY_PROPOSAL.cashOutAllowed, false);
  assert.strictEqual(REWARD_ECONOMY_PROPOSAL.enabledInProductionByDefault, false);
});

test('2. Reward claim guard blocks double-claim retries & respects admin pause', () => {
  const guard = new RewardClaimGuard();
  const paused = guard.claim({ userId: 'u1', feature: 'SPIN', dateKey: '2026-12-29', xpAward: 25, rewardsPaused: true });
  assert.strictEqual(paused.allowed, false);
  assert.strictEqual(paused.reason, 'PAUSED');

  const first = guard.claim({ userId: 'u1', feature: 'SPIN', dateKey: '2026-12-29', xpAward: 25 });
  assert.strictEqual(first.allowed, true);
  assert.strictEqual(first.grantedXp, 25);

  const dup = guard.claim({ userId: 'u1', feature: 'SPIN', dateKey: '2026-12-29', xpAward: 25 });
  assert.strictEqual(dup.allowed, false);
  assert.strictEqual(dup.reason, 'ALREADY_CLAIMED');
});

test('3. Birthday consent & minor protection never leak DOB or age', () => {
  const minorNoGuardian = canTriggerBirthdayWish({
    hasDobOnFile: true,
    hasConsent: true,
    isMinor: true,
    hasGuardianConsent: false,
    profileVisibility: 'public',
  });
  assert.strictEqual(minorNoGuardian.allowed, false);
  assert.strictEqual(minorNoGuardian.exposeDob, false);
  assert.strictEqual(minorNoGuardian.exposeAge, false);

  const minorOk = canTriggerBirthdayWish({
    hasDobOnFile: true,
    hasConsent: true,
    isMinor: true,
    hasGuardianConsent: true,
    profileVisibility: 'public',
  });
  assert.strictEqual(minorOk.allowed, true);
  assert.strictEqual(minorOk.exposeDob, false);
  assert.strictEqual(minorOk.exposeAge, false);
});

test('4. Walkout caps at 1/day/visitor/profile & blocks private/blocked profiles', () => {
  const tracker = new WalkoutCapTracker();
  assert.strictEqual(tracker.canPlay({ visitorId: 'v1', profileId: 'p1', dateKey: '2026-12-29' }), true);
  assert.strictEqual(tracker.canPlay({ visitorId: 'v1', profileId: 'p1', dateKey: '2026-12-29' }), false);
  assert.strictEqual(tracker.canPlay({ visitorId: 'v2', profileId: 'p1', dateKey: '2026-12-29', isBlocked: true }), false);
  assert.strictEqual(tracker.canPlay({ visitorId: 'v3', profileId: 'p1', dateKey: '2026-12-29', isPrivate: true }), false);
});

test('5. Fan Cam solo-tap rate cap blocks scripting beyond 6 taps/sec', () => {
  const cam = new FanCamLimiter();
  const base = 10_000;
  let accepted = 0;
  for (let i = 0; i < 20; i++) {
    const r = cam.tap('bot1', base + i * 20, 2);
    if (r.accepted) accepted += 1;
  }
  assert.strictEqual(accepted, 6);
  assert.ok(cam.tap('bot1', base + 400, 2).crowdMeter < 100, 'Solo user cannot erupt stadium alone');
});

test('6. Last Ball poll & Derby vote enforce 1 vote/user & lock at ball release', () => {
  const g = new SingleVoteGuard();
  const lockAt = 50_000;
  assert.strictEqual(g.castVote({ pollId: 'b19.6', userId: 'u1', choice: 'SIX', nowMs: 49_000, lockAtMs: lockAt }).accepted, true);
  assert.strictEqual(g.castVote({ pollId: 'b19.6', userId: 'u1', choice: 'FOUR', nowMs: 49_500, lockAtMs: lockAt }).reason, 'ALREADY_VOTED');
  assert.strictEqual(g.castVote({ pollId: 'b19.6', userId: 'u2', choice: 'WICKET', nowMs: 50_000, lockAtMs: lockAt }).reason, 'LOCKED');
  assert.strictEqual(g.getTallies('b19.6').total, 1);
});

test('7. Auction rejects real money & accepts POINTS/BUDGET_UNITS only', () => {
  assert.strictEqual(validateAuctionUnit({ unitType: 'POINTS', bidUnits: 500 }).valid, true);
  assert.strictEqual(validateAuctionUnit({ unitType: 'BUDGET_UNITS', bidUnits: 1200 }).valid, true);
  assert.strictEqual(validateAuctionUnit({ unitType: 'INR', bidUnits: 500 }).valid, false);
  assert.strictEqual(validateAuctionUnit({ unitType: 'POINTS', involvesRealMoney: true, bidUnits: 500 }).valid, false);
});

console.log(`🎉 Phase 8 Attention Anti-Abuse QA PASSED: ${passed}/7 checks!`);
