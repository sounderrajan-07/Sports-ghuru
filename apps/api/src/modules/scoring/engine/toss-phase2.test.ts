import assert from 'assert';
import {
  computeServerTossResult,
  generateServerCoinFace,
  generateTossProofCode,
} from '../../matches/toss.helper.js';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ✅ ${name}`);
}

console.log('🪙 Running Phase 2 — Server-Authoritative Toss QA Suite...');

test('1. Server coin face returns only heads or tails', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 60; i++) {
    const face = generateServerCoinFace();
    assert.ok(face === 'heads' || face === 'tails');
    seen.add(face);
  }
  assert.strictEqual(seen.size, 2, '60 CSPRNG flips should yield both heads and tails');
});

test('2. Proof codes follow SG-XXXX (digital) and GRND-XXXX (physical) format', () => {
  const dig = generateTossProofCode('DIGITAL');
  const phy = generateTossProofCode('PHYSICAL');
  assert.match(dig, /^SG-[0-9A-F]{4}$/);
  assert.match(phy, /^GRND-[0-9A-F]{4}$/);
});

test('3. Right call awards toss to calling team', () => {
  const r1 = computeServerTossResult({
    callingTeam: 'TEAM1',
    callChoice: 'heads',
    team1Name: 'CSK',
    team2Name: 'RCB',
    forcedLandedSide: 'heads',
  });
  assert.strictEqual(r1.winnerSide, 'TEAM1');
  assert.strictEqual(r1.tossWinner, 'CSK');
  assert.match(r1.proofCode, /^SG-[0-9A-F]{4}$/);
});

test('4. Wrong call awards toss to opposing team', () => {
  const r2 = computeServerTossResult({
    callingTeam: 'TEAM1',
    callChoice: 'heads',
    team1Name: 'CSK',
    team2Name: 'RCB',
    forcedLandedSide: 'tails',
  });
  assert.strictEqual(r2.winnerSide, 'TEAM2');
  assert.strictEqual(r2.tossWinner, 'RCB');
});

console.log(`🎉 Phase 2 Toss QA PASSED: ${passed}/4 checks!`);
