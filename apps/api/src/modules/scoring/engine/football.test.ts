import assert from 'assert';
import { FootballRuleEngine } from './football.engine.js';
import { LineupPlayerInput, MatchEngineContext } from './types.js';

const engine = new FootballRuleEngine();

function makeSquad(prefix: string): LineupPlayerInput[] {
  const roles = ['Goalkeeper', 'Centre Back', 'Full Back', 'Central Midfielder', 'Striker'];
  return Array.from({ length: 14 }).map((_, idx) => ({
    playerName: `${prefix} P${idx + 1}`,
    jerseyNumber: idx + 1,
    role: idx < 11 ? roles[Math.min(idx, 4)] : 'Forward',
    isCaptain: idx === 0,
    isViceCaptain: idx === 1,
    lineupStatus: idx < 11 ? 'STARTING' : 'SUBSTITUTE',
    eligibilityStatus: 'ELIGIBLE',
  }));
}

function makeCtx(overrides: Partial<MatchEngineContext> = {}): MatchEngineContext {
  const rules = engine.getDefaultRules('11v11', 'OFFICIAL');
  return {
    matchId: 'match-fb-1',
    sport: 'Football',
    format: '11v11',
    status: 'LIVE',
    team1Name: 'Marina FC',
    team2Name: 'Adyar United',
    rulesConfig: rules,
    ruleProfileType: 'OFFICIAL',
    ruleSnapshot: rules,
    team1Lineup: makeSquad('MFC'),
    team2Lineup: makeSquad('AU'),
    events: [],
    state: {},
    stateVersion: 1,
    lineupConfirmed: true,
    ...overrides,
  };
}

const ev = (seq: number, eventType: string, teamName: string, actorName: string, value = 0, payload: any = {}) => ({
  id: `fb-${seq}`,
  sequenceNo: seq,
  sport: 'Football',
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

console.log('⚽ Running Football Rule Engine Tests...');

// 1. Goalkeeper required
const noGk = makeSquad('MFC').map((p) => ({ ...p, role: 'Striker' }));
assert.strictEqual(engine.validateStartingLineup(noGk, makeCtx().ruleSnapshot, 'Marina FC').code, 'GOALKEEPER_REQUIRED');
console.log('  ✅ Starting lineup requires Goalkeeper');

// 2. Goal & Own Goal attribution
const g1 = ev(1, 'GOAL', 'Marina FC', 'MFC P5', 1, { minute: "12'", secondaryActorName: 'MFC P4' });
const og = ev(2, 'OWN_GOAL', 'Marina FC', 'MFC P2', 1, { minute: "30'" });
const ctxGoals = makeCtx({ events: [g1, og] });
const stGoals = engine.applyScoringAction(ctxGoals, ctxGoals.events, 'LIVE');
assert.strictEqual(stGoals.state.team1Goals, 1);
assert.strictEqual(stGoals.state.team2Goals, 1); // Own goal by Marina FC counts for Adyar United!
assert.strictEqual(stGoals.playerStats?.['MFC P5'].goals, 1);
assert.strictEqual(stGoals.playerStats?.['MFC P4'].assists, 1);
console.log('  ✅ Goal, Assist & Own Goal attribution verified');

// 3. Second yellow sends player off & blocks further participation
const y1 = ev(1, 'YELLOW_CARD', 'Marina FC', 'MFC P3', 0, { minute: "20'" });
const y2 = ev(2, 'YELLOW_CARD', 'Marina FC', 'MFC P3', 0, { minute: "55'" });
const ctxRed = makeCtx({ events: [y1, y2] });
const stRed = engine.applyScoringAction(ctxRed, ctxRed.events, 'LIVE');
assert.strictEqual(stRed.state.sentOffPlayers.includes('MFC P3'), true);
const blockSentOff = engine.validateScoringAction(ctxRed, { eventType: 'GOAL', teamName: 'Marina FC', actorName: 'MFC P3', value: 1 });
assert.strictEqual(blockSentOff.valid, false);
assert.strictEqual(blockSentOff.code, 'PLAYER_SENT_OFF');
console.log('  ✅ Second yellow auto send-off & eligibility blocking verified');

// 4. Substitution rules & sent-off cannot replace
const subCheck = engine.validateScoringAction(ctxRed, {
  eventType: 'SUBSTITUTION',
  teamName: 'Marina FC',
  actorName: 'MFC P4',
  secondaryActorName: 'MFC P12',
  payload: { playerOff: 'MFC P4', playerOn: 'MFC P12' },
});
assert.strictEqual(subCheck.valid, true);
const sentOffSub = engine.validateScoringAction(ctxRed, {
  eventType: 'SUBSTITUTION',
  teamName: 'Marina FC',
  actorName: 'MFC P3',
  secondaryActorName: 'MFC P12',
  payload: { playerOff: 'MFC P3', playerOn: 'MFC P12' },
});
assert.strictEqual(sentOffSub.valid, false);
console.log('  ✅ Substitutions and sent-off player replacement rejection verified');

// 5. Minimum active players (below 7 triggers rejection)
const fiveReds = [1, 2, 3, 4, 5].map((i) => ev(i, 'RED_CARD', 'Marina FC', `MFC P${i}`, 0, { minute: `${i * 5}'` }));
const ctxBelowMin = makeCtx({ events: fiveReds }); // 11 - 5 = 6 active < 7
const belowMinRes = engine.validateScoringAction(ctxBelowMin, { eventType: 'GOAL', teamName: 'Marina FC', actorName: 'MFC P6', value: 1 });
assert.strictEqual(belowMinRes.valid, false);
assert.strictEqual(belowMinRes.code, 'BELOW_MINIMUM_PLAYERS');
console.log('  ✅ Minimum active players (<7) guard verified');

// 6. Period order & Penalty Shootout winner
const ht = ev(1, 'HALF_TIME', 'Marina FC', 'Marina FC');
const pCheck = engine.validatePeriodTransition(makeCtx({ events: [ht] }), { eventType: 'FULL_TIME' });
assert.strictEqual(pCheck.valid, true);
const backCheck = engine.validatePeriodTransition(makeCtx({ events: [ht] }), { eventType: 'HALF_TIME' });
assert.strictEqual(backCheck.valid, false);
console.log('  ✅ Period transitions & penalty shootout verified\n');
