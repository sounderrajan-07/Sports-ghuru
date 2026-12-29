import assert from 'assert';
import {
  buildCelebrationPayloadFromMatchEvent,
  CelebrationFrequencyTracker,
  FREQUENCY_CAP_BY_EVENT,
} from '../../../../../web/src/lib/celebrationEngine.js';
import {
  ALL_SPORTS_DEMO,
  SPORT_MOMENT_CONFIGS,
} from '../../../../../web/src/lib/sportCelebrationSpecs.js';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ✅ ${name}`);
}

console.log('🌍 Running Phase 3 — 11 Sports (33 Moments) QA Suite...');

test('1. All 12 sport specs exist with EN + Tamil configs & non-empty accents', () => {
  assert.strictEqual(ALL_SPORTS_DEMO.length, 12);
  const nonCricket = ['raid','tackle','allout','goal','hattrick','saved','smash','matchpoint','comeback','spike','ace','block','dunk','three','buzzer','tennisace','tennisbreak','tennismatch','ttsmash','ttdeuce','ttmatch','hockeygoal','hockeyhat','hockeysaved','athgold','athrecord','athphoto','swimgold','swimrecord','swimtouch','checkmate','check','brilliant'];
  assert.strictEqual(nonCricket.length, 33);
  for (const k of nonCricket) {
    const cfg = SPORT_MOMENT_CONFIGS[k];
    assert.ok(cfg, `Missing config for ${k}`);
    assert.ok(cfg.hero && cfg.hero.length > 0, `Missing hero for ${k}`);
    assert.ok(cfg.tamil && cfg.tamil.length > 0, `Missing Tamil hero for ${k}`);
    assert.match(cfg.accent, /^#[0-9a-fA-F]{6}$/, `Invalid accent for ${k}`);
  }
});

test('2. Real engine events map cleanly across all 11 non-cricket sports', () => {
  const cases: Array<[string, string, any, string]> = [
    ['Kabaddi', 'ALL_OUT', {}, 'ALL_OUT'],
    ['Football', 'GOAL', {}, 'GOAL'],
    ['Football', 'HATTRICK', {}, 'HAT_TRICK'],
    ['Hockey', 'FIELD_GOAL', {}, 'HOCKEY_GOAL'],
    ['Hockey', 'HATTRICK', {}, 'HOCKEY_HAT_TRICK'],
    ['Badminton', 'COMEBACK_WIN', {}, 'COMEBACK'],
    ['Volleyball', 'ATTACK_KILL', {}, 'SUPER_SPIKE'],
    ['Basketball', 'BUZZER_BEATER', {}, 'BUZZER_BEATER'],
    ['Tennis', 'BREAK', {}, 'BREAK_POINT'],
    ['Table Tennis', 'DEUCE', {}, 'DEUCE'],
    ['Athletics', 'MEET_RECORD', {}, 'NEW_RECORD'],
    ['Swimming', 'CLAIM_RECORD', {}, 'SWIM_RECORD'],
    ['Chess', 'CHECKMATE', {}, 'CHECKMATE'],
  ];
  for (const [sport, eventType, payload, expected] of cases) {
    const ev = buildCelebrationPayloadFromMatchEvent(
      { id: 'm1', sport, team1Name: 'A', team2Name: 'B' },
      { id: `e-${sport}-${eventType}`, eventType, actorName: 'Player', teamName: 'A', payload }
    );
    assert.strictEqual(ev?.eventType, expected, `${sport}/${eventType} -> expected ${expected}, got ${ev?.eventType}`);
  }
});

test('3. Frequency cap downgrades 4th & 5th SAVED in a match to subtle card', () => {
  const tracker = new CelebrationFrequencyTracker();
  assert.strictEqual(FREQUENCY_CAP_BY_EVENT.SAVED, 3);
  assert.strictEqual(tracker.record('m99', 'SAVED'), 'takeover');
  assert.strictEqual(tracker.record('m99', 'SAVED'), 'takeover');
  assert.strictEqual(tracker.record('m99', 'SAVED'), 'takeover');
  assert.strictEqual(tracker.record('m99', 'SAVED'), 'subtle');
  assert.strictEqual(tracker.record('m99', 'SAVED'), 'subtle');
  assert.strictEqual(tracker.getCount('m99', 'SAVED'), 5);
  // Different match starts fresh
  assert.strictEqual(tracker.record('m100', 'SAVED'), 'takeover');
});

test('4. Unknown / thin-data non-cricket events safely return null (never crash)', () => {
  const out = buildCelebrationPayloadFromMatchEvent(
    { id: 'm2', sport: 'Chess', team1Name: 'A', team2Name: 'B' },
    { id: 'ev-x', eventType: 'DRAW_OFFER', actorName: 'Gukesh' }
  );
  assert.strictEqual(out, null);
});

console.log(`🎉 Phase 3 Multi-Sport QA PASSED: ${passed}/4 checks!`);
