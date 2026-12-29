import assert from 'assert';
import {
  computeCricketMvpPoints,
  FINALE_DEMO_BY_SPORT,
  finaleTotal,
  MVP_BONUS_TABLE_PROPOSAL,
  MVP_FORMULA_VERSION_PROPOSAL,
} from '../../../../../web/src/lib/finaleData.js';
import {
  POSTER_DIMENSIONS,
  scrubPosterText,
} from '../../../../../web/src/lib/finaleScorecardCanvas.js';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ✅ ${name}`);
}

console.log('🏆 Running Phase 4 — After Match, MVP & Poster QA Suite...');

test('1. Exact 65-point worked example (34r + 4 fours + 1 six + 2w + 1 catch = 65)', () => {
  const res = computeCricketMvpPoints({
    runs: 34,
    fours: 4,
    sixes: 1,
    wickets: 2,
    catches: 1,
  });
  assert.strictEqual(res.total, 65);
  assert.strictEqual(res.formulaVersion, MVP_FORMULA_VERSION_PROPOSAL);
  const sum = res.lines.reduce((s, l) => s + l.pts, 0);
  assert.strictEqual(sum, 65);
});

test('2. Proposed bonus anchors match spec (fixed: 1 run = 1 pt, 1 wicket = 10 pts)', () => {
  assert.strictEqual(MVP_BONUS_TABLE_PROPOSAL.run, 1);
  assert.strictEqual(MVP_BONUS_TABLE_PROPOSAL.wicket, 10);
  assert.strictEqual(MVP_BONUS_TABLE_PROPOSAL.four, 1);
  assert.strictEqual(MVP_BONUS_TABLE_PROPOSAL.six, 2);
  assert.strictEqual(MVP_BONUS_TABLE_PROPOSAL.fifty, 10);
  assert.strictEqual(MVP_BONUS_TABLE_PROPOSAL.hundred, 25);
  assert.strictEqual(MVP_BONUS_TABLE_PROPOSAL.catchOrStumping, 5);
  assert.strictEqual(MVP_BONUS_TABLE_PROPOSAL.directRunOut, 8);
  assert.strictEqual(MVP_BONUS_TABLE_PROPOSAL.maiden, 5);
  assert.strictEqual(MVP_BONUS_TABLE_PROPOSAL.fiveWicketHaul, 25);
  assert.strictEqual(MVP_BONUS_TABLE_PROPOSAL.hatTrick, 20);
  assert.strictEqual(MVP_BONUS_TABLE_PROPOSAL.duckPenalty, -5);
  assert.strictEqual(MVP_BONUS_TABLE_PROPOSAL.playerOfMatch, 10);
});

test('3. All-round extreme case sums lines strictly (100r + 5w + hat-trick + PoM)', () => {
  const res = computeCricketMvpPoints({
    runs: 100,
    wickets: 5,
    hasHatTrick: true,
    isPlayerOfMatch: true,
  });
  assert.strictEqual(res.total, 100 + 25 + 50 + 25 + 20 + 10);
  assert.strictEqual(res.lines.reduce((s, l) => s + l.pts, 0), res.total);
});

test('4. Poster dimensions support portrait (1080×1350), square (1080×1080), story (1080×1920)', () => {
  assert.deepStrictEqual(POSTER_DIMENSIONS.portrait, { width: 1080, height: 1350 });
  assert.deepStrictEqual(POSTER_DIMENSIONS.square, { width: 1080, height: 1080 });
  assert.deepStrictEqual(POSTER_DIMENSIONS.story, { width: 1080, height: 1920 });
});

test('5. Privacy scrubber redacts phone numbers and emails from poster copy', () => {
  assert.strictEqual(scrubPosterText('Call 9876543210 or mail test@example.com'), 'Call [redacted] or mail [redacted]');
});

test('6. Finale cricket demo preset breakdown sums exactly', () => {
  const d = FINALE_DEMO_BY_SPORT.cricket;
  assert.strictEqual(finaleTotal(d), 78);
});

console.log(`🎉 Phase 4 MVP & Poster QA PASSED: ${passed}/6 checks!`);
