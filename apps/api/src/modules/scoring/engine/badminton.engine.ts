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

export class BadmintonRuleEngine implements SportRuleEngine {
  readonly sport = 'Badminton';
  readonly version = '2.0.0';

  getDefaultRules(
    format: string,
    profileType: RuleProfileType = 'OFFICIAL',
    overrides: Record<string, any> = {}
  ): Record<string, any> {
    const f = (format || 'Singles').toLowerCase();
    const isDoubles = f.includes('double') || f.includes('mixed');
    const playersPerSide = isDoubles ? 2 : 1;
    return {
      profileType,
      isDoubles,
      playersPerSide,
      bestOfSets: 3,
      pointsPerGame: 21,
      minWinMargin: 2,
      goldenPointCap: 30,
      requireCaptain: false,
      ...overrides,
    };
  }

  validateTeamRoster(roster: LineupPlayerInput[], rules: Record<string, any>): RuleValidationResult {
    return validateRosterCommon(roster, 'Side', {
      minStarting: Number(rules.playersPerSide) || 1,
    });
  }

  validateStartingLineup(lineup: LineupPlayerInput[], rules: Record<string, any>, teamName: string): RuleValidationResult {
    const count = Number(rules.playersPerSide) || 1;
    return validateRosterCommon(lineup, teamName, {
      requireCaptain: false,
      minStarting: count,
      maxStarting: count,
    });
  }

  validatePlayerEligibility(player: LineupPlayerInput): RuleValidationResult {
    if (player.eligibilityStatus && player.eligibilityStatus !== 'ELIGIBLE') {
      return fail('INELIGIBLE_PLAYER', `${player.playerName} is ${player.eligibilityStatus}.`);
    }
    return ok();
  }

  validateMatchSetup(ctx: MatchEngineContext): RuleValidationResult {
    if (ctx.team1Name.trim().toLowerCase() === ctx.team2Name.trim().toLowerCase()) {
      return fail('SAME_TEAMS', 'Competing sides must be different.');
    }
    if (ctx.team1Lineup.length > 0 || ctx.team2Lineup.length > 0) {
      const r1 = this.validateStartingLineup(ctx.team1Lineup, ctx.ruleSnapshot, ctx.team1Name);
      if (!r1.valid) return r1;
      const r2 = this.validateStartingLineup(ctx.team2Lineup, ctx.ruleSnapshot, ctx.team2Name);
      if (!r2.valid) return r2;
    }
    return ok();
  }

  validateMatchStart(ctx: MatchEngineContext): RuleValidationResult {
    return this.validateMatchSetup(ctx);
  }

  validateScoringAction(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    const st = this.applyScoringAction(ctx, ctx.events, ctx.status).state;
    const rules = Object.keys(ctx.ruleSnapshot || {}).length
      ? ctx.ruleSnapshot
      : this.getDefaultRules(ctx.format, ctx.ruleProfileType, ctx.rulesConfig);
    const setsToWin = Math.ceil((Number(rules.bestOfSets) || 3) / 2);

    if (event.eventType === 'NEXT_SET') return this.validatePeriodTransition(ctx, event);

    if (st.team1SetsWon >= setsToWin || st.team2SetsWon >= setsToWin) {
      return fail('MATCH_DECIDED', `Badminton match is already won (${st.team1SetsWon}-${st.team2SetsWon}).`);
    }

    const activeSet = st.sets[st.sets.length - 1];
    if (activeSet.isCompleted) {
      return fail('GAME_COMPLETED', `Game ${activeSet.setNumber} is already finished. Advance to next game.`);
    }

    const p = event.payload || {};
    if ((event.eventType === 'POINT' || event.eventType === 'ACE') && p.serverName && st.currentServer) {
      if (p.serverName !== st.currentServer) {
        return fail('INVALID_BADMINTON_SERVER', `Invalid server. The current BWF service order requires "${st.currentServer}" to serve (from ${st.serviceCourt}).`);
      }
    }
    if ((event.eventType === 'POINT' || event.eventType === 'ACE') && p.serviceCourt && p.serviceCourt !== st.serviceCourt) {
      return fail('INVALID_SERVICE_COURT', `Invalid service court. Score requires serving from the ${st.serviceCourt} court.`);
    }

    return ok();
  }

  validatePlayerReplacement(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    return fail('BADMINTON_NO_MID_MATCH_SUB', 'Standard BWF Badminton matches do not permit player substitutions.');
  }

  validatePeriodTransition(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    const st = this.applyScoringAction(ctx, ctx.events, ctx.status).state;
    const activeSet = st.sets[st.sets.length - 1];
    if (!activeSet.isCompleted) {
      return fail('GAME_IN_PROGRESS', `Game ${activeSet.setNumber} (${activeSet.team1Points}-${activeSet.team2Points}) is not yet won.`);
    }
    const rules = Object.keys(ctx.ruleSnapshot || {}).length
      ? ctx.ruleSnapshot
      : this.getDefaultRules(ctx.format, ctx.ruleProfileType, ctx.rulesConfig);
    const setsToWin = Math.ceil((Number(rules.bestOfSets) || 3) / 2);
    if (st.team1SetsWon >= setsToWin || st.team2SetsWon >= setsToWin) {
      return fail('MATCH_DECIDED', 'Cannot start another game after a side has already won the match.');
    }
    return ok();
  }

  validateMatchCompletion(ctx: MatchEngineContext): RuleValidationResult {
    return ok();
  }

  applyScoringAction(
    ctx: MatchEngineContext,
    events: MatchEngineContext['events'],
    targetStatus: string
  ): ComputedEngineOutput {
    const rules = Object.keys(ctx.ruleSnapshot || {}).length
      ? ctx.ruleSnapshot
      : this.getDefaultRules(ctx.format, ctx.ruleProfileType, ctx.rulesConfig);
    const bestOfSets = Number(rules.bestOfSets) || 3;
    const target = Number(rules.pointsPerGame) || 21;
    const margin = Number(rules.minWinMargin) || 2;
    const cap = Number(rules.goldenPointCap) || 30;
    const activeEvents = events.filter((e) => !e.isReverted).sort((a, b) => a.sequenceNo - b.sequenceNo);

    const t1Players = ctx.team1Lineup.filter((p) => p.lineupStatus !== 'SUBSTITUTE').map((p) => p.playerName);
    const t2Players = ctx.team2Lineup.filter((p) => p.lineupStatus !== 'SUBSTITUTE').map((p) => p.playerName);

    // Track court positions [evenRight, oddLeft] per side for doubles BWF rules
    const courts = {
      team1: [t1Players[0] || ctx.team1Name, t1Players[1] || t1Players[0] || ctx.team1Name],
      team2: [t2Players[0] || ctx.team2Name, t2Players[1] || t2Players[0] || ctx.team2Name],
    };

    const sets: Array<{ setNumber: number; team1Points: number; team2Points: number; isCompleted: boolean }> = [
      { setNumber: 1, team1Points: 0, team2Points: 0, isCompleted: false },
    ];
    let servingTeam = ctx.tossWinner === ctx.team2Name ? ctx.team2Name : ctx.team1Name;
    let serviceCourt: 'EVEN_RIGHT' | 'ODD_LEFT' = 'EVEN_RIGHT';
    let currentServer = servingTeam === ctx.team1Name ? courts.team1[0] : courts.team2[0];
    let currentReceiver = servingTeam === ctx.team1Name ? courts.team2[0] : courts.team1[0];
    const playerStats: Record<string, Record<string, any>> = {};
    const ensureP = (name?: string | null) => {
      if (!name || name === ctx.team1Name || name === ctx.team2Name) return null;
      if (!playerStats[name]) playerStats[name] = { pointsWon: 0, aces: 0, winners: 0 };
      return playerStats[name];
    };

    for (const ev of activeEvents) {
      const p = parseEventPayload(ev.payloadJson);
      const curSet = sets[sets.length - 1];

      if (ev.eventType === 'NEXT_SET') {
        curSet.isCompleted = true;
        const lastWinner = curSet.team1Points > curSet.team2Points ? ctx.team1Name : ctx.team2Name;
        servingTeam = lastWinner;
        serviceCourt = 'EVEN_RIGHT';
        currentServer = servingTeam === ctx.team1Name ? courts.team1[0] : courts.team2[0];
        currentReceiver = servingTeam === ctx.team1Name ? courts.team2[0] : courts.team1[0];
        sets.push({ setNumber: sets.length + 1, team1Points: 0, team2Points: 0, isCompleted: false });
        continue;
      }

      if (ev.eventType === 'POINT' || ev.eventType === 'ACE' || ev.eventType === 'WINNER' || ev.eventType === 'FAULT') {
        const winningSide = ev.eventType === 'FAULT'
          ? (ev.teamName === ctx.team1Name ? ctx.team2Name : ctx.team1Name)
          : ev.teamName;
        const isT1Win = winningSide === ctx.team1Name;
        if (isT1Win) curSet.team1Points += 1;
        else if (winningSide === ctx.team2Name) curSet.team2Points += 1;

        const winScore = isT1Win ? curSet.team1Points : curSet.team2Points;
        const winKey = isT1Win ? 'team1' : 'team2';
        const loseKey = isT1Win ? 'team2' : 'team1';

        if (winningSide === servingTeam) {
          // Serving team won rally: players on serving side swap court sides!
          const [r, l] = courts[winKey];
          courts[winKey] = [l, r];
        } else if (winningSide) {
          servingTeam = winningSide;
        }

        serviceCourt = winScore % 2 === 0 ? 'EVEN_RIGHT' : 'ODD_LEFT';
        const idx = winScore % 2 === 0 ? 0 : 1;
        currentServer = courts[winKey][idx];
        currentReceiver = courts[loseKey][idx];

        const ps = ensureP(ev.actorName);
        if (ps) {
          ps.pointsWon += 1;
          if (ev.eventType === 'ACE' || p.isAce) ps.aces += 1;
        }

        const maxPts = Math.max(curSet.team1Points, curSet.team2Points);
        const diff = Math.abs(curSet.team1Points - curSet.team2Points);
        if ((maxPts >= target && diff >= margin) || maxPts >= cap) {
          curSet.isCompleted = true;
        }
      }
    }

    let team1SetsWon = 0;
    let team2SetsWon = 0;
    for (const s of sets) {
      if (s.isCompleted || targetStatus === 'COMPLETED') {
        if (s.team1Points > s.team2Points) team1SetsWon += 1;
        else if (s.team2Points > s.team1Points) team2SetsWon += 1;
      }
    }

    const activeSet = sets[sets.length - 1];
    const summary = sets.map((s) => `${s.team1Points}-${s.team2Points}`).join(', ');
    let winnerName: string | null = null;
    let resultSummary = `Game ${activeSet.setNumber}: ${summary}`;
    const setsToWin = Math.ceil(bestOfSets / 2);
    if (targetStatus === 'COMPLETED' || team1SetsWon >= setsToWin || team2SetsWon >= setsToWin) {
      if (team1SetsWon > team2SetsWon) {
        winnerName = ctx.team1Name;
        resultSummary = `${ctx.team1Name} won ${team1SetsWon}-${team2SetsWon} (${summary})`;
      } else if (team2SetsWon > team1SetsWon) {
        winnerName = ctx.team2Name;
        resultSummary = `${ctx.team2Name} won ${team2SetsWon}-${team1SetsWon} (${summary})`;
      }
    }

    return {
      team1ScoreDisplay: `${activeSet.team1Points} (Games: ${team1SetsWon})`,
      team2ScoreDisplay: `${activeSet.team2Points} (Games: ${team2SetsWon})`,
      winnerName,
      resultSummary,
      playerStats,
      teamStats: {
        team1: { gamesWon: team1SetsWon, points: activeSet.team1Points },
        team2: { gamesWon: team2SetsWon, points: activeSet.team2Points },
      },
      state: {
        sport: 'Badminton',
        bestOfSets,
        servingTeam,
        currentServer,
        currentReceiver,
        serviceCourt,
        currentSetNumber: activeSet.setNumber,
        sets,
        team1SetsWon,
        team2SetsWon,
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

  validateResult(ctx: MatchEngineContext): RuleValidationResult {
    return this.validateMatchCompletion(ctx);
  }

  generateMatchSummary(ctx: MatchEngineContext): string {
    return this.applyScoringAction(ctx, ctx.events, ctx.status).resultSummary || `${ctx.team1Name} vs ${ctx.team2Name}`;
  }
}
