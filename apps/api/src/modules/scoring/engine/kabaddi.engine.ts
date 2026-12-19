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

export class KabaddiRuleEngine implements SportRuleEngine {
  readonly sport = 'Kabaddi';
  readonly version = '2.0.0';

  getDefaultRules(
    format: string,
    profileType: RuleProfileType = 'OFFICIAL',
    overrides: Record<string, any> = {}
  ): Record<string, any> {
    return {
      profileType,
      playersOnCourt: 7,
      halfMinutes: 20,
      raidSeconds: 30,
      maxSubstitutions: 5,
      bonusMinDefenders: 6,
      superTackleMaxDefenders: 3,
      allOutBonusPoints: 2,
      requireCaptain: true,
      requireViceCaptain: false,
      ...overrides,
    };
  }

  validateTeamRoster(roster: LineupPlayerInput[], rules: Record<string, any>): RuleValidationResult {
    return validateRosterCommon(roster, 'Team', {
      requireCaptain: Boolean(rules.requireCaptain),
      minStarting: Number(rules.playersOnCourt) || 7,
    });
  }

  validateStartingLineup(lineup: LineupPlayerInput[], rules: Record<string, any>, teamName: string): RuleValidationResult {
    const count = Number(rules.playersOnCourt) || 7;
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
    const p = event.payload || {};

    if (event.eventType === 'HALF_TIME' || event.eventType === 'SECOND_HALF' || event.eventType === 'FULL_TIME') {
      return this.validatePeriodTransition(ctx, event);
    }

    const isT1 = event.teamName === ctx.team1Name;
    const isT2 = event.teamName === ctx.team2Name;
    if (!isT1 && !isT2) return ok();

    const side = isT1 ? st.team1 : st.team2;
    const opp = isT1 ? st.team2 : st.team1;
    const lineup = isT1 ? ctx.team1Lineup : ctx.team2Lineup;
    const enforceLineup = lineup.length > 0;

    if (event.eventType === 'SUBSTITUTION' && enforceLineup) {
      const off = p.playerOff || event.actorName;
      const on = p.playerOn || event.secondaryActorName;
      if (!off || !on) return fail('SUB_PLAYERS_REQUIRED', 'Exiting and entering players are required.');
      if (side.subsUsed >= (Number(rules.maxSubstitutions) || 5)) {
        return fail('SUB_LIMIT_REACHED', `${event.teamName} has reached the maximum ${rules.maxSubstitutions || 5} substitutions.`);
      }
      if (!side.activePlayers.includes(off)) {
        return fail('INVALID_KABADDI_ENTRY', `Invalid player entry: "${off}" is not active on the mat and must be revived before substitution.`);
      }
      if (!side.benchPlayers.includes(on)) {
        return fail('NOT_A_SUBSTITUTE', `"${on}" is not an eligible substitute on the bench.`);
      }
      return ok();
    }

    if (enforceLineup && event.actorName && event.actorName !== event.teamName) {
      if (side.outQueue.includes(event.actorName)) {
        return fail(
          'PLAYER_OUT_ON_MAT',
          `Invalid player entry: "${event.actorName}" is currently out and must be revived or replaced before participating.`
        );
      }
    }

    if (event.eventType === 'SUPER_TACKLE') {
      const maxDef = Number(rules.superTackleMaxDefenders) || 3;
      if (side.onMat > maxDef || side.onMat < 1) {
        return fail(
          'SUPER_TACKLE_ILLEGAL',
          `Super Tackle is only legal when the defending team has 1-${maxDef} players on the mat (currently ${side.onMat}).`
        );
      }
    }

    if (event.eventType === 'BONUS_POINT') {
      const minDef = Number(rules.bonusMinDefenders) ?? 6;
      if (opp.onMat < minDef) {
        return fail(
          'BONUS_POINT_ILLEGAL',
          `Bonus point requires at least ${minDef} opposing defenders on the mat (currently ${opp.onMat}).`
        );
      }
    }

    if (event.eventType === 'ALL_OUT' && opp.onMat > 0) {
      return fail(
        'ALL_OUT_ILLEGAL',
        `All-Out can only be awarded when all opposing players are out (currently ${opp.onMat} on mat).`
      );
    }

    return ok();
  }

  validatePlayerReplacement(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    return this.validateScoringAction(ctx, event);
  }

  validatePeriodTransition(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    const st = this.applyScoringAction(ctx, ctx.events, ctx.status).state;
    const order = ['1st Half', 'Half Time', '2nd Half', 'Full Time'];
    const map: Record<string, string> = { HALF_TIME: 'Half Time', SECOND_HALF: '2nd Half', FULL_TIME: 'Full Time' };
    const nextH = map[event.eventType];
    if (!nextH || order.indexOf(nextH) <= order.indexOf(st.half)) {
      return fail('INVALID_PERIOD_ORDER', `Cannot transition Kabaddi period from "${st.half}" via ${event.eventType}.`);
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
    const maxOnMat = Number(rules.playersOnCourt) || 7;
    const activeEvents = events.filter((e) => !e.isReverted).sort((a, b) => a.sequenceNo - b.sequenceNo);

    const makeTeam = (lineup: LineupPlayerInput[]) => {
      const starters = lineup.filter((p) => p.lineupStatus !== 'SUBSTITUTE' && p.lineupStatus !== 'INELIGIBLE').map((p) => p.playerName);
      const bench = lineup.filter((p) => p.lineupStatus === 'SUBSTITUTE').map((p) => p.playerName);
      return {
        total: 0,
        raid: 0,
        tackle: 0,
        bonus: 0,
        allOut: 0,
        onMat: maxOnMat,
        activePlayers: [...starters],
        outQueue: [] as string[],
        benchPlayers: [...bench],
        subsUsed: 0,
      };
    };

    const stats = {
      team1: makeTeam(ctx.team1Lineup),
      team2: makeTeam(ctx.team2Lineup),
    };
    let half = '1st Half';
    const playerStats: Record<string, Record<string, any>> = {};
    const ensureP = (name?: string | null) => {
      if (!name || name === ctx.team1Name || name === ctx.team2Name) return null;
      if (!playerStats[name]) {
        playerStats[name] = { raidPoints: 0, tacklePoints: 0, bonusPoints: 0, superRaids: 0, superTackles: 0 };
      }
      return playerStats[name];
    };

    const eliminatePlayers = (targetSide: typeof stats.team1, count: number, specificName?: string | null) => {
      targetSide.onMat = Math.max(0, targetSide.onMat - count);
      for (let i = 0; i < count; i++) {
        if (targetSide.activePlayers.length === 0) break;
        const nameToOut =
          i === 0 && specificName && targetSide.activePlayers.includes(specificName)
            ? specificName
            : targetSide.activePlayers[targetSide.activePlayers.length - 1];
        targetSide.activePlayers = targetSide.activePlayers.filter((n) => n !== nameToOut);
        targetSide.outQueue.push(nameToOut);
      }
    };

    const revivePlayers = (targetSide: typeof stats.team1, count: number) => {
      targetSide.onMat = Math.min(maxOnMat, targetSide.onMat + count);
      for (let i = 0; i < count; i++) {
        const back = targetSide.outQueue.shift();
        if (back) targetSide.activePlayers.push(back);
      }
    };

    for (const ev of activeEvents) {
      const p = parseEventPayload(ev.payloadJson);
      if (ev.eventType === 'HALF_TIME') { half = 'Half Time'; continue; }
      if (ev.eventType === 'SECOND_HALF') { half = '2nd Half'; continue; }
      if (ev.eventType === 'FULL_TIME') { half = 'Full Time'; continue; }

      const isT1 = ev.teamName === ctx.team1Name;
      const isT2 = ev.teamName === ctx.team2Name;
      if (!isT1 && !isT2) continue;

      const side = isT1 ? stats.team1 : stats.team2;
      const opp = isT1 ? stats.team2 : stats.team1;

      if (ev.eventType === 'SUBSTITUTION') {
        const off = p.playerOff || ev.actorName;
        const on = p.playerOn || ev.secondaryActorName;
        if (off && on && side.activePlayers.includes(off)) {
          side.activePlayers = side.activePlayers.filter((n) => n !== off);
          side.benchPlayers = side.benchPlayers.filter((n) => n !== on);
          side.activePlayers.push(on);
          side.benchPlayers.push(off);
          side.subsUsed += 1;
        }
        continue;
      }

      const pts = ev.value > 0 ? ev.value : 1;
      const ps = ensureP(ev.actorName);

      if (ev.eventType === 'RAID_POINT' || ev.eventType === 'SUPER_RAID') {
        side.total += pts;
        side.raid += pts;
        if (ps) {
          ps.raidPoints += pts;
          if (ev.eventType === 'SUPER_RAID' || pts >= 3) ps.superRaids += 1;
        }
        eliminatePlayers(opp, pts, p.tackledDefender);
        revivePlayers(side, pts);
      } else if (ev.eventType === 'TACKLE_POINT' || ev.eventType === 'SUPER_TACKLE') {
        side.total += pts;
        side.tackle += pts;
        if (ps) {
          ps.tacklePoints += pts;
          if (ev.eventType === 'SUPER_TACKLE') ps.superTackles += 1;
        }
        eliminatePlayers(opp, 1, p.raiderOutName);
        revivePlayers(side, 1);
      } else if (ev.eventType === 'BONUS_POINT') {
        side.total += pts;
        side.bonus += pts;
        if (ps) ps.bonusPoints += pts;
      } else if (ev.eventType === 'ALL_OUT') {
        const allOutPts = Number(rules.allOutBonusPoints) || 2;
        side.total += allOutPts;
        side.allOut += 1;
        revivePlayers(opp, maxOnMat);
        opp.onMat = maxOnMat;
      } else if (ev.eventType === 'TECHNICAL_POINT') {
        side.total += pts;
      }
    }

    let winnerName: string | null = null;
    let resultSummary = `${half} • On Mat: ${stats.team1.onMat}-${stats.team2.onMat} | Raid: ${stats.team1.raid}-${stats.team2.raid}`;
    if (targetStatus === 'COMPLETED' || half === 'Full Time') {
      if (stats.team1.total > stats.team2.total) {
        winnerName = ctx.team1Name;
        resultSummary = `${ctx.team1Name} won ${stats.team1.total}-${stats.team2.total}`;
      } else if (stats.team2.total > stats.team1.total) {
        winnerName = ctx.team2Name;
        resultSummary = `${ctx.team2Name} won ${stats.team2.total}-${stats.team1.total}`;
      } else {
        resultSummary = `Match Tied ${stats.team1.total}-${stats.team2.total}`;
      }
    }

    return {
      team1ScoreDisplay: String(stats.team1.total),
      team2ScoreDisplay: String(stats.team2.total),
      winnerName,
      resultSummary,
      playerStats,
      teamStats: { team1: stats.team1, team2: stats.team2 },
      state: { half, team1: stats.team1, team2: stats.team2 },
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
