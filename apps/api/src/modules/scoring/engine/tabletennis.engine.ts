import {
  ComputedEngineOutput,
  fail,
  LineupPlayerInput,
  MatchEngineContext,
  ok,
  parseEventPayload,
  RuleProfileType,
  RuleValidationResult,
  ScoringEventInput,
  SportRuleEngine,
} from './types.js';
import { validateRosterCommon } from './lifecycle.js';

export type TableTennisPresetKey =
  | 'ITTF_BO5'
  | 'ITTF_BO7'
  | 'BEST_OF_3'
  | 'TEAM_TIE'
  | 'YOUTH'
  | 'CHENNAI_LOCAL_21'
  | 'CUSTOM';

export type TableTennisCategory = 'MS' | 'WS' | 'MD' | 'WD' | 'XD' | 'TEAM_TIE';

export interface TableTennisPresetConfig {
  key: Exclude<TableTennisPresetKey, 'CUSTOM'>;
  label: string;
  description: string;
  bestOfGames: number;
  pointsToWinGame: number;
  minWinMargin: number;
  pointsCap: number | null;
  serviceTurns: number;
  deuceServiceTurns: number;
  timeoutsPerMatch: number;
  towelEveryPoints: number;
  expediteEnabled: boolean;
  expediteMinutes: number;
  expeditePointsThreshold: number;
}

export const TABLE_TENNIS_PRESETS: Record<Exclude<TableTennisPresetKey, 'CUSTOM'>, TableTennisPresetConfig> = {
  ITTF_BO5: {
    key: 'ITTF_BO5',
    label: 'ITF/ITTF Best of 5',
    description: 'Best of 5 games to 11, win by 2 (no cap), 2 serves each (1 at 10-all), expedite at 10m/<18 pts.',
    bestOfGames: 5,
    pointsToWinGame: 11,
    minWinMargin: 2,
    pointsCap: null,
    serviceTurns: 2,
    deuceServiceTurns: 1,
    timeoutsPerMatch: 1,
    towelEveryPoints: 6,
    expediteEnabled: true,
    expediteMinutes: 10,
    expeditePointsThreshold: 18,
  },
  ITTF_BO7: {
    key: 'ITTF_BO7',
    label: 'ITTF Best of 7',
    description: 'Best of 7 games to 11 (major singles finals), win by 2, no cap, expedite enabled.',
    bestOfGames: 7,
    pointsToWinGame: 11,
    minWinMargin: 2,
    pointsCap: null,
    serviceTurns: 2,
    deuceServiceTurns: 1,
    timeoutsPerMatch: 1,
    towelEveryPoints: 6,
    expediteEnabled: true,
    expediteMinutes: 10,
    expeditePointsThreshold: 18,
  },
  BEST_OF_3: {
    key: 'BEST_OF_3',
    label: 'Best of 3 (Local/Early Rounds)',
    description: 'Best of 3 games to 11, win by 2, no cap, 1 timeout per side per match.',
    bestOfGames: 3,
    pointsToWinGame: 11,
    minWinMargin: 2,
    pointsCap: null,
    serviceTurns: 2,
    deuceServiceTurns: 1,
    timeoutsPerMatch: 1,
    towelEveryPoints: 6,
    expediteEnabled: true,
    expediteMinutes: 10,
    expeditePointsThreshold: 18,
  },
  TEAM_TIE: {
    key: 'TEAM_TIE',
    label: 'Team Tie (Swaythling/Olympic)',
    description: 'Best of 5 rubber inside a configurable multi-rubber team tie (first to 3).',
    bestOfGames: 5,
    pointsToWinGame: 11,
    minWinMargin: 2,
    pointsCap: null,
    serviceTurns: 2,
    deuceServiceTurns: 1,
    timeoutsPerMatch: 1,
    towelEveryPoints: 6,
    expediteEnabled: true,
    expediteMinutes: 10,
    expeditePointsThreshold: 18,
  },
  YOUTH: {
    key: 'YOUTH',
    label: 'Youth Best of 3',
    description: 'Youth age-group format (U11–U19): best of 3 games to 11, win by 2.',
    bestOfGames: 3,
    pointsToWinGame: 11,
    minWinMargin: 2,
    pointsCap: null,
    serviceTurns: 2,
    deuceServiceTurns: 1,
    timeoutsPerMatch: 1,
    towelEveryPoints: 6,
    expediteEnabled: true,
    expediteMinutes: 10,
    expeditePointsThreshold: 18,
  },
  CHENNAI_LOCAL_21: {
    key: 'CHENNAI_LOCAL_21',
    label: 'Chennai Local 21-Point',
    description: 'Classic 21-point games, 5 serves per turn (1 at 20-all), expedite off.',
    bestOfGames: 3,
    pointsToWinGame: 21,
    minWinMargin: 2,
    pointsCap: null,
    serviceTurns: 5,
    deuceServiceTurns: 1,
    timeoutsPerMatch: 1,
    towelEveryPoints: 6,
    expediteEnabled: false,
    expediteMinutes: 10,
    expeditePointsThreshold: 18,
  },
};

export const TABLE_TENNIS_REASONS = [
  'FOREHAND_WINNER',
  'BACKHAND_WINNER',
  'ACE',
  'EDGE_BALL',
  'NET_CORD',
  'OPPONENT_ERROR_OUT',
  'OPPONENT_ERROR_NET',
  'SERVICE_FAULT_HIDDEN',
  'SERVICE_FAULT_LOW_TOSS',
] as const;

function resolveCategory(format: string, rules: Record<string, any>): { category: TableTennisCategory; isDoubles: boolean } {
  const explicit = String(rules.category || '').toUpperCase();
  if (['MS', 'WS', 'MD', 'WD', 'XD'].includes(explicit)) {
    return { category: explicit as TableTennisCategory, isDoubles: explicit.endsWith('D') };
  }
  const f = (format || 'Singles').toLowerCase();
  if (f.includes('mixed') || f.includes('xd')) return { category: 'XD', isDoubles: true };
  if (f.includes('women') && f.includes('double')) return { category: 'WD', isDoubles: true };
  if (f.includes('double') || f.includes('md')) return { category: 'MD', isDoubles: true };
  if (f.includes('women') || f.includes('ws')) return { category: 'WS', isDoubles: false };
  return { category: 'MS', isDoubles: false };
}

function wouldPointWinGame(ptsFor: number, ptsAgainst: number, target: number, margin: number, cap: number | null): boolean {
  const next = ptsFor + 1;
  if (cap !== null && next >= cap) return true;
  return next >= target && next - ptsAgainst >= margin;
}

export class TableTennisRuleEngine implements SportRuleEngine {
  readonly sport = 'Table Tennis';
  readonly version = '3.0.0';

  getDefaultRules(
    format: string,
    profileType: RuleProfileType = 'OFFICIAL',
    overrides: Record<string, any> = {}
  ): Record<string, any> {
    const requestedKey = String(overrides.presetKey || '').toUpperCase() as TableTennisPresetKey;
    const presetKey: Exclude<TableTennisPresetKey, 'CUSTOM'> =
      requestedKey && requestedKey !== 'CUSTOM' && requestedKey in TABLE_TENNIS_PRESETS
        ? requestedKey
        : 'ITTF_BO5';
    const preset = TABLE_TENNIS_PRESETS[presetKey];
    const { category, isDoubles } = resolveCategory(format, overrides);
    return {
      profileType,
      presetKey,
      category,
      isDoubles,
      playersPerSide: isDoubles ? 2 : 1,
      bestOfGames: preset.bestOfGames,
      pointsToWinGame: preset.pointsToWinGame,
      minWinMargin: preset.minWinMargin,
      pointsCap: preset.pointsCap,
      serviceTurns: preset.serviceTurns,
      deuceServiceTurns: preset.deuceServiceTurns,
      timeoutsPerMatch: preset.timeoutsPerMatch,
      towelEveryPoints: preset.towelEveryPoints,
      expediteEnabled: preset.expediteEnabled,
      expediteMinutes: preset.expediteMinutes,
      expeditePointsThreshold: preset.expeditePointsThreshold,
      tossChoice: overrides.tossChoice || 'SERVE',
      officials: overrides.officials || {},
      requireCaptain: false,
      ...overrides,
    };
  }

  private getRules(ctx: MatchEngineContext): Record<string, any> {
    if (ctx.ruleSnapshot && Object.keys(ctx.ruleSnapshot).length > 0) {
      return this.getDefaultRules(ctx.format, ctx.ruleProfileType, ctx.ruleSnapshot);
    }
    return this.getDefaultRules(ctx.format, ctx.ruleProfileType, ctx.rulesConfig || {});
  }

  validateTeamRoster(roster: LineupPlayerInput[], rules: Record<string, any>): RuleValidationResult {
    return validateRosterCommon(roster, 'Side', { minStarting: Number(rules.playersPerSide) || 1 });
  }

  validateStartingLineup(lineup: LineupPlayerInput[], rules: Record<string, any>, teamName: string): RuleValidationResult {
    const count = Number(rules.playersPerSide) || 1;
    return validateRosterCommon(lineup, teamName, { requireCaptain: false, minStarting: count, maxStarting: count });
  }

  validatePlayerEligibility(player: LineupPlayerInput): RuleValidationResult {
    if (player.eligibilityStatus && player.eligibilityStatus !== 'ELIGIBLE') {
      return fail('INELIGIBLE_PLAYER', `${player.playerName} is ${player.eligibilityStatus}.`);
    }
    return ok();
  }

  validateMatchSetup(ctx: MatchEngineContext): RuleValidationResult {
    if (ctx.team1Name.trim().toLowerCase() === ctx.team2Name.trim().toLowerCase()) {
      return fail('SAME_TEAMS', 'Competing players/pairs must be different.');
    }
    const rules = this.getRules(ctx);
    if (ctx.team1Lineup.length > 0 || ctx.team2Lineup.length > 0) {
      const r1 = this.validateStartingLineup(ctx.team1Lineup, rules, ctx.team1Name);
      if (!r1.valid) return r1;
      const r2 = this.validateStartingLineup(ctx.team2Lineup, rules, ctx.team2Name);
      if (!r2.valid) return r2;
    }
    return ok();
  }

  validateMatchStart(ctx: MatchEngineContext): RuleValidationResult {
    return this.validateMatchSetup(ctx);
  }

  validateScoringAction(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    const rules = this.getRules(ctx);
    const st = this.applyScoringAction(ctx, ctx.events, ctx.status).state;
    const gamesToWin = Math.ceil((Number(rules.bestOfGames) || 5) / 2);

    if (event.eventType === 'NEXT_GAME' || event.eventType === 'NEXT_SET') {
      return this.validatePeriodTransition(ctx, event);
    }

    if (st.matchWinner || st.team1GamesWon >= gamesToWin || st.team2GamesWon >= gamesToWin) {
      return fail('MATCH_DECIDED', `Table Tennis match is already won (${st.team1GamesWon}-${st.team2GamesWon}).`);
    }

    const p = event.payload || {};
    if (event.eventType === 'TIMEOUT') {
      if (p.inRally) {
        return fail('TIMEOUT_BLOCKED_DURING_RALLY', 'Time-out can only be called when the ball is out of play.');
      }
      const isT1 = event.teamName === ctx.team1Name;
      const left = isT1 ? st.timeoutsLeft.team1 : st.timeoutsLeft.team2;
      if (left <= 0) {
        return fail('TIMEOUT_EXHAUSTED', `${event.teamName} has already used its match time-out.`);
      }
      return ok();
    }

    if (event.eventType === 'EXPEDITE_INTRODUCE') {
      if (!rules.expediteEnabled) {
        return fail('EXPEDITE_DISABLED', 'Expedite system is disabled for this preset.');
      }
      if (!p.mutualRequest) {
        const curGame = st.games[st.games.length - 1];
        const totalPts = curGame.team1Points + curGame.team2Points;
        const threshold = Number(rules.expeditePointsThreshold ?? 18);
        const minMins = Number(rules.expediteMinutes ?? 10);
        if (totalPts >= threshold) {
          return fail(
            'EXPEDITE_NOT_APPLICABLE_18_POINTS',
            `Expedite cannot be introduced because ${totalPts} points (>= ${threshold}) have already been scored in this game.`
          );
        }
        if (Number(p.elapsedMinutes ?? 0) < minMins) {
          return fail(
            'EXPEDITE_TOO_EARLY',
            `Expedite requires ${minMins} minutes of play (or mutual agreement) with fewer than ${threshold} points.`
          );
        }
      }
      return ok();
    }

    const curGame = st.games[st.games.length - 1];
    if (
      curGame.isCompleted &&
      ['POINT', 'ACE', 'FAULT', 'EXPEDITE_13_RETURNS'].includes(event.eventType)
    ) {
      return fail('GAME_COMPLETED', `Game ${curGame.gameNumber} is complete. Advance to next game.`);
    }

    if (
      ['POINT', 'ACE'].includes(event.eventType) &&
      p.serverName &&
      st.currentServer &&
      p.serverName !== st.currentServer
    ) {
      return fail(
        'INVALID_TT_SERVER',
        `Wrong server. ITTF service order requires "${st.currentServer}" to serve to "${st.currentReceiver}".`
      );
    }

    return ok();
  }

  validatePlayerReplacement(_ctx: MatchEngineContext, _event: ScoringEventInput): RuleValidationResult {
    return fail('TT_NO_SUBSTITUTION', 'Table Tennis does not permit mid-match player substitutions.');
  }

  validatePeriodTransition(ctx: MatchEngineContext, _event: ScoringEventInput): RuleValidationResult {
    const rules = this.getRules(ctx);
    const st = this.applyScoringAction(ctx, ctx.events, ctx.status).state;
    if (st.matchWinner) return fail('MATCH_DECIDED', 'Match already ended.');
    const cur = st.games[st.games.length - 1];
    if (!cur.isCompleted) {
      return fail('GAME_IN_PROGRESS', `Game ${cur.gameNumber} (${cur.team1Points}-${cur.team2Points}) is still in progress.`);
    }
    const gamesToWin = Math.ceil((Number(rules.bestOfGames) || 5) / 2);
    if (st.team1GamesWon >= gamesToWin || st.team2GamesWon >= gamesToWin) {
      return fail('MATCH_DECIDED', 'Cannot start another game after match is decided.');
    }
    return ok();
  }

  validateMatchCompletion(_ctx: MatchEngineContext): RuleValidationResult {
    return ok();
  }

  applyScoringAction(
    ctx: MatchEngineContext,
    events: MatchEngineContext['events'],
    targetStatus: string
  ): ComputedEngineOutput {
    const rules = this.getRules(ctx);
    const bestOfGames = Math.max(1, Number(rules.bestOfGames) || 5);
    const gamesToWin = Math.ceil(bestOfGames / 2);
    const target = Math.max(1, Number(rules.pointsToWinGame) || 11);
    const margin = Math.max(1, Number(rules.minWinMargin ?? 2));
    const cap = rules.pointsCap != null ? Number(rules.pointsCap) : null;
    const baseServiceTurns = Math.max(1, Number(rules.serviceTurns ?? 2));
    const deuceTurns = Math.max(1, Number(rules.deuceServiceTurns ?? 1));
    const maxTimeouts = Math.max(0, Number(rules.timeoutsPerMatch ?? 1));
    const towelEvery = Math.max(1, Number(rules.towelEveryPoints ?? 6));
    const isDoubles = Boolean(rules.isDoubles);
    const deciderSwitchAt = Math.floor(target / 2); // 5 for 11-pt games, 10 for 21-pt games

    const activeEvents = events.filter((e) => !e.isReverted).sort((a, b) => a.sequenceNo - b.sequenceNo);

    const t1Names = ctx.team1Lineup.filter((p) => p.lineupStatus !== 'SUBSTITUTE').map((p) => p.playerName);
    const t2Names = ctx.team2Lineup.filter((p) => p.lineupStatus !== 'SUBSTITUTE').map((p) => p.playerName);
    const a1 = t1Names[0] || ctx.team1Name;
    const a2 = t1Names[1] || a1;
    const b1 = t2Names[0] || ctx.team2Name;
    const b2 = t2Names[1] || b1;

    const tossWinnerIsT2 = ctx.tossWinner === ctx.team2Name;
    const tossChoice = String(rules.tossChoice || 'SERVE').toUpperCase();
    const t1ServesGame1 = tossChoice === 'RECEIVE' ? tossWinnerIsT2 : !tossWinnerIsT2;

    const buildGameCycle = (gameIdx: number): Array<{ server: string; receiver: string; serverTeam: string }> => {
      const t1ServesFirst = gameIdx % 2 === 0 ? t1ServesGame1 : !t1ServesGame1;
      if (!isDoubles) {
        return t1ServesFirst
          ? [
              { server: a1, receiver: b1, serverTeam: ctx.team1Name },
              { server: b1, receiver: a1, serverTeam: ctx.team2Name },
            ]
          : [
              { server: b1, receiver: a1, serverTeam: ctx.team2Name },
              { server: a1, receiver: b1, serverTeam: ctx.team1Name },
            ];
      }
      // ITTF Law 2.13.4 & 2.13.6 exact 4-player cycle
      // Game 1 (even): A1->B1, B1->A2, A2->B2, B2->A1
      // Game 2 (odd):  B1->A1, A1->B2, B2->A2, A2->B1 (first receiver of G1 serves first in G2!)
      return t1ServesFirst
        ? [
            { server: a1, receiver: b1, serverTeam: ctx.team1Name },
            { server: b1, receiver: a2, serverTeam: ctx.team2Name },
            { server: a2, receiver: b2, serverTeam: ctx.team1Name },
            { server: b2, receiver: a1, serverTeam: ctx.team2Name },
          ]
        : [
            { server: b1, receiver: a1, serverTeam: ctx.team2Name },
            { server: a1, receiver: b2, serverTeam: ctx.team1Name },
            { server: b2, receiver: a2, serverTeam: ctx.team2Name },
            { server: a2, receiver: b1, serverTeam: ctx.team1Name },
          ];
    };

    const games: Array<{
      gameNumber: number;
      team1Points: number;
      team2Points: number;
      isCompleted: boolean;
      wasDeuce: boolean;
      endsSwitchedAt5: boolean;
    }> = [
      { gameNumber: 1, team1Points: 0, team2Points: 0, isCompleted: false, wasDeuce: false, endsSwitchedAt5: false },
    ];

    let expediteActive = false;
    let gameServeOffset = 0; // increments each service turn or correction
    let serveProgress = 0; // counts points in current game for turn calculation
    let letsCount = 0;
    let serviceCorrections = 0;
    let endsSwapped = false;
    let changeEndsPrompt: string | null = null;
    let towelBreakPrompt = false;
    let matchWinner: string | null = null;
    let terminationReason: string | null = null;
    let droppedFirstTwo: string | null = null;

    const timeoutsLeft = { team1: maxTimeouts, team2: maxTimeouts };
    const cardCounts = { team1: 0, team2: 0 };
    const cards: Array<{ teamName: string; playerName: string; card: string; reason: string; gameNumber: number }> = [];
    const totalPointsWon = { team1: 0, team2: 0 };
    const matchPointsSaved = { team1: 0, team2: 0 };
    const deuceGamesWon = { team1: 0, team2: 0 };

    const playerStats: Record<string, Record<string, any>> = {};
    const ensureP = (name?: string | null) => {
      if (!name) return null;
      if (!playerStats[name]) {
        playerStats[name] = {
          pointsWon: 0,
          aces: 0,
          forehandWinners: 0,
          backhandWinners: 0,
          edgeBalls: 0,
          errors: 0,
          yellowCards: 0,
          penaltyPointsConceded: 0,
          redCards: 0,
        };
      }
      return playerStats[name];
    };

    const getGameTurnIndex = (g: (typeof games)[number]) => {
      const deuceReached = g.team1Points >= target - 1 && g.team2Points >= target - 1;
      if (expediteActive || deuceReached) {
        const preDeucePts = Math.min(serveProgress, (target - 1) * 2);
        const deucePts = Math.max(0, serveProgress - preDeucePts);
        return Math.floor(preDeucePts / baseServiceTurns) + Math.floor(deucePts / deuceTurns) + gameServeOffset;
      }
      return Math.floor(serveProgress / baseServiceTurns) + gameServeOffset;
    };

    const getServerInfo = () => {
      const cur = games[games.length - 1];
      const cycle = buildGameCycle(cur.gameNumber - 1);
      const turn = Math.abs(getGameTurnIndex(cur));
      return cycle[turn % cycle.length];
    };

    const getGamesWon = () => ({
      t1: games.filter((g) => g.isCompleted && g.team1Points > g.team2Points).length,
      t2: games.filter((g) => g.isCompleted && g.team2Points > g.team1Points).length,
    });

    const awardPoint = (winningSide: string, actorName?: string | null, evType?: string, payload: Record<string, any> = {}) => {
      const cur = games[games.length - 1];
      const gw = getGamesWon();

      // Match point saved detection
      const t1MP = gw.t1 + 1 >= gamesToWin && wouldPointWinGame(cur.team1Points, cur.team2Points, target, margin, cap);
      const t2MP = gw.t2 + 1 >= gamesToWin && wouldPointWinGame(cur.team2Points, cur.team1Points, target, margin, cap);

      const isT1 = winningSide === ctx.team1Name;
      if (isT1) {
        cur.team1Points += 1;
        totalPointsWon.team1 += 1;
        if (t2MP) matchPointsSaved.team1 += 1;
      } else {
        cur.team2Points += 1;
        totalPointsWon.team2 += 1;
        if (t1MP) matchPointsSaved.team2 += 1;
      }
      serveProgress += 1;

      if (cur.team1Points >= target - 1 && cur.team2Points >= target - 1) {
        cur.wasDeuce = true;
      }

      const ps = ensureP(actorName);
      const reason = String(payload.reason || '').toUpperCase();
      if (ps) {
        if (evType === 'FAULT' || reason.startsWith('OPPONENT_ERROR') || reason.startsWith('SERVICE_FAULT')) {
          ps.errors += 1;
        } else {
          ps.pointsWon += 1;
          if (evType === 'ACE' || reason === 'ACE') ps.aces += 1;
          if (reason === 'FOREHAND_WINNER') ps.forehandWinners += 1;
          if (reason === 'BACKHAND_WINNER') ps.backhandWinners += 1;
          if (reason === 'EDGE_BALL') ps.edgeBalls += 1;
        }
      }

      const totalPts = cur.team1Points + cur.team2Points;
      towelBreakPrompt = totalPts > 0 && totalPts % towelEvery === 0;

      // Deciding game change of ends at 5 (or 10 for 21-pt)
      const isDecider = bestOfGames > 1 && cur.gameNumber === bestOfGames;
      const maxPts = Math.max(cur.team1Points, cur.team2Points);
      const diff = Math.abs(cur.team1Points - cur.team2Points);
      if (isDecider && !cur.endsSwitchedAt5 && maxPts >= deciderSwitchAt && maxPts < target) {
        cur.endsSwitchedAt5 = true;
        endsSwapped = !endsSwapped;
        towelBreakPrompt = true;
        changeEndsPrompt = `Deciding Game ${cur.gameNumber} reached ${deciderSwitchAt}: Change ends & towel break!`;
      }

      if ((maxPts >= target && diff >= margin) || (cap !== null && maxPts >= cap)) {
        cur.isCompleted = true;
        if (cur.wasDeuce) {
          if (cur.team1Points > cur.team2Points) deuceGamesWon.team1 += 1;
          else deuceGamesWon.team2 += 1;
        }
        const post = getGamesWon();
        if (bestOfGames >= 5 && post.t1 === 0 && post.t2 === 2) droppedFirstTwo = ctx.team1Name;
        if (bestOfGames >= 5 && post.t2 === 0 && post.t1 === 2) droppedFirstTwo = ctx.team2Name;

        if (post.t1 >= gamesToWin) {
          matchWinner = ctx.team1Name;
          changeEndsPrompt = null;
        } else if (post.t2 >= gamesToWin) {
          matchWinner = ctx.team2Name;
          changeEndsPrompt = null;
        } else {
          changeEndsPrompt = `Game ${cur.gameNumber} complete: Change ends & 60s break before Game ${cur.gameNumber + 1}.`;
        }
      }
    };

    for (const ev of activeEvents) {
      if (matchWinner) break;
      const p = parseEventPayload(ev.payloadJson);
      const cur = games[games.length - 1];

      if (ev.eventType === 'LET') {
        letsCount += 1;
        continue;
      }
      if (ev.eventType === 'CHANGE_ENDS_CONFIRMED') {
        changeEndsPrompt = null;
        continue;
      }
      if (ev.eventType === 'TIMEOUT') {
        if (ev.teamName === ctx.team1Name) timeoutsLeft.team1 = Math.max(0, timeoutsLeft.team1 - 1);
        else timeoutsLeft.team2 = Math.max(0, timeoutsLeft.team2 - 1);
        continue;
      }
      if (ev.eventType === 'EXPEDITE_INTRODUCE') {
        expediteActive = true;
        continue;
      }
      if (ev.eventType === 'EXPEDITE_13_RETURNS') {
        const srv = getServerInfo();
        const receiverSide = srv.serverTeam === ctx.team1Name ? ctx.team2Name : ctx.team1Name;
        awardPoint(receiverSide, srv.receiver, 'EXPEDITE_13_RETURNS', p);
        continue;
      }
      if (ev.eventType === 'SERVICE_ERROR_CORRECTION') {
        serviceCorrections += 1;
        gameServeOffset += Number(p.offsetDelta ?? 1);
        continue;
      }
      if (ev.eventType === 'RETIREMENT' || ev.eventType === 'WALKOVER' || ev.eventType === 'DEFAULT' || ev.eventType === 'DISQUALIFICATION') {
        matchWinner = ev.teamName === ctx.team1Name ? ctx.team2Name : ctx.team1Name;
        terminationReason = ev.eventType;
        changeEndsPrompt = null;
        break;
      }
      if (ev.eventType === 'CARD') {
        const isT1 = ev.teamName === ctx.team1Name;
        const key = isT1 ? 'team1' : 'team2';
        const opp = isT1 ? ctx.team2Name : ctx.team1Name;
        cardCounts[key] += 1;
        const explicitCard = String(p.cardType || '').toUpperCase();
        const step =
          explicitCard ||
          (cardCounts[key] === 1
            ? 'YELLOW'
            : cardCounts[key] === 2
            ? 'YELLOW_RED_1'
            : cardCounts[key] === 3
            ? 'YELLOW_RED_2'
            : 'RED');
        cards.push({
          teamName: ev.teamName || ctx.team1Name,
          playerName: ev.actorName || ev.teamName || '',
          card: step,
          reason: String(p.reason || step),
          gameNumber: cur.gameNumber,
        });
        const ps = ensureP(ev.actorName);
        if (step === 'YELLOW') {
          if (ps) ps.yellowCards += 1;
        } else if (step === 'YELLOW_RED_1') {
          if (ps) ps.penaltyPointsConceded += 1;
          awardPoint(opp, opp, 'CARD_PENALTY', {});
        } else if (step === 'YELLOW_RED_2') {
          if (ps) ps.penaltyPointsConceded += 2;
          awardPoint(opp, opp, 'CARD_PENALTY', {});
          if (!cur.isCompleted && !matchWinner) awardPoint(opp, opp, 'CARD_PENALTY', {});
        } else if (step === 'RED') {
          if (ps) ps.redCards += 1;
          matchWinner = opp;
          terminationReason = 'DISQUALIFICATION';
          changeEndsPrompt = null;
        }
        continue;
      }
      if (ev.eventType === 'NEXT_GAME' || ev.eventType === 'NEXT_SET') {
        cur.isCompleted = true;
        endsSwapped = !endsSwapped;
        gameServeOffset = 0;
        serveProgress = 0;
        towelBreakPrompt = false;
        changeEndsPrompt = null;
        games.push({
          gameNumber: games.length + 1,
          team1Points: 0,
          team2Points: 0,
          isCompleted: false,
          wasDeuce: false,
          endsSwitchedAt5: false,
        });
        continue;
      }
      if (ev.eventType === 'POINT' || ev.eventType === 'ACE' || ev.eventType === 'FAULT') {
        const winSide =
          ev.eventType === 'FAULT'
            ? (ev.teamName === ctx.team1Name ? ctx.team2Name : ctx.team1Name)
            : (ev.teamName || ctx.team1Name);
        awardPoint(winSide, ev.actorName, ev.eventType, p);
      }
    }

    const { t1: t1GW, t2: t2GW } = getGamesWon();
    const cur = games[games.length - 1];
    const srvInfo = getServerInfo();
    const summaryStr = games.map((g) => `${g.team1Points}-${g.team2Points}`).join(', ');

    let gamePointTeam: string | null = null;
    let matchPointTeam: string | null = null;
    if (!matchWinner && !cur.isCompleted) {
      const t1GP = wouldPointWinGame(cur.team1Points, cur.team2Points, target, margin, cap);
      const t2GP = wouldPointWinGame(cur.team2Points, cur.team1Points, target, margin, cap);
      if (t1GP) gamePointTeam = ctx.team1Name;
      else if (t2GP) gamePointTeam = ctx.team2Name;
      if (t1GP && t1GW + 1 >= gamesToWin) matchPointTeam = ctx.team1Name;
      else if (t2GP && t2GW + 1 >= gamesToWin) matchPointTeam = ctx.team2Name;
    }

    const winnerName = matchWinner || (targetStatus === 'COMPLETED' ? (t1GW > t2GW ? ctx.team1Name : t2GW > t1GW ? ctx.team2Name : null) : null);
    const resultSummary = winnerName
      ? `${winnerName} won${terminationReason ? ` (${terminationReason})` : ` ${t1GW}-${t2GW} (${summaryStr})`}`
      : `Game ${cur.gameNumber}: ${summaryStr}`;

    // Milestones
    const milestones: Array<{ code: string; label: string; teamName: string; detail: string }> = [];
    if (winnerName && !terminationReason) {
      const winKey = winnerName === ctx.team1Name ? 'team1' : 'team2';
      const winG = winKey === 'team1' ? t1GW : t2GW;
      const loseG = winKey === 'team1' ? t2GW : t1GW;
      if (bestOfGames >= 3 && loseG === 0 && winG === gamesToWin) {
        milestones.push({ code: 'STRAIGHT_GAMES', label: 'Straight Games Win', teamName: winnerName, detail: `${winG}-0` });
      }
      if (droppedFirstTwo === winnerName || matchPointsSaved[winKey] > 0) {
        milestones.push({
          code: 'COMEBACK_WIN',
          label: 'Comeback Win',
          teamName: winnerName,
          detail: droppedFirstTwo === winnerName ? `0-2 down to ${winG}-${loseG}` : `Saved ${matchPointsSaved[winKey]} MP`,
        });
      }
      if (bestOfGames >= 3 && games.length === bestOfGames) {
        milestones.push({ code: 'DECIDER_SPECIALIST', label: 'Decider Specialist', teamName: winnerName, detail: `Won Game ${bestOfGames}` });
      }
      const s1 = Number(rules.team1Seed || 0);
      const s2 = Number(rules.team2Seed || 0);
      if (s1 > 0 && s2 > 0 && ((winKey === 'team1' && s1 > s2) || (winKey === 'team2' && s2 > s1))) {
        milestones.push({ code: 'GIANT_KILLER', label: 'Giant Killer', teamName: winnerName, detail: `Seed #${winKey === 'team1' ? s1 : s2} upset #${winKey === 'team1' ? s2 : s1}` });
      }
    }

    return {
      team1ScoreDisplay: `${cur.team1Points} (Games: ${t1GW})`,
      team2ScoreDisplay: `${cur.team2Points} (Games: ${t2GW})`,
      winnerName,
      resultSummary,
      playerStats,
      teamStats: {
        team1: { gamesWon: t1GW, points: cur.team1Points, totalPointsWon: totalPointsWon.team1, deuceGamesWon: deuceGamesWon.team1, matchPointsSaved: matchPointsSaved.team1 },
        team2: { gamesWon: t2GW, points: cur.team2Points, totalPointsWon: totalPointsWon.team2, deuceGamesWon: deuceGamesWon.team2, matchPointsSaved: matchPointsSaved.team2 },
      },
      state: {
        sport: 'Table Tennis',
        presetKey: rules.presetKey,
        category: rules.category,
        isDoubles,
        bestOfGames,
        pointsToWinGame: target,
        games,
        team1GamesWon: t1GW,
        team2GamesWon: t2GW,
        currentServer: srvInfo.server,
        currentReceiver: srvInfo.receiver,
        servingTeam: srvInfo.serverTeam,
        expediteActive,
        letsCount,
        serviceCorrections,
        endsSwapped,
        changeEndsPrompt,
        towelBreakPrompt,
        gamePointTeam,
        matchPointTeam,
        timeoutsLeft,
        cards,
        totalPointsWon,
        deuceGamesWon,
        matchPointsSaved,
        milestones,
        matchWinner,
        terminationReason,
        officials: rules.officials || {},
      },
    };
  }

  calculateScorecard(ctx: MatchEngineContext) {
    return this.applyScoringAction(ctx, ctx.events, ctx.status).state;
  }

  calculatePlayerStatistics(ctx: MatchEngineContext) {
    return this.applyScoringAction(ctx, ctx.events, ctx.status).playerStats || {};
  }

  calculateTeamStatistics(ctx: MatchEngineContext) {
    return this.applyScoringAction(ctx, ctx.events, ctx.status).teamStats!;
  }

  validateResult(_ctx: MatchEngineContext): RuleValidationResult {
    return ok();
  }

  generateMatchSummary(ctx: MatchEngineContext): string {
    return this.applyScoringAction(ctx, ctx.events, ctx.status).resultSummary || `${ctx.team1Name} vs ${ctx.team2Name}`;
  }
}

// ---------- Phase 5 Pure Helpers: Team Ties, Rankings & Rest Warnings ----------

export interface TableTennisRubber {
  order: number;
  category: Exclude<TableTennisCategory, 'TEAM_TIE'>;
  team1Entry: string;
  team2Entry: string;
  winnerSide?: 'TEAM1' | 'TEAM2' | null;
  status?: 'SCHEDULED' | 'LIVE' | 'COMPLETED' | 'WALKOVER' | 'RETIREMENT' | 'DISQUALIFICATION' | 'SKIPPED_DEAD_RUBBER';
}

export function computeTableTennisTeamTie(
  rubbers: TableTennisRubber[],
  options: { playDeadRubbers?: boolean } = {}
) {
  const ordered = [...rubbers].sort((a, b) => a.order - b.order);
  const rubbersToWin = Math.floor(ordered.length / 2) + 1;
  let team1Wins = 0;
  let team2Wins = 0;
  let tieDecided = false;

  const processed = ordered.map((r) => {
    if (tieDecided && !options.playDeadRubbers && (!r.winnerSide || r.status === 'SCHEDULED')) {
      return { ...r, status: 'SKIPPED_DEAD_RUBBER' as const };
    }
    if (r.winnerSide === 'TEAM1') team1Wins += 1;
    if (r.winnerSide === 'TEAM2') team2Wins += 1;
    if (team1Wins >= rubbersToWin || team2Wins >= rubbersToWin) tieDecided = true;
    return r;
  });

  return {
    rubbersToWin,
    team1Wins,
    team2Wins,
    tieWinner: team1Wins >= rubbersToWin ? 'TEAM1' : team2Wins >= rubbersToWin ? 'TEAM2' : null,
    tieDecided,
    rubbers: processed,
  };
}

export function computeTableTennisRankings(
  entries: Array<{ playerId: string; playerName: string; category: string; points: number; ageDays?: number }>,
  options: { decayPerYear?: number } = {}
) {
  const decay = Math.min(0.9, Math.max(0, Number(options.decayPerYear ?? 0)));
  const totals = new Map<string, { playerId: string; playerName: string; category: string; points: number }>();
  for (const e of entries) {
    const years = Math.max(0, (e.ageDays || 0) / 365);
    const pts = decay > 0 ? e.points * Math.pow(1 - decay, years) : e.points;
    const key = `${e.category}::${e.playerId}`;
    const row = totals.get(key) || { playerId: e.playerId, playerName: e.playerName, category: e.category, points: 0 };
    row.points = Number((row.points + pts).toFixed(2));
    totals.set(key, row);
  }
  return Array.from(totals.values())
    .sort((a, b) => b.points - a.points || a.playerName.localeCompare(b.playerName))
    .map((r, i) => ({ ...r, rank: i + 1, seed: i + 1 }));
}

export function detectTableTennisRestWarnings(
  schedule: Array<{ matchId: string; tableNo: string; startTimeIso: string; estimatedMinutes?: number; playerNames: string[] }>,
  minRestMinutes = 20
) {
  const byPlayer = new Map<string, Array<{ matchId: string; startMs: number; endMs: number }>>();
  for (const m of schedule) {
    const startMs = new Date(m.startTimeIso).getTime();
    if (!Number.isFinite(startMs)) continue;
    const endMs = startMs + (m.estimatedMinutes ?? 30) * 60_000;
    for (const p of m.playerNames) {
      const list = byPlayer.get(p) || [];
      list.push({ matchId: m.matchId, startMs, endMs });
      byPlayer.set(p, list);
    }
  }
  const warnings: Array<{ playerName: string; prevMatchId: string; nextMatchId: string; gapMinutes: number }> = [];
  for (const [playerName, list] of byPlayer.entries()) {
    list.sort((a, b) => a.startMs - b.startMs);
    for (let i = 1; i < list.length; i += 1) {
      const gapMinutes = Math.round((list[i].startMs - list[i - 1].endMs) / 60_000);
      if (gapMinutes < minRestMinutes) {
        warnings.push({ playerName, prevMatchId: list[i - 1].matchId, nextMatchId: list[i].matchId, gapMinutes });
      }
    }
  }
  return warnings;
}
