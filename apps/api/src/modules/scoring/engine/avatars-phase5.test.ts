import assert from 'assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  findStarAvatar,
  STAR_AVATAR_SPORT_COUNTS,
  STAR_AVATARS,
} from '../../../../../web/src/lib/starAvatars.js';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ✅ ${name}`);
}

console.log('🧑‍🚀 Running Phase 5 — 102 Full-3D Avatars QA Suite...');

test('1. Exact 102 star avatars with exact sport counts (29/12/16/5×9)', () => {
  assert.strictEqual(STAR_AVATARS.length, 102);
  assert.strictEqual(STAR_AVATAR_SPORT_COUNTS.Cricket, 29);
  assert.strictEqual(STAR_AVATAR_SPORT_COUNTS.Kabaddi, 12);
  assert.strictEqual(STAR_AVATAR_SPORT_COUNTS.Football, 16);
  for (const sp of ['Badminton', 'Volleyball', 'Basketball', 'Tennis', 'Table Tennis', 'Hockey', 'Athletics', 'Swimming', 'Chess']) {
    assert.strictEqual(STAR_AVATAR_SPORT_COUNTS[sp], 5, `${sp} should have 5 avatars`);
  }
});

test('2. Zero duplicate IDs and every avatar image exists on disk', () => {
  const seen = new Set<string>();
  const pubRoot = 'e:/Company Projects/SPORTS GHURU/apps/web/public';
  for (const a of STAR_AVATARS) {
    assert.ok(!seen.has(a.id), `Duplicate ID: ${a.id}`);
    seen.add(a.id);
    const fullPath = path.join(pubRoot, a.url.replace(/^\//, ''));
    assert.ok(fs.existsSync(fullPath), `Missing image file: ${fullPath}`);
    assert.ok(fs.statSync(fullPath).size > 2000, `Suspiciously tiny image: ${fullPath}`);
  }
});

test('3. Giannis Antetokounmpo is explicitly flagged provisional', () => {
  const giannis = findStarAvatar('Giannis Antetokounmpo');
  assert.ok(giannis, 'Giannis missing');
  assert.strictEqual(giannis?.provisional, true);
  assert.ok(String(giannis?.provisionalReason || '').toLowerCase().includes('miami heat'));
});

test('4. Name & ID lookup work accurately (Messi, Dhoni)', () => {
  assert.strictEqual(findStarAvatar('MS Dhoni')?.sport, 'Cricket');
  assert.strictEqual(findStarAvatar('lionel-messi')?.sport, 'Football');
});

console.log(`🎉 Phase 5 Avatars QA PASSED: ${passed}/4 checks!`);
