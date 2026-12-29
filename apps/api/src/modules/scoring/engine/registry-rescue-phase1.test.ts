import assert from 'assert';
import {
  ANIMATION_REGISTRY,
  getRegistryCounts,
} from '../../../../../web/src/animations/registry.js';
import {
  EXPECTED_CATEGORY_COUNTS,
  EXPECTED_REGISTRY_TOTAL,
  EXPECTED_SIGNATURE_SUBCOUNTS,
} from '../../../../../web/src/animations/types.js';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ✅ ${name}`);
}

console.log('🗂️ Running Rescue Phase 1 — 136-Entry Animation Registry CI Schema Test...');

test('1. Exact total registry count === 136', () => {
  const counts = getRegistryCounts();
  assert.strictEqual(counts.total, EXPECTED_REGISTRY_TOTAL);
  assert.strictEqual(ANIMATION_REGISTRY.length, 136);
});

test('2. Exact per-category counts match Rescue Pack (5/33/3/74/7/10/4)', () => {
  const counts = getRegistryCounts();
  for (const [cat, expected] of Object.entries(EXPECTED_CATEGORY_COUNTS)) {
    assert.strictEqual(
      counts.byCategory[cat as keyof typeof counts.byCategory],
      expected,
      `Category ${cat} mismatch`
    );
  }
});

test('3. Corrected signature subcategory counts (18/9/9/9/10/5/3/11 = 74)', () => {
  const counts = getRegistryCounts();
  for (const [sub, expected] of Object.entries(EXPECTED_SIGNATURE_SUBCOUNTS)) {
    assert.strictEqual(
      counts.signatureBySub[sub],
      expected,
      `Signature subcategory ${sub} mismatch: got ${counts.signatureBySub[sub]}`
    );
  }
});

test('4. Zero duplicate IDs & every required schema field non-empty', () => {
  const seen = new Set<string>();
  for (const e of ANIMATION_REGISTRY) {
    assert.ok(!seen.has(e.id), `Duplicate ID: ${e.id}`);
    seen.add(e.id);
    assert.ok(e.nameEN.trim().length > 0, `Missing nameEN: ${e.id}`);
    assert.ok(e.nameTA.trim().length > 0, `Missing nameTA: ${e.id}`);
    assert.ok(e.heroObject.trim().length > 0, `Missing heroObject: ${e.id}`);
    assert.ok(e.triggerEvent.trim().length > 0, `Missing triggerEvent: ${e.id}`);
    assert.ok(e.durationMs > 0, `Invalid durationMs: ${e.id}`);
    assert.ok(e.beats.length >= 3, `Need >=3 beats: ${e.id}`);
    assert.ok(e.colours.length >= 1, `Missing colours: ${e.id}`);
    assert.ok(e.settingsKeys.length >= 1, `Missing settingsKeys: ${e.id}`);
  }
});

console.log(`🎉 Rescue Phase 1 Registry CI Test PASSED: ${passed}/4 checks!`);
