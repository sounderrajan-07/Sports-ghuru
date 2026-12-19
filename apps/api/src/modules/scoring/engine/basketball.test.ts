import assert from 'assert';
import { BasketballRuleEngine } from './basketball.engine.js';
import { LineupPlayerInput, MatchEngineContext } from './types.js';

const engine = new BasketballRuleEngine();

const makeTeam = (prefix: string): LineupPlayerInput[] =>
  Array.from({ length: 8 }).map((_, i) => ({
    playerName: `${prefix} B${i + 1}`,
    jerseyNumber: i + 4,
    role: ['Point Guard', 'Shooting Guard', 'Small Forward', 'Power Forward', 'Center'][Math.min(i, 4)],
    isCaptain: i === 0,
    lineupStatus: i < 5 ? 'STARTING' : 'SUBSTITUTE',
    eligibilityStatus: 'ELIGIBLE',
  }));

const makeCtx = (events: any[] = []): MatchEngineContext => {
  const rules = engine.getDefaultRules('5v5', 'OFFICIAL');
  return {
    matchId: 'bb-1',
    sport: 'Basketball',
    format: '5v5',
    status: 'LIVE',
    team1Name: 'Chennai Dunkers',
    team2Name: 'Madurai Flyers',
    rulesConfig: rules,
    ruleProfileType: 'OFFICIAL',
    ruleSnapshot: rules,
    team1Lineup: makeTeam('CD'),
    team2Lineup: makeTeam('MF'),
    events,
    state: {},
    stateVersion: 1,
    lineupConfirmed: true,
  };
};

const ev = (seq: number, eventType: string, teamName: string, actorName: string, value = 0, payload: any = {}) => ({
  id: `bb-${seq}`,
  sequenceNo: seq,
  sport: 'Basketball',
  eventType,
  actorName,
  secondaryActorName: payload.secondaryActorName || null,
  teamName,
  value,
  payloadJson: JSON.stringify(payload),
  commentary: eventType,
  isReverted: false,
  createdAt: new Date(),
});

console.log('🏀 Running Basketball Rule Engine Tests...');

assert.strictEqual(engine.validateStartingLineup(makeTeam('CD').slice(0, 4), makeCtx().ruleSnapshot, 'CD').code, 'INCOMPLETE_LINEUP');
console.log('  ✅ Starting 5 lineup validation verified');

const scoringEvs = [
  ev(1, 'THREE_POINTER', 'Chennai Dunkers', 'CD B1', 3),
  ev(2, 'TWO_POINTER', 'Chennai Dunkers', 'CD B2', 2),
  ev(3, 'FREE_THROW', 'Chennai Dunkers', 'CD B1', 1),
];
const box = engine.applyScoringAction(makeCtx(scoringEvs), scoringEvs, 'LIVE');
assert.strictEqual(box.state.team1Total, 6);
assert.strictEqual(box.playerStats?.['CD B1'].pts, 4);
assert.strictEqual(box.playerStats?.['CD B1'].fg3m, 1);
assert.strictEqual(box.playerStats?.['CD B1'].ftm, 1);
console.log('  ✅ Scoring & box score attribution verified');

// 5 fouls -> auto disqualify -> block substitution back in -> force replacement
const fouls = [1, 2, 3, 4, 5].map((i) => ev(i, 'PERSONAL_FOUL', 'Chennai Dunkers', 'CD B3'));
const ctxFouled = makeCtx(fouls);
const afterFouls = engine.applyScoringAction(ctxFouled, fouls, 'LIVE');
assert.strictEqual(afterFouls.state.disqualifiedPlayers.includes('CD B3'), true);
assert.strictEqual(afterFouls.state.team1.onCourt.length, 4);
assert.strictEqual(
  engine.validateScoringAction(ctxFouled, { eventType: 'TWO_POINTER', teamName: 'Chennai Dunkers', actorName: 'CD B4', value: 2 }).code,
  'INVALID_COURT_COUNT'
);
console.log('  ✅ Personal foul limit (5), disqualification & court-count guard verified');

// Bench player scoring before entering court blocked; after entering allowed
const beforeSub = engine.validateScoringAction(makeCtx(), { eventType: 'TWO_POINTER', teamName: 'Chennai Dunkers', actorName: 'CD B6', value: 2 });
assert.strictEqual(beforeSub.code, 'PLAYER_NOT_ON_COURT');
const subEv = ev(1, 'SUBSTITUTION', 'Chennai Dunkers', 'CD B2', 0, { playerOff: 'CD B2', playerOn: 'CD B6' });
const afterSub = engine.validateScoringAction(makeCtx([subEv]), { eventType: 'TWO_POINTER', teamName: 'Chennai Dunkers', actorName: 'CD B6', value: 2 });
assert.strictEqual(afterSub.valid, true);
console.log('  ✅ Bench substitution eligibility verified\n');
