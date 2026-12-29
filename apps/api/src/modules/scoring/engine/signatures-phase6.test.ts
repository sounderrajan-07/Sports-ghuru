import assert from 'assert';
import {
  canRoleToggleSignature,
  getSignatureTriggerSummary,
  SIGNATURE_TRIGGER_MAP,
  validateSignatureCapConfig,
} from '../../../../../web/src/lib/signatureTriggerMap.js';
import { CORE_SIGNATURE_IDS, MEGA_SIGNATURES } from '../../../../../web/src/lib/proto3Data.js';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ✅ ${name}`);
}

console.log('✨ Running Phase 6 — 74 Signature Animations QA Suite...');

test('1. Exact 74-row 1:1 trigger map coverage (20 Core + 54 Mega = 74)', () => {
  assert.strictEqual(CORE_SIGNATURE_IDS.length, 20);
  assert.strictEqual(MEGA_SIGNATURES.length, 54);
  assert.strictEqual(SIGNATURE_TRIGGER_MAP.length, 74);
  const ids = new Set(SIGNATURE_TRIGGER_MAP.map((r) => r.id));
  assert.strictEqual(ids.size, 74, 'All 74 signature IDs must be unique');
});

test('2. Trigger mode breakdown includes honest PREVIEW_ONLY thin-data rows', () => {
  const summary = getSignatureTriggerSummary();
  assert.strictEqual(summary.total, 74);
  assert.ok((summary.byMode.LIVE_EVENT || 0) >= 10, 'Expected live event mappings');
  assert.ok((summary.byMode.STAT_THRESHOLD || 0) >= 5, 'Expected stat threshold mappings');
  assert.ok((summary.byMode.PREVIEW_ONLY || 0) >= 5, 'Expected honest thin-data preview-only flags');
  console.log('     Breakdown:', summary.byMode);
});

test('3. Frequency cap & cooldown validator rejects out-of-range values', () => {
  assert.strictEqual(validateSignatureCapConfig({ maxPerMatch: 4, cooldownSec: 60 }).valid, true);
  assert.strictEqual(validateSignatureCapConfig({ maxPerMatch: 99, cooldownSec: 60 }).valid, false);
  assert.strictEqual(validateSignatureCapConfig({ maxPerMatch: 2, cooldownSec: -5 }).valid, false);
  assert.strictEqual(validateSignatureCapConfig({ defaultSignatureTakeoversPerMatch: 50 }).valid, false);
});

test('4. Organisers cannot disable core protected moments; platform admins can', () => {
  const coreRow = SIGNATURE_TRIGGER_MAP.find((r) => r.isCoreProtected)!;
  const nonCoreRow = SIGNATURE_TRIGGER_MAP.find((r) => !r.isCoreProtected)!;
  assert.ok(coreRow && nonCoreRow);
  assert.strictEqual(canRoleToggleSignature('TOURNAMENT_ORGANISER', coreRow), false);
  assert.strictEqual(canRoleToggleSignature('TOURNAMENT_ORGANISER', nonCoreRow), true);
  assert.strictEqual(canRoleToggleSignature('SUPER_ADMIN', coreRow), true);
  assert.strictEqual(canRoleToggleSignature('SPORTS_ADMIN', coreRow), true);
  assert.strictEqual(canRoleToggleSignature('PUBLIC', nonCoreRow), false);
});

console.log(`🎉 Phase 6 Signatures QA PASSED: ${passed}/4 checks!`);
