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

export class VolleyballRuleEngine implements SportRuleEngine {
  readonly sport = 'Volleyball';
  readonly version = '2.0.0';

  getDefaultRules(
    format: string,
    profileType: RuleProfileType = 'OFFICIAL',
    overrides: Record<string, any> = {}
  ): Record<string, any> {
    const f = (format || '6v6').toLowerCase();
    const playersOnCourt = f.includes('2v2') || f.includes('beach') ? 2 : f.includes('4v4') ? 4 : 6;
    const bestOfSets = f.includes('best of 3') ? 3 : 5;
    return {
      profileType,
      playersOnCourt,
      bestOfSets,
      pointsPerSet: playersOnCourt === 2 ? 21 : 25,
      decidingSetPoints: 15,
      minWinMargin: 2,
      maxSubsPerSet: playersOnCourt === 6 ? 6 : 2,
      requireCaptain: true,
      requireViceCaptain: false,
      ...overrides,
    };
  }

  validateTeamRoster(roster: LineupPlayerInput[], rules: Record<string, any>): RuleValidationResult {
    return validateRosterCommon(roster, 'Team', {
      requireCaptain: Boolean(rules.requireCaptain),
      minStarting: Number(rules.playersOnCourt) || 6,
    });
  }

  validateStartingLineup(lineup: LineupPlayerInput[], rules: Record<string, any>, teamName: string): RuleValidationResult {
    const count = Number(rules.playersOnCourt) || 6;
    return validateRosterCommon(lineup, teamName, {
      requireCaptain: rules.requireCaptain !== false,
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
      return fail('SAME_TEAMS', 'Teams must be different.');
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
    const out = this.applyScoringAction(ctx, ctx.events, ctx.status);
    const st = out.state;
    const rules = Object.keys(ctx.ruleSnapshot || {}).length
      ? ctx.ruleSnapshot
      : this.getDefaultRules(ctx.format, ctx.ruleProfileType, ctx.rulesConfig);
    const setsToWin = Math.ceil((Number(rules.bestOfSets) || 5) / 2);

    if (event.eventType === 'NEXT_SET') {
      return this.validatePeriodTransition(ctx, event);
    }

    if (st.team1SetsWon >= setsToWin || st.team2SetsWon >= setsToWin) {
      return fail('MATCH_DECIDED', `Match already won (${st.team1SetsWon}-${st.team2SetsWon}). Complete the match instead.`);
    }

    const activeSet = st.sets[st.sets.length - 1];
    if (activeSet.isCompleted) {
      return fail('SET_COMPLETED', `Set ${activeSet.setNumber} is already completed. Start the next set.`);
    }

    const p = event.payload || {};
    const sideKey = event.teamName === ctx.team1Name ? 'team1' : event.teamName === ctx.team2Name ? 'team2' : null;
    const lineup = sideKey === 'team1' ? ctx.team1Lineup : sideKey === 'team2' ? ctx.team2Lineup : [];
    const enforceLineup = lineup.length > 0 && sideKey !== null;

    if (enforceLineup && sideKey) {
      const rotation: string[] = st[sideKey].rotation;
      const subsUsed: number = st[sideKey].subsUsedInSet;

      if (event.eventType === 'SUBSTITUTION') {
        const off = p.playerOff || event.actorName;
        const on = p.playerOn || event.secondaryActorName;
        if (!off || !on) return fail('SUB_PLAYERS_REQUIRED', 'Exiting and entering players are required.');
        if (subsUsed >= (Number(rules.maxSubsPerSet) || 6)) {
          return fail('SET_SUB_LIMIT_REACHED', `${event.teamName} has reached the limit of ${rules.maxSubsPerSet || 6} substitutions in Set ${activeSet.setNumber}.`);
        }
        if (!rotation.includes(off)) {
          return fail('INVALID_ROTATION', `Invalid substitution: "${off}" is not in the active court rotation.`);
        }
        const subPlayer = lineup.find((lp) => lp.playerName === on && lp.lineupStatus === 'SUBSTITUTE');
        if (!subPlayer || subPlayer.isLibero) {
          return fail('INVALID_SUBSTITUTE', `"${on}" is not a regular substitute (use LIBERO_REPLACE for Liberos).`);
        }
        return ok();
      }

      if (event.eventType === 'LIBERO_REPLACE') {
        const off = p.playerOff || event.actorName;
        const on = p.playerOn || event.secondaryActorName;
        const posIdx = rotation.indexOf(off);
        // Back row positions in [Z1, Z2, Z3, Z4, Z5, Z6] are indices 0 (Z1), 4 (Z5), 5 (Z6)
        if (posIdx === 1 || posIdx === 2 || posIdx === 3) {
          return fail('LIBERO_FRONT_ROW_ILLEGAL', `Invalid Libero replacement: "${off}" is in a front-row zone (Z${posIdx + 1}). Liberos may only replace back-row players.`);
        }
        const lib = lineup.find((lp) => lp.playerName === on && (lp.isLibero || String(lp.role || '').toLowerCase().includes('libero')));
        if (!lib) return fail('NOT_A_LIBERO', `"${on}" is not designated as Libero.`);
        return ok();
      }

      if ((event.eventType === 'POINT' || event.eventType === 'ACE') && p.serverName) {
        const expectedServer = st.servingTeam === ctx.team1Name ? st.team1.currentServer : st.team2.currentServer;
        if (expectedServer && p.serverName !== expectedServer) {
          return fail('INVALID_SERVER_ROTATION', `Invalid rotation. Expected server is "${expectedServer}", not "${p.serverName}".`);
        }
      }
    }

    return ok();
  }

  validatePlayerReplacement(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    return this.validateScoringAction(ctx, event);
  }

  validatePeriodTransition(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    const out = this.applyScoringAction(ctx, ctx.events, ctx.status);
    const st = out.state;
    const rules = Object.keys(ctx.ruleSnapshot || {}).length
      ? ctx.ruleSnapshot
      : this.getDefaultRules(ctx.format, ctx.ruleProfileType, ctx.rulesConfig);
    const setsToWin = Math.ceil((Number(rules.bestOfSets) || 5) / 2);
    if (st.team1SetsWon >= setsToWin || st.team2SetsWon >= setsToWin) {
      return fail('MATCH_DECIDED', 'Cannot start another set after a team has already won the match.');
    }
    const activeSet = st.sets[st.sets.length - 1];
    if (!activeSet.isCompleted) {
      return fail('SET_IN_PROGRESS', `Set ${activeSet.setNumber} (${activeSet.team1Points}-${activeSet.team2Points}) is not yet complete.`);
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
    const bestOfSets = Number(rules.bestOfSets) || 5;
    const stdTarget = Number(rules.pointsPerSet) || 25;
    const decTarget = Number(rules.decidingSetPoints) || 15;
    const minMargin = Number(rules.minWinMargin) || 2;
    const activeEvents = events.filter((e) => !e.isReverted).sort((a, b) => a.sequenceNo - b.sequenceNo);

    const makeRot = (lineup: LineupPlayerInput[]) => {
      const starters = lineup.filter((p) => p.lineupStatus !== 'SUBSTITUTE' && p.lineupStatus !== 'INELIGIBLE').map((p) => p.playerName);
      return {
        rotation: [...starters],
        currentServer: starters[0] || null,
        subsUsedInSet: 0,
      };
    };

    const team1 = makeRot(ctx.team1Lineup);
    const team2 = makeRot(ctx.team2Lineup);
    const sets: Array<{ setNumber: number; team1Points: number; team2Points: number; isCompleted: boolean }> = [
      { setNumber: 1, team1Points: 0, team2Points: 0, isCompleted: false },
    ];
    let servingTeam = ctx.team1Name;
    const playerStats: Record<string, Record<string, any>> = {};
    const ensureP = (name?: string | null) => {
      if (!name || name === ctx.team1Name || name === ctx.team2Name) return null;
      if (!playerStats[name]) playerStats[name] = { points: 0, aces: 0, blocks: 0, kills: 0, digs: 0 };
      return playerStats[name];
    };

    for (const ev of activeEvents) {
      const p = parseEventPayload(ev.payloadJson);
      const curSet = sets[sets.length - 1];
      const targetForSet = curSet.setNumber === bestOfSets ? decTarget : stdTarget;
      const isT1 = ev.teamName === ctx.team1Name;
      const side = isT1 ? team1 : ev.teamName === ctx.team2Name ? team2 : null;

      if (ev.eventType === 'SUBSTITUTION' && side) {
        const off = p.playerOff || ev.actorName;
        const on = p.playerOn || ev.secondaryActorName;
        const idx = side.rotation.indexOf(off);
        if (idx >= 0 && on) {
          side.rotation[idx] = on;
          side.currentServer = side.rotation[0] || null;
          side.subsUsedInSet += 1;
        }
        continue;
      }

      if (ev.eventType === 'LIBERO_REPLACE' && side) {
        const off = p.playerOff || ev.actorName;
        const on = p.playerOn || ev.secondaryActorName;
        const idx = side.rotation.indexOf(off);
        if (idx >= 0 && on) side.rotation[idx] = on;
        continue;
      }

      if (ev.eventType === 'NEXT_SET') {
        curSet.isCompleted = true;
        sets.push({ setNumber: sets.length + 1, team1Points: 0, team2Points: 0, isCompleted: false });
        team1.subsUsedInSet = 0;
        team2.subsUsedInSet = 0;
        continue;
      }

      if (ev.eventType === 'POINT' || ev.eventType === 'ACE' || ev.eventType === 'BLOCK') {
        const pts = ev.value > 0 ? ev.value : 1;
        if (isT1) curSet.team1Points += pts;
        else if (ev.teamName === ctx.team2Name) curSet.team2Points += pts;

        // Rotate clockwise only when receiving team wins serve (sideout)
        if (ev.teamName && ev.teamName !== servingTeam) {
          servingTeam = ev.teamName;
          if (side && side.rotation.length > 1) {
            const [first, ...rest] = side.rotation;
            side.rotation = [...rest, first];
            side.currentServer = side.rotation[0];
          }
        }

        const ps = ensureP(ev.actorName);
        if (ps) {
          ps.points += pts;
          if (ev.eventType === 'ACE' || p.isAce) ps.aces += 1;
          if (ev.eventType === 'BLOCK') ps.blocks += 1;
        }

        const maxScore = Math.max(curSet.team1Points, curSet.team2Points);
        const diff = Math.abs(curSet.team1Points - curSet.team2Points);
        if (maxScore >= targetForSet && diff >= minMargin) {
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
    const setSummary = sets.map((s) => `${s.team1Points}-${s.team2Points}`).join(', ');
    let winnerName: string | null = null;
    let resultSummary = `Set ${activeSet.setNumber}: ${setSummary}`;
    const setsToWin = Math.ceil(bestOfSets / 2);
    if (targetStatus === 'COMPLETED' || team1SetsWon >= setsToWin || team2SetsWon >= setsToWin) {
      if (team1SetsWon > team2SetsWon) {
        winnerName = ctx.team1Name;
        resultSummary = `${ctx.team1Name} won ${team1SetsWon}-${team2SetsWon} (${setSummary})`;
      } else if (team2SetsWon > team1SetsWon) {
        winnerName = ctx.team2Name;
        resultSummary = `${ctx.team2Name} won ${team2SetsWon}-${team1SetsWon} (${setSummary})`;
      }
    }

    return {
      team1ScoreDisplay: `${activeSet.team1Points} (Sets: ${team1SetsWon})`,
      team2ScoreDisplay: `${activeSet.team2Points} (Sets: ${team2SetsWon})`,
      winnerName,
      resultSummary,
      playerStats,
      teamStats: {
        team1: { setsWon: team1SetsWon, activeSetPoints: activeSet.team1Points },
        team2: { setsWon: team2SetsWon, activeSetPoints: activeSet.team2Points },
      },
      state: {
        sport: 'Volleyball',
        bestOfSets,
        servingTeam,
        currentSetNumber: activeSet.setNumber,
        sets,
        team1SetsWon,
        team2SetsWon,
        team1,
        team2,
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
