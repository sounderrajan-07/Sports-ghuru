import assert from 'assert';
import {
  computeTableTennisRankings,
  computeTableTennisTeamTie,
  detectTableTennisRestWarnings,
  TableTennisRuleEngine,
} from './tabletennis.engine.js';
import { LineupPlayerInput, MatchEngineContext } from './types.js';

const engine = new TableTennisRuleEngine();
const ev = (seq: number, eventType: string, teamName: string, actorName: string, payload: any = {}) => ({
  id: `tt-${seq}`,
  sequenceNo: seq,
  sport: 'Table Tennis',
  eventType,
  actorName,
  secondaryActorName: null,
  teamName,
  value: 1,
  payloadJson: JSON.stringify(payload),
  commentary: eventType,
  isReverted: false,
  createdAt: new Date(),
});

const s1: LineupPlayerInput[] = [{ playerName: 'Sharath', role: 'MS', lineupStatus: 'STARTING', eligibilityStatus: 'ELIGIBLE' }];
const s2: LineupPlayerInput[] = [{ playerName: 'Sathiyan', role: 'MS', lineupStatus: 'STARTING', eligibilityStatus: 'ELIGIBLE' }];
const d1: LineupPlayerInput[] = [
  { playerName: 'A1', role: 'MD', lineupStatus: 'STARTING', eligibilityStatus: 'ELIGIBLE' },
  { playerName: 'A2', role: 'MD', lineupStatus: 'STARTING', eligibilityStatus: 'ELIGIBLE' },
];
const d2: LineupPlayerInput[] = [
  { playerName: 'B1', role: 'MD', lineupStatus: 'STARTING', eligibilityStatus: 'ELIGIBLE' },
  { playerName: 'B2', role: 'MD', lineupStatus: 'STARTING', eligibilityStatus: 'ELIGIBLE' },
];

const baseCtx = (rules: any, t1 = s1, t2 = s2, t1Name = 'Sharath', t2Name = 'Sathiyan'): MatchEngineContext => ({
  matchId: 'tt-1',
  sport: 'Table Tennis',
  format: rules.isDoubles ? 'Doubles' : 'Singles',
  status: 'LIVE',
  team1Name: t1Name,
  team2Name: t2Name,
  tossWinner: t1Name,
  rulesConfig: rules,
  ruleProfileType: 'OFFICIAL',
  ruleSnapshot: rules,
  team1Lineup: t1,
  team2Lineup: t2,
  events: [],
  state: {},
  stateVersion: 1,
  lineupConfirmed: true,
});

console.log('🏓 Running Table Tennis v3.0.0 Rule Engine Tests...');

// 1. Deuce: 10-all alternates every 1 pt, no cap (17-15)
{
  const r = engine.getDefaultRules('Singles', 'OFFICIAL', { presetKey: 'ITTF_BO5' });
  const evs: any[] = [];
  let q = 1;
  for (let i = 0; i < 10; i++) {
    evs.push(ev(q++, 'POINT', 'Sharath', 'Sharath'));
    evs.push(ev(q++, 'POINT', 'Sathiyan', 'Sathiyan'));
  }
  const at10 = engine.applyScoringAction({ ...baseCtx(r), events: evs }, evs, 'LIVE').state;
  const srv10 = at10.currentServer;
  evs.push(ev(q++, 'POINT', 'Sharath', 'Sharath')); // 11-10
  const at11 = engine.applyScoringAction({ ...baseCtx(r), events: evs }, evs, 'LIVE').state;
  assert.notStrictEqual(at11.currentServer, srv10); // alternates every 1 pt!
  assert.strictEqual(at11.games[0].isCompleted, false);
  evs.push(ev(q++, 'POINT', 'Sathiyan', 'Sathiyan')); // 11-11
  for (let i = 11; i < 15; i++) {
    evs.push(ev(q++, 'POINT', 'Sharath', 'Sharath'));
    evs.push(ev(q++, 'POINT', 'Sathiyan', 'Sathiyan'));
  }
  evs.push(ev(q++, 'POINT', 'Sharath', 'Sharath')); // 16-15
  evs.push(ev(q++, 'POINT', 'Sharath', 'Sharath')); // 17-15!
  const fin = engine.applyScoringAction({ ...baseCtx(r), events: evs }, evs, 'LIVE').state;
  assert.strictEqual(fin.games[0].team1Points, 17);
  assert.strictEqual(fin.games[0].team2Points, 15);
  assert.strictEqual(fin.games[0].isCompleted, true);
  console.log('  ✅ Deuce 10-all (1-pt serve) & no-cap win (17-15) verified');
}

// 2. Deciding game change ends at 5 + first server alternates each game
{
  const r = engine.getDefaultRules('Singles', 'OFFICIAL', { presetKey: 'BEST_OF_3' });
  const evs: any[] = [];
  let q = 1;
  for (let i = 0; i < 11; i++) evs.push(ev(q++, 'POINT', 'Sharath', 'Sharath'));
  evs.push(ev(q++, 'NEXT_GAME', 'Sharath', 'Sharath'));
  const g2 = engine.applyScoringAction({ ...baseCtx(r), events: evs }, evs, 'LIVE').state;
  assert.strictEqual(g2.currentServer, 'Sathiyan'); // G1 receiver serves first in G2!
  for (let i = 0; i < 11; i++) evs.push(ev(q++, 'POINT', 'Sathiyan', 'Sathiyan'));
  evs.push(ev(q++, 'NEXT_GAME', 'Sathiyan', 'Sathiyan'));
  for (let i = 0; i < 5; i++) evs.push(ev(q++, 'POINT', 'Sharath', 'Sharath'));
  const g3 = engine.applyScoringAction({ ...baseCtx(r), events: evs }, evs, 'LIVE').state;
  assert.strictEqual(g3.games[2].endsSwitchedAt5, true);
  assert.strictEqual(g3.endsSwapped, true);
  assert.strictEqual(g3.towelBreakPrompt, true);
  console.log('  ✅ Deciding game change ends at 5 & next-game server verified');
}

// 3. Doubles exact 4-player rotation + correction
{
  const r = engine.getDefaultRules('Doubles', 'OFFICIAL', { presetKey: 'ITTF_BO5' });
  const c0 = baseCtx(r, d1, d2, 'PairA', 'PairB');
  const pairs: string[] = [];
  const evs: any[] = [];
  for (let i = 0; i < 4; i++) {
    const st = engine.applyScoringAction({ ...c0, events: evs }, evs, 'LIVE').state;
    pairs.push(`${st.currentServer}->${st.currentReceiver}`);
    evs.push(ev(i * 2 + 1, 'POINT', 'PairA', 'A1'));
    evs.push(ev(i * 2 + 2, 'POINT', 'PairB', 'B1'));
  }
  assert.deepStrictEqual(pairs, ['A1->B1', 'B1->A2', 'A2->B2', 'B2->A1']);
  const badSrv = engine.validateScoringAction({ ...c0, events: evs }, { eventType: 'POINT', teamName: 'PairA', payload: { serverName: 'B2' } });
  assert.strictEqual(badSrv.code, 'INVALID_TT_SERVER');
  const corrEvs = [...evs, ev(99, 'SERVICE_ERROR_CORRECTION', 'PairA', 'A1', { offsetDelta: 1 })];
  const afterCorr = engine.applyScoringAction({ ...c0, events: corrEvs }, corrEvs, 'LIVE').state;
  assert.strictEqual(afterCorr.serviceCorrections, 1);
  assert.strictEqual(afterCorr.currentServer, 'B1');
  console.log('  ✅ Doubles exact 4-player rotation & error correction verified');
}

// 4. Expedite system (10m/<18 pts allowed, 18+ blocked, 13-return receiver pt, sticky next game)
{
  const r = engine.getDefaultRules('Singles', 'OFFICIAL', { presetKey: 'ITTF_BO5' });
  const ev18: any[] = [];
  let q = 1;
  for (let i = 0; i < 9; i++) {
    ev18.push(ev(q++, 'POINT', 'Sharath', 'Sharath'));
    ev18.push(ev(q++, 'POINT', 'Sathiyan', 'Sathiyan'));
  }
  const blocked18 = engine.validateScoringAction({ ...baseCtx(r), events: ev18 }, { eventType: 'EXPEDITE_INTRODUCE', payload: { elapsedMinutes: 10 } });
  assert.strictEqual(blocked18.code, 'EXPEDITE_NOT_APPLICABLE_18_POINTS');

  const ev17 = ev18.slice(0, 17);
  const ok17 = engine.validateScoringAction({ ...baseCtx(r), events: ev17 }, { eventType: 'EXPEDITE_INTRODUCE', payload: { elapsedMinutes: 10 } });
  assert.strictEqual(ok17.valid, true);
  const expEvs = [...ev17, ev(18, 'EXPEDITE_INTRODUCE', 'Sharath', 'Sharath', { elapsedMinutes: 10 })];
  const stExp = engine.applyScoringAction({ ...baseCtx(r), events: expEvs }, expEvs, 'LIVE').state;
  assert.strictEqual(stExp.expediteActive, true);
  const retWin = [...expEvs, ev(19, 'EXPEDITE_13_RETURNS', 'Sathiyan', 'Sathiyan')];
  const stRet = engine.applyScoringAction({ ...baseCtx(r), events: retWin }, retWin, 'LIVE').state;
  assert.strictEqual(stRet.games[0].team2Points, 9); // Receiver (Sathiyan) won 13-return point!
  console.log('  ✅ Expedite (10m/<18 pts, 18+ blocked, 13-return receiver pt) verified');
}

// 5. Time-out once per side per match, blocked during rally
{
  const r = engine.getDefaultRules('Singles', 'OFFICIAL', { presetKey: 'ITTF_BO5' });
  const inRally = engine.validateScoringAction(baseCtx(r), { eventType: 'TIMEOUT', teamName: 'Sharath', payload: { inRally: true } });
  assert.strictEqual(inRally.code, 'TIMEOUT_BLOCKED_DURING_RALLY');
  const toEv = [ev(1, 'TIMEOUT', 'Sharath', 'Sharath')];
  const blocked2 = engine.validateScoringAction({ ...baseCtx(r), events: toEv }, { eventType: 'TIMEOUT', teamName: 'Sharath' });
  assert.strictEqual(blocked2.code, 'TIMEOUT_EXHAUSTED');
  console.log('  ✅ Time-out once per side & rally block verified');
}

// 6. Cards: Yellow -> YR1 (+1 pt) -> YR2 (+2 pts) -> Red (DQ)
{
  const r = engine.getDefaultRules('Singles', 'OFFICIAL', { presetKey: 'ITTF_BO5' });
  const cEvs = [
    ev(1, 'CARD', 'Sharath', 'Sharath', { reason: 'Illegal advice' }),
    ev(2, 'CARD', 'Sharath', 'Sharath', { reason: 'Delay' }),
    ev(3, 'CARD', 'Sharath', 'Sharath', { reason: 'Misconduct' }),
  ];
  const st3 = engine.applyScoringAction({ ...baseCtx(r), events: cEvs }, cEvs, 'LIVE').state;
  assert.strictEqual(st3.games[0].team2Points, 3); // +1 then +2!
  const st4 = engine.applyScoringAction({ ...baseCtx(r), events: [...cEvs, ev(4, 'CARD', 'Sharath', 'Sharath', { reason: 'Severe' })] }, [...cEvs, ev(4, 'CARD', 'Sharath', 'Sharath', { reason: 'Severe' })], 'LIVE');
  assert.strictEqual(st4.winnerName, 'Sathiyan');
  assert.strictEqual(st4.state.terminationReason, 'DISQUALIFICATION');
  console.log('  ✅ Cards Yellow -> YR1 (+1) -> YR2 (+2) -> Red (DQ) verified');
}

// 7. Let replay, 8. Comeback 0-2 -> 3-2, 9. Team tie & rest warning
{
  const r = engine.getDefaultRules('Singles', 'OFFICIAL', { presetKey: 'ITTF_BO5', team1Seed: 6, team2Seed: 1 });
  const letSt = engine.applyScoringAction({ ...baseCtx(r), events: [ev(1, 'LET', 'Sharath', 'Sharath')] }, [ev(1, 'LET', 'Sharath', 'Sharath')], 'LIVE').state;
  assert.strictEqual(letSt.letsCount, 1);
  assert.strictEqual(letSt.games[0].team1Points, 0);

  const cb: any[] = [];
  let q = 1;
  for (let g = 0; g < 2; g++) {
    for (let i = 0; i < 11; i++) cb.push(ev(q++, 'POINT', 'Sathiyan', 'Sathiyan'));
    cb.push(ev(q++, 'NEXT_GAME', 'Sathiyan', 'Sathiyan'));
  }
  for (let g = 0; g < 3; g++) {
    for (let i = 0; i < 11; i++) cb.push(ev(q++, 'POINT', 'Sharath', 'Sharath'));
    if (g < 2) cb.push(ev(q++, 'NEXT_GAME', 'Sharath', 'Sharath'));
  }
  const fin = engine.applyScoringAction({ ...baseCtx(r), events: cb }, cb, 'LIVE');
  assert.strictEqual(fin.winnerName, 'Sharath');
  const codes = fin.state.milestones.map((m: any) => m.code);
  assert.ok(codes.includes('COMEBACK_WIN'));
  assert.ok(codes.includes('DECIDER_SPECIALIST'));
  assert.ok(codes.includes('GIANT_KILLER'));

  const tie = computeTableTennisTeamTie([
    { order: 1, category: 'MD', team1Entry: 'A', team2Entry: 'B', winnerSide: 'TEAM1', status: 'COMPLETED' },
    { order: 2, category: 'MS', team1Entry: 'C', team2Entry: 'D', winnerSide: 'TEAM1', status: 'COMPLETED' },
    { order: 3, category: 'WS', team1Entry: 'E', team2Entry: 'F', winnerSide: 'TEAM1', status: 'WALKOVER' },
    { order: 4, category: 'MS', team1Entry: 'G', team2Entry: 'H', status: 'SCHEDULED' },
    { order: 5, category: 'WS', team1Entry: 'I', team2Entry: 'J', status: 'SCHEDULED' },
  ]);
  assert.strictEqual(tie.tieWinner, 'TEAM1');
  assert.strictEqual(tie.rubbers[3].status, 'SKIPPED_DEAD_RUBBER');
  assert.strictEqual(computeTableTennisRankings([
    { playerId: 'p1', playerName: 'Old', category: 'MS', points: 1000, ageDays: 365 },
    { playerId: 'p2', playerName: 'New', category: 'MS', points: 900, ageDays: 0 },
  ], { decayPerYear: 0.2 })[0].playerName, 'New');
  assert.strictEqual(detectTableTennisRestWarnings([
    { matchId: 'm1', tableNo: 'T1', startTimeIso: '2027-01-10T10:00:00Z', estimatedMinutes: 30, playerNames: ['Sharath'] },
    { matchId: 'm2', tableNo: 'T2', startTimeIso: '2027-01-10T10:40:00Z', estimatedMinutes: 30, playerNames: ['Sharath'] },
  ], 20).length, 1);
  console.log('  ✅ Let replay, Comeback 0-2->3-2, Giant Killer, Team Tie, Rankings & Rest Warnings verified\n');
}
