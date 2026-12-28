import assert from 'assert';
import {
  buildCelebrationPayloadFromMatchEvent,
  CelebrationQueue,
  formatWicketDismissalPlain,
  getCelebrationPriority,
} from '../../../../../web/src/lib/celebrationEngine.js';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ✅ ${name}`);
}

console.log('🎬 Running Phase 2 — Celebration Engine QA Suite...');

test('1. Deduplication blocks duplicate eventId on reconnect', () => {
  const q = new CelebrationQueue(2);
  const first = q.enqueue({ eventId: 'ev-1', matchId: 'm1', eventType: 'SIX', playerName: 'Virat', teamName: 'RCB', timestamp: '' });
  assert.strictEqual(first.accepted, true);
  assert.strictEqual(first.startNow?.eventId, 'ev-1');

  const dup = q.enqueue({ eventId: 'ev-1', matchId: 'm1', eventType: 'SIX', playerName: 'Virat', teamName: 'RCB', timestamp: '' });
  assert.strictEqual(dup.accepted, false);
  assert.strictEqual(dup.reason, 'DUPLICATE');
});

test('2. Priority queue (max 2) keeps higher priority and drops lowest', () => {
  const q = new CelebrationQueue(2);
  q.enqueue({ eventId: 'a', matchId: 'm1', eventType: 'FOUR', playerName: 'A', teamName: 'T', timestamp: '' });
  q.enqueue({ eventId: 'b', matchId: 'm1', eventType: 'SIX', playerName: 'B', teamName: 'T', timestamp: '' });
  q.enqueue({ eventId: 'c', matchId: 'm1', eventType: 'FIFTY', playerName: 'C', teamName: 'T', timestamp: '' });
  // Adding a low-priority MAIDEN should be dropped
  const dropped = q.enqueue({ eventId: 'd', matchId: 'm1', eventType: 'MAIDEN', playerName: 'D', teamName: 'T', timestamp: '' });
  assert.strictEqual(dropped.accepted, false);
  assert.strictEqual(dropped.reason, 'DROPPED_LOW_PRIORITY');
  assert.strictEqual(q.getPendingCount(), 2);

  // Next out MUST be FIFTY before SIX
  assert.strictEqual(q.next()?.eventId, 'c');
  assert.strictEqual(q.next()?.eventId, 'b');
  assert.strictEqual(q.next(), null);
});

test('3. Unknown event ignored & undo removes event cleanly', () => {
  const q = new CelebrationQueue(2);
  const unk = q.enqueue({ eventId: 'x', matchId: 'm1', eventType: 'DOT_BALL' as any, playerName: 'A', teamName: 'T', timestamp: '' });
  assert.strictEqual(unk.accepted, false);
  assert.strictEqual(unk.reason, 'UNKNOWN_EVENT');

  q.enqueue({ eventId: 'u1', matchId: 'm1', eventType: 'SIX', playerName: 'A', teamName: 'T', timestamp: '' });
  q.removeByEventId('u1');
  assert.strictEqual(q.getActive(), null);
});

test('4. Plain EN/TA dismissal lines format all cricket wicket types cleanly', () => {
  assert.strictEqual(formatWicketDismissalPlain({ wicketType: 'Caught & Bowled', bowler: 'Mahi' }).en, 'c & b Mahi');
  assert.strictEqual(formatWicketDismissalPlain({ wicketType: 'Caught', fielder: 'Jaddu', bowler: 'Mahi' }).en, 'c Jaddu b Mahi');
  assert.strictEqual(formatWicketDismissalPlain({ wicketType: 'Bowled', bowler: 'Mahi' }).en, 'b Mahi');
  assert.strictEqual(formatWicketDismissalPlain({ wicketType: 'Bowled', bowler: 'Mahi' }).ta, 'Bowled by Mahi');
  assert.strictEqual(formatWicketDismissalPlain({ wicketType: 'LBW', bowler: 'Mahi' }).en, 'lbw b Mahi');
  assert.strictEqual(formatWicketDismissalPlain({ wicketType: 'Run Out', fielder: 'Ruturaj' }).en, 'run out (Ruturaj)');
  assert.strictEqual(formatWicketDismissalPlain({ wicketType: 'Stumped', fielder: 'Dhoni', bowler: 'Jadeja' }).en, 'st Dhoni b Jadeja');
  assert.strictEqual(formatWicketDismissalPlain({ wicketType: 'Hit Wicket', bowler: 'Siraj' }).en, 'hit wicket b Siraj');
});

test('5. Priority order matches pack spec', () => {
  assert.ok(getCelebrationPriority('SERIES_WIN') > getCelebrationPriority('MATCH_WIN'));
  assert.ok(getCelebrationPriority('HUNDRED') > getCelebrationPriority('FIFTY'));
  assert.ok(getCelebrationPriority('HAT_TRICK') > getCelebrationPriority('FIVE_WICKET'));
  assert.ok(getCelebrationPriority('SIX') > getCelebrationPriority('FOUR'));
  assert.ok(getCelebrationPriority('FOUR') > getCelebrationPriority('MAIDEN'));
});

test('6. Fifty on a SIX ball produces ONE takeover (FIFTY) with SIX sub-line', () => {
  const payload = buildCelebrationPayloadFromMatchEvent(
    {
      id: 'm1',
      sport: 'Cricket',
      team1Name: 'CSK',
      team2Name: 'RCB',
      state: {
        innings: [
          {
            inningsNumber: 1,
            battingTeam: 'CSK',
            bowlingTeam: 'RCB',
            runs: 60,
            wickets: 1,
            legalBalls: 20,
            oversDisplay: '3.2',
            battingCard: [{ playerName: 'Soundhar', runs: 52, balls: 18, fours: 5, sixes: 3 }],
          },
        ],
      },
    },
    { id: 'b20', eventType: 'BALL', actorName: 'Soundhar', value: 6, payload: { runsOffBat: 6 } }
  );
  assert.strictEqual(payload?.eventType, 'FIFTY');
  assert.ok(payload?.secondaryNote?.includes('SIX'));
  assert.strictEqual(payload?.milestoneCountTarget, 50);
});

test('7. Win celebration blocked on RESULT_PENDING_APPROVAL; fires on COMPLETED', () => {
  const blocked = buildCelebrationPayloadFromMatchEvent(
    { id: 'm1', sport: 'Cricket', status: 'RESULT_PENDING_APPROVAL', team1Name: 'CSK', team2Name: 'RCB', winnerName: 'CSK' },
    { id: 'st1', eventType: 'STATUS_CHANGE' }
  );
  assert.strictEqual(blocked, null);

  const okWin = buildCelebrationPayloadFromMatchEvent(
    { id: 'm1', sport: 'Cricket', status: 'COMPLETED', team1Name: 'CSK', team2Name: 'RCB', winnerName: 'CSK', resultSummary: 'CSK won by 18 runs' },
    { id: 'st2', eventType: 'STATUS_CHANGE' }
  );
  assert.strictEqual(okWin?.eventType, 'MATCH_WIN');
  assert.strictEqual(okWin?.resultSummary, 'CSK won by 18 runs');
});

test('8. Hat-trick takes priority over 5-wicket haul on same ball', () => {
  const match = {
    id: 'm1',
    sport: 'Cricket',
    team1Name: 'CSK',
    team2Name: 'RCB',
    state: {
      innings: [
        {
          inningsNumber: 1,
          battingTeam: 'RCB',
          bowlingTeam: 'CSK',
          runs: 40,
          wickets: 5,
          legalBalls: 18,
          oversDisplay: '3.0',
          bowlingCard: [{ playerName: 'Mahi', wickets: 5, runsConceded: 12, overs: '2.0', economy: 6 }],
        },
      ],
    },
  };
  const evs = [
    { id: 'w3', eventType: 'BALL', actorName: 'Bat3', secondaryActorName: 'Mahi', payload: { isWicket: true, wicketType: 'Bowled' } },
    { id: 'w2', eventType: 'BALL', actorName: 'Bat2', secondaryActorName: 'Mahi', payload: { isWicket: true, wicketType: 'LBW' } },
    { id: 'w1', eventType: 'BALL', actorName: 'Bat1', secondaryActorName: 'Mahi', payload: { isWicket: true, wicketType: 'Caught' } },
  ];
  const payload = buildCelebrationPayloadFromMatchEvent(match, evs[0], evs);
  assert.strictEqual(payload?.eventType, 'HAT_TRICK');
  assert.ok(payload?.secondaryNote?.includes('5-wicket'));
  assert.strictEqual(payload?.hatTrickVictims?.length, 3);
});

console.log(`🎉 Phase 2 Celebration Engine QA PASSED: ${passed}/8 checks!`);
