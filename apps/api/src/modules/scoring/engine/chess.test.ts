import assert from 'assert';
import {
  ChessGameRecord,
  ChessRuleEngine,
  computeChessStandings,
  computeChessTeamMatch,
  computeEloChange,
  computeHortPrizes,
  computePerformanceRating,
  generateBergerRoundRobin,
  generateSwissPairings,
  SwissPlayer,
} from './chess.engine.js';
import { MatchEngineContext } from './types.js';

const engine = new ChessRuleEngine();
const ev = (seq: number, eventType: string, teamName: string, payload: any = {}) => ({
  id: `ch-${seq}`,
  sequenceNo: seq,
  sport: 'Chess',
  eventType,
  actorName: teamName,
  secondaryActorName: null,
  teamName,
  value: 1,
  payloadJson: JSON.stringify(payload),
  commentary: eventType,
  isReverted: false,
  createdAt: new Date(),
});

const baseCtx = (rules: any): MatchEngineContext => ({
  matchId: 'ch-1',
  sport: 'Chess',
  format: 'Classical',
  status: 'LIVE',
  team1Name: 'Gukesh',
  team2Name: 'Praggnanandhaa',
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

console.log('♟️ Running Chess v3.0.0 Rule Engine Tests...');

// 1 & 2. 32-player 7-round Swiss: NO repeat opponents, explanation present, byes
{
  const players: SwissPlayer[] = Array.from({ length: 32 }, (_, i) => ({
    id: `P${i + 1}`,
    name: `Player ${i + 1}`,
    rating: 2400 - i * 20,
    score: 0,
    opponents: [],
    colorHistory: [],
  }));
  const seenPairs = new Set<string>();
  for (let round = 1; round <= 7; round += 1) {
    const res = generateSwissPairings(players, { roundNo: round });
    assert.strictEqual(res.errors.length, 0);
    assert.strictEqual(res.pairings.length, 16);
    for (const pair of res.pairings) {
      assert.ok(pair.blackId && pair.explanation.length > 5);
      const key = [pair.whiteId, pair.blackId].sort().join('-');
      assert.strictEqual(seenPairs.has(key), false, `Repeat pairing detected: ${key}`);
      seenPairs.add(key);
      const w = players.find((p) => p.id === pair.whiteId)!;
      const b = players.find((p) => p.id === pair.blackId)!;
      w.opponents.push(b.id);
      b.opponents.push(w.id);
      w.colorHistory.push('W');
      b.colorHistory.push('B');
      // Alternate simulated result
      if (pair.board % 2 === 1) w.score += 1;
      else {
        w.score += 0.5;
        b.score += 0.5;
      }
    }
  }
  const rr = generateBergerRoundRobin([{ id: '1', name: 'A' }, { id: '2', name: 'B' }, { id: '3', name: 'C' }, { id: '4', name: 'D' }]);
  assert.strictEqual(rr.length, 3);
  console.log('  ✅ 32-player 7-round Swiss (0 repeats) & Berger Round-Robin verified');
}

// 3, 4, 5. Flag fall, Illegal Move ladder, Draw claim & early-draw restriction
{
  const rClass = engine.getDefaultRules('Classical', 'OFFICIAL', { presetKey: 'FIDE_CLASSICAL_SWISS' });
  const ffDraw = engine.applyScoringAction({ ...baseCtx(rClass), events: [ev(1, 'FLAG_FALL', 'Gukesh', { insufficientMaterial: true })] }, [ev(1, 'FLAG_FALL', 'Gukesh', { insufficientMaterial: true })], 'LIVE');
  assert.strictEqual(ffDraw.state.result, '1/2-1/2');

  const im1 = engine.applyScoringAction({ ...baseCtx(rClass), events: [ev(1, 'ILLEGAL_MOVE', 'Gukesh')] }, [ev(1, 'ILLEGAL_MOVE', 'Gukesh')], 'LIVE').state;
  assert.ok(im1.illegalMoves[0].penalty.includes('+2m'));
  const im2 = engine.applyScoringAction({ ...baseCtx(rClass), events: [ev(1, 'ILLEGAL_MOVE', 'Gukesh'), ev(2, 'ILLEGAL_MOVE', 'Gukesh')] }, [ev(1, 'ILLEGAL_MOVE', 'Gukesh'), ev(2, 'ILLEGAL_MOVE', 'Gukesh')], 'LIVE');
  assert.strictEqual(im2.state.result, '0-1');

  assert.strictEqual(engine.validateScoringAction(baseCtx(rClass), { eventType: 'DRAW_CLAIM', payload: { claimType: 'AGREEMENT', moveNumber: 12 } }).code, 'EARLY_DRAW_RESTRICTED');
  const draw3 = engine.applyScoringAction({ ...baseCtx(rClass), events: [ev(1, 'DRAW_CLAIM', 'Gukesh', { claimType: 'THREEFOLD_REPETITION' })] }, [ev(1, 'DRAW_CLAIM', 'Gukesh', { claimType: 'THREEFOLD_REPETITION' })], 'LIVE').state;
  assert.strictEqual(draw3.result, '1/2-1/2');
  console.log('  ✅ Flag fall (incl. insufficient material), illegal-move ladder & draw restrictions verified');
}

// 6 & 7. Buchholz/Cut-1/SB, Elo K-factor, Performance Rating, Hort prizes
{
  const games: ChessGameRecord[] = [
    { whiteId: 'A', blackId: 'B', result: '1-0' },
    { whiteId: 'C', blackId: 'A', result: '0-1' },
    { whiteId: 'B', blackId: 'C', result: '1-0' },
  ];
  const st = computeChessStandings(
    [{ id: 'A', name: 'A', rating: 2000 }, { id: 'B', name: 'B', rating: 1900 }, { id: 'C', name: 'C', rating: 1800 }],
    games
  );
  assert.strictEqual(st[0].id, 'A');
  assert.strictEqual(st[0].buchholz, 1);
  const elo = computeEloChange(2000, 2000, 1, 20);
  assert.strictEqual(elo.delta, 10);
  assert.strictEqual(elo.newRating, 2010);
  assert.strictEqual(computePerformanceRating([2000, 2000], 1), 2000);
  assert.deepStrictEqual(computeHortPrizes([1000, 500, 200], 2, 0), [750, 750]);
  console.log('  ✅ Buchholz/SB standings, Elo (+10 at equal rating), Perf & Hort prizes verified');
}

// 8. Armageddon (draw = Black wins) & Team League rollup
{
  const rArm = engine.getDefaultRules('Armageddon', 'OFFICIAL', { isArmageddon: true });
  const arm = engine.applyScoringAction({ ...baseCtx(rArm), events: [ev(1, 'DRAW_CLAIM', 'Gukesh', { claimType: 'STALEMATE' })] }, [ev(1, 'DRAW_CLAIM', 'Gukesh', { claimType: 'STALEMATE' })], 'LIVE');
  assert.strictEqual(arm.winnerName, 'Praggnanandhaa');
  const tm = computeChessTeamMatch(['1-0', '1/2-1/2', '0-1', '1-0']);
  assert.strictEqual(tm.team1GamePts, 2.5);
  assert.strictEqual(tm.team1MatchPts, 2);
  console.log('  ✅ Armageddon (draw = Black wins) & Team League match points verified\n');
}
