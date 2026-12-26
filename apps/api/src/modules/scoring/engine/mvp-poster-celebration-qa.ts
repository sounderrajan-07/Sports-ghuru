import assert from 'assert';
import {
  buildAttributedShareUrl,
  calculatePlayerMvpPoints,
  DEFAULT_CELEBRATION_PREFS,
  DEFAULT_MVP_POINTS_TABLE,
  extractCricketMvpRaceFromMatch,
  isMvpTableLocked,
  MVP_FORMULA_VERSION,
  pickHighestPriorityCelebration,
  rankMvpPlayers,
  scanPosterTextForPrivateData,
} from '@sports-ghuru/shared';
import { computeCricketMVP } from './cricket.engine.js';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ✅ ${name}`);
}

console.log('🏆 Running Phases 3–8 QA Suite (MVP + Posters + Celebrations + Growth Loop)...');

test('1. Exact MVP worked example: 34 runs, 4 fours, 1 six, 2 wickets, 1 catch = 65 points', () => {
  const res = calculatePlayerMvpPoints({
    playerName: 'Soundhar',
    teamName: 'CSK',
    runs: 34,
    fours: 4,
    sixes: 1,
    wickets: 2,
    catches: 1,
  });
  assert.strictEqual(res.formulaVersion, MVP_FORMULA_VERSION);
  assert.strictEqual(res.totalPoints, 65, `Expected 65 pts, got ${res.totalPoints}`);
  // Breakdown lines MUST sum strictly to totalPoints
  const sum = res.breakdown.reduce((s, l) => s + l.points, 0);
  assert.strictEqual(sum, res.totalPoints);
  assert.strictEqual(sum, 65);

  // Also verify cricket.engine.ts computeCricketMVP matches owner anchor!
  const eng = computeCricketMVP({ runs: 34, fours: 4, sixes: 1, wickets: 2, catches: 1 });
  assert.strictEqual(eng.total, 65);
  assert.strictEqual(eng.breakdown.wickets, 20); // 2 * 10 (NOT 2 * 20!)
  assert.strictEqual(eng.formulaVersion, 'mvp_formula_v1');
});

test('2. Fifty, Hundred, Duck (-5), Five-for, Hat-trick, Direct/Indirect Run-out & POTM', () => {
  const fifty = calculatePlayerMvpPoints({ playerName: 'A', runs: 50, fours: 5, sixes: 2 });
  // 50 + 5 + 4 + 10 = 69
  assert.strictEqual(fifty.totalPoints, 69);

  const ton = calculatePlayerMvpPoints({ playerName: 'B', runs: 100, fours: 10, sixes: 4 });
  // 100 + 10 + 8 + 25 = 143
  assert.strictEqual(ton.totalPoints, 143);

  const duck = calculatePlayerMvpPoints({ playerName: 'C', runs: 0, isOut: true });
  assert.strictEqual(duck.totalPoints, -5);

  const haul = calculatePlayerMvpPoints({ playerName: 'D', wickets: 5, maidens: 1, hatTricks: 1 });
  // 50 + 5 + 25 + 20 = 100
  assert.strictEqual(haul.totalPoints, 100);

  const field = calculatePlayerMvpPoints({
    playerName: 'E',
    catches: 1,
    stumpings: 1,
    runOutsDirect: 1,
    runOutsIndirect: 1,
    isPotm: true,
  });
  // 5 + 5 + 8 + 4 + 10 = 32
  assert.strictEqual(field.totalPoints, 32);
  assert.strictEqual(DEFAULT_MVP_POINTS_TABLE.run, 1);
  assert.strictEqual(DEFAULT_MVP_POINTS_TABLE.wicket, 10);
});

test('3. MVP tie-breaks: wickets > runs > fewer balls > better economy > shared MVP', () => {
  const r1 = rankMvpPlayers([
    { playerName: 'Batter', runs: 40, balls: 30, wickets: 0 },
    { playerName: 'Bowler', runs: 0, wickets: 4 },
  ]);
  assert.strictEqual(r1[0].playerName, 'Bowler');
  assert.ok(r1[0].tieBreakReason && r1[0].tieBreakReason.includes('more wickets'));

  const shared = rankMvpPlayers([
    { playerName: 'TwinA', runs: 20, balls: 15, wickets: 1, runsConceded: 12, ballsBowled: 12 },
    { playerName: 'TwinB', runs: 20, balls: 15, wickets: 1, runsConceded: 12, ballsBowled: 12 },
  ]);
  assert.strictEqual(shared[0].rank, 1);
  assert.strictEqual(shared[1].rank, 1);
  assert.ok(shared[0].tieBreakReason?.includes('Shared MVP'));
});

test('4. First-ball lock & live MVP race extraction from match state', () => {
  assert.strictEqual(isMvpTableLocked({ status: 'SCHEDULED', events: [], state: {} }), false);
  assert.strictEqual(isMvpTableLocked({ status: 'LIVE', events: [], state: {} }), true);
  assert.strictEqual(isMvpTableLocked({ status: 'SCHEDULED', events: [{ eventType: 'BALL', isReverted: false }], state: {} }), true);

  const race = extractCricketMvpRaceFromMatch({
    sport: 'Cricket',
    status: 'LIVE',
    state: {
      innings: [
        {
          battingTeam: 'CSK',
          bowlingTeam: 'RCB',
          battingCard: [
            { playerName: 'Soundhar', runs: 34, balls: 11, fours: 4, sixes: 1, isOut: false },
          ],
          bowlingCard: [
            { playerName: 'Jacob Duffy', wickets: 2, runsConceded: 12, balls: 6, maidens: 0 },
          ],
        },
      ],
    },
    events: [
      { eventType: 'BALL', isReverted: false, secondaryActorName: 'Jacob Duffy', payload: { isWicket: true, wicketType: 'Caught & Bowled' } },
    ],
  });
  // Soundhar: 34 + 4 + 2 = 40; Jacob Duffy: 20 + 5 (c&b catch) = 25
  assert.strictEqual(race[0].playerName, 'Soundhar');
  assert.strictEqual(race[0].totalPoints, 40);
  assert.strictEqual(race[1].playerName, 'Jacob Duffy');
  assert.strictEqual(race[1].totalPoints, 25);
});

test('5. Poster privacy scan blocks phone numbers & emails', () => {
  assert.strictEqual(scanPosterTextForPrivateData(['CSK won by 18 runs', 'Soundhar 34*']).clean, true);
  assert.strictEqual(scanPosterTextForPrivateData(['Call +91 9876543210 for rematch']).clean, false);
  assert.strictEqual(scanPosterTextForPrivateData(['Email coach@example.com']).clean, false);
  assert.strictEqual(scanPosterTextForPrivateData(['53/1 in 3.0 overs']).clean, true);
});

test('6. Celebration priority queue & default preferences (sound OFF, haptics ON)', () => {
  const best = pickHighestPriorityCelebration([
    { kind: 'FOUR' },
    { kind: 'SIX' },
    { kind: 'FIFTY' },
    { kind: 'HUNDRED' },
  ]);
  assert.strictEqual(best?.kind, 'HUNDRED');

  const best2 = pickHighestPriorityCelebration([{ kind: 'SIX' }, { kind: 'WICKET' }]);
  assert.strictEqual(best2?.kind, 'WICKET');

  assert.strictEqual(DEFAULT_CELEBRATION_PREFS.enabled, true);
  assert.strictEqual(DEFAULT_CELEBRATION_PREFS.soundEnabled, false, 'Sound MUST default OFF');
  assert.strictEqual(DEFAULT_CELEBRATION_PREFS.hapticsEnabled, true);
});

test('7. Attributed share URL helper never includes mobile numbers', () => {
  const url = buildAttributedShareUrl('https://sportsghuru.app/matches/abc', 'qr');
  assert.strictEqual(url, 'https://sportsghuru.app/matches/abc?src=qr');
  assert.ok(!/\d{10}/.test(url));
});

console.log(`🎉 Phases 3–8 QA Suite PASSED: ${passed}/7 checks!`);
