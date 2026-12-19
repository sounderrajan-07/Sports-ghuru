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

const PHASE_ORDER = ['1st Half', 'Half Time', '2nd Half', 'Extra Time 1', 'Extra Time 2', 'Penalty Shootout', 'Full Time'];

export class FootballRuleEngine implements SportRuleEngine {
  readonly sport = 'Football';
  readonly version = '2.0.0';

  getDefaultRules(
    format: string,
    profileType: RuleProfileType = 'OFFICIAL',
    overrides: Record<string, any> = {}
  ): Record<string, any> {
    const f = (format || '11v11').toLowerCase();
    const playersPerSide = f.includes('5v5') || f.includes('futsal') ? 5 : f.includes('7v7') ? 7 : f.includes('9v9') ? 9 : 11;
    const minPlayersRequired = playersPerSide === 11 ? 7 : Math.max(3, playersPerSide - 2);
    const halfMinutes = playersPerSide === 11 ? 45 : playersPerSide === 9 ? 35 : 25;
    return {
      profileType,
      playersPerSide,
      minPlayersRequired,
      halfMinutes,
      maxSubstitutions: playersPerSide === 11 ? 5 : 99,
      allowReturnSubs: playersPerSide < 11 || profileType === 'FRIENDLY',
      requireGoalkeeper: true,
      requireCaptain: true,
      requireViceCaptain: profileType === 'OFFICIAL',
      allowExtraTime: true,
      allowPenalties: true,
      ...overrides,
    };
  }

  validateTeamRoster(roster: LineupPlayerInput[], rules: Record<string, any>): RuleValidationResult {
    return validateRosterCommon(roster, 'Team', {
      requireCaptain: Boolean(rules.requireCaptain),
      minStarting: Number(rules.playersPerSide) || 11,
    });
  }

  validateStartingLineup(lineup: LineupPlayerInput[], rules: Record<string, any>, teamName: string): RuleValidationResult {
    const playersPerSide = Number(rules.playersPerSide) || 11;
    const base = validateRosterCommon(lineup, teamName, {
      requireCaptain: rules.requireCaptain !== false,
      requireViceCaptain: Boolean(rules.requireViceCaptain),
      minStarting: playersPerSide,
      maxStarting: playersPerSide,
    });
    if (!base.valid) return base;

    if (rules.requireGoalkeeper !== false) {
      const starters = lineup.filter((p) => p.lineupStatus !== 'SUBSTITUTE' && p.lineupStatus !== 'INELIGIBLE');
      const gks = starters.filter((p) => String(p.role || '').toLowerCase().includes('goalkeeper') || String(p.role || '').toUpperCase() === 'GK');
      if (gks.length !== 1) {
        return fail('GOALKEEPER_REQUIRED', `${teamName} must designate exactly one Goalkeeper in the starting lineup.`);
      }
    }
    return ok();
  }

  validatePlayerEligibility(player: LineupPlayerInput, state: any): RuleValidationResult {
    if (player.eligibilityStatus && player.eligibilityStatus !== 'ELIGIBLE') {
      return fail('INELIGIBLE_PLAYER', `${player.playerName} is ${player.eligibilityStatus}.`);
    }
    const sentOff: string[] = state?.sentOffPlayers || [];
    if (sentOff.includes(player.playerName)) {
      return fail('PLAYER_SENT_OFF', `"${player.playerName}" was sent off and cannot participate.`);
    }
    return ok();
  }

  validateMatchSetup(ctx: MatchEngineContext): RuleValidationResult {
    if (ctx.team1Name.trim().toLowerCase() === ctx.team2Name.trim().toLowerCase()) {
      return fail('SAME_TEAMS', 'Home and Away sides must be different teams.');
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

  private getLineup(ctx: MatchEngineContext, teamName?: string | null): LineupPlayerInput[] {
    if (teamName === ctx.team1Name) return ctx.team1Lineup;
    if (teamName === ctx.team2Name) return ctx.team2Lineup;
    return [];
  }

  validateScoringAction(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    const out = this.applyScoringAction(ctx, ctx.events, ctx.status);
    const st = out.state;
    const rules = Object.keys(ctx.ruleSnapshot || {}).length
      ? ctx.ruleSnapshot
      : this.getDefaultRules(ctx.format, ctx.ruleProfileType, ctx.rulesConfig);
    const p = event.payload || {};

    if (event.eventType === 'HALF_TIME' || event.eventType === 'SECOND_HALF' || event.eventType === 'EXTRA_TIME_1' || event.eventType === 'EXTRA_TIME_2' || event.eventType === 'PENALTY_SHOOTOUT' || event.eventType === 'FULL_TIME') {
      return this.validatePeriodTransition(ctx, event);
    }

    if (st.period === 'Full Time') {
      return fail('MATCH_ENDED', 'Full Time already reached; no further match events allowed.');
    }

    const lineup = this.getLineup(ctx, event.teamName);
    const sideKey = event.teamName === ctx.team1Name ? 'team1' : event.teamName === ctx.team2Name ? 'team2' : null;
    const enforceLineup = lineup.length > 0 && sideKey !== null;

    if (enforceLineup && sideKey) {
      const activeSet: string[] = st[sideKey].activePlayers;
      const minPlayers = Number(rules.minPlayersRequired) || 7;
      if (activeSet.length < minPlayers && event.eventType !== 'SUBSTITUTION') {
        return fail(
          'BELOW_MINIMUM_PLAYERS',
          `${event.teamName} has only ${activeSet.length} active player(s), below the IFAB minimum of ${minPlayers}.`
        );
      }

      if (event.eventType === 'SUBSTITUTION') {
        const playerOff = p.playerOff || event.actorName;
        const playerOn = p.playerOn || event.secondaryActorName;
        if (!playerOff || !playerOn) {
          return fail('SUB_PLAYERS_REQUIRED', 'Both player leaving and substitute entering must be specified.');
        }
        if (st[sideKey].subsUsed >= (Number(rules.maxSubstitutions) || 5)) {
          return fail('SUB_LIMIT_REACHED', `${event.teamName} has already used the maximum ${rules.maxSubstitutions} substitutions.`);
        }
        if (!activeSet.includes(playerOff)) {
          return fail('PLAYER_NOT_ACTIVE', `Cannot substitute "${playerOff}": player is not currently on the pitch.`);
        }
        if (st.sentOffPlayers.includes(playerOn)) {
          return fail('SENT_OFF_CANNOT_ENTER', `"${playerOn}" was sent off and cannot re-enter.`);
        }
        const benchList = st[sideKey].benchPlayers;
        const subOffList = st[sideKey].substitutedOff;
        if (!benchList.includes(playerOn) && !(rules.allowReturnSubs && subOffList.includes(playerOn))) {
          return fail('INVALID_SUBSTITUTE', `"${playerOn}" is not an eligible substitute on the bench for ${event.teamName}.`);
        }
        return ok();
      }

      if (event.actorName && event.actorName !== event.teamName) {
        if (st.sentOffPlayers.includes(event.actorName)) {
          return fail('PLAYER_SENT_OFF', `Action rejected: "${event.actorName}" has already been sent off with a Red Card.`);
        }
        if (!activeSet.includes(event.actorName)) {
          return fail('PLAYER_NOT_ON_PITCH', `Action rejected: "${event.actorName}" is not currently on the pitch for ${event.teamName}.`);
        }
      }
    }

    return ok();
  }

  validatePlayerReplacement(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    return this.validateScoringAction(ctx, event);
  }

  validatePeriodTransition(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    const st = this.applyScoringAction(ctx, ctx.events, ctx.status).state;
    const map: Record<string, string> = {
      HALF_TIME: 'Half Time',
      SECOND_HALF: '2nd Half',
      EXTRA_TIME_1: 'Extra Time 1',
      EXTRA_TIME_2: 'Extra Time 2',
      PENALTY_SHOOTOUT: 'Penalty Shootout',
      FULL_TIME: 'Full Time',
    };
    const nextPeriod = map[event.eventType];
    if (!nextPeriod) return fail('INVALID_PERIOD', `Unknown football period transition ${event.eventType}.`);
    const curIdx = PHASE_ORDER.indexOf(st.period);
    const nextIdx = PHASE_ORDER.indexOf(nextPeriod);
    if (nextIdx <= curIdx) {
      return fail('INVALID_PERIOD_ORDER', `Cannot move Football phase backwards from "${st.period}" to "${nextPeriod}".`);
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
    const activeEvents = events.filter((e) => !e.isReverted).sort((a, b) => a.sequenceNo - b.sequenceNo);
    let team1Goals = 0;
    let team2Goals = 0;
    let penaltyShootout = { team1: 0, team2: 0 };
    let period = '1st Half';
    const timeline: any[] = [];
    const cards: any[] = [];
    const yellowCounts: Record<string, number> = {};
    const sentOffPlayers: string[] = [];

    const makeTeamState = (lineup: LineupPlayerInput[]) => ({
      activePlayers: lineup.filter((p) => p.lineupStatus !== 'SUBSTITUTE' && p.lineupStatus !== 'INELIGIBLE').map((p) => p.playerName),
      benchPlayers: lineup.filter((p) => p.lineupStatus === 'SUBSTITUTE').map((p) => p.playerName),
      substitutedOff: [] as string[],
      subsUsed: 0,
      shots: 0,
      shotsOnTarget: 0,
      corners: 0,
      offsides: 0,
      fouls: 0,
      saves: 0,
    });

    const team1 = makeTeamState(ctx.team1Lineup);
    const team2 = makeTeamState(ctx.team2Lineup);
    const playerStats: Record<string, Record<string, any>> = {};
    const ensureP = (name?: string | null) => {
      if (!name || name === ctx.team1Name || name === ctx.team2Name) return null;
      if (!playerStats[name]) {
        playerStats[name] = { goals: 0, assists: 0, yellowCards: 0, redCards: 0, shotsOnTarget: 0, saves: 0 };
      }
      return playerStats[name];
    };

    for (const ev of activeEvents) {
      const p = parseEventPayload(ev.payloadJson);
      const minute = p.minute || `${ev.value}'`;
      const isT1 = ev.teamName === ctx.team1Name;
      const side = isT1 ? team1 : ev.teamName === ctx.team2Name ? team2 : null;

      if (ev.eventType === 'GOAL' || ev.eventType === 'PENALTY_GOAL') {
        if (isT1) team1Goals += 1;
        else if (ev.teamName === ctx.team2Name) team2Goals += 1;
        const ps = ensureP(ev.actorName);
        if (ps) ps.goals += 1;
        const asst = ensureP(ev.secondaryActorName || p.assistBy);
        if (asst) asst.assists += 1;
        timeline.push({ type: ev.eventType, team: ev.teamName, player: ev.actorName, assist: ev.secondaryActorName || p.assistBy, minute });
      } else if (ev.eventType === 'OWN_GOAL') {
        if (isT1) team2Goals += 1;
        else if (ev.teamName === ctx.team2Name) team1Goals += 1;
        timeline.push({ type: 'OWN_GOAL', team: ev.teamName, player: ev.actorName, minute });
      } else if (ev.eventType === 'PENALTY_KICK' && p.scored) {
        if (isT1) penaltyShootout.team1 += 1;
        else if (ev.teamName === ctx.team2Name) penaltyShootout.team2 += 1;
      } else if (ev.eventType === 'YELLOW_CARD') {
        const actor = ev.actorName || '';
        yellowCounts[actor] = (yellowCounts[actor] || 0) + 1;
        const ps = ensureP(actor);
        if (ps) ps.yellowCards += 1;
        const isSecondYellow = yellowCounts[actor] >= 2;
        cards.push({ team: ev.teamName || '', player: actor, cardType: isSecondYellow ? 'SECOND_YELLOW' : 'YELLOW_CARD', minute });
        if (isSecondYellow && actor && !sentOffPlayers.includes(actor)) {
          sentOffPlayers.push(actor);
          if (ps) ps.redCards += 1;
          if (side) side.activePlayers = side.activePlayers.filter((n) => n !== actor);
        }
      } else if (ev.eventType === 'RED_CARD' || ev.eventType === 'SECOND_YELLOW') {
        const actor = ev.actorName || '';
        cards.push({ team: ev.teamName || '', player: actor, cardType: ev.eventType, minute });
        const ps = ensureP(actor);
        if (ps) ps.redCards += 1;
        if (actor && !sentOffPlayers.includes(actor)) sentOffPlayers.push(actor);
        if (side) side.activePlayers = side.activePlayers.filter((n) => n !== actor);
      } else if (ev.eventType === 'SUBSTITUTION' && side) {
        const off = p.playerOff || ev.actorName;
        const on = p.playerOn || ev.secondaryActorName;
        if (off && on) {
          side.activePlayers = side.activePlayers.filter((n) => n !== off);
          side.benchPlayers = side.benchPlayers.filter((n) => n !== on);
          side.activePlayers.push(on);
          side.substitutedOff.push(off);
          side.subsUsed += 1;
          timeline.push({ type: 'SUBSTITUTION', team: ev.teamName, playerOff: off, playerOn: on, minute });
        }
      } else if (ev.eventType === 'SHOT_ON_TARGET' && side) {
        side.shotsOnTarget += 1;
        side.shots += 1;
        const ps = ensureP(ev.actorName);
        if (ps) ps.shotsOnTarget += 1;
      } else if (ev.eventType === 'SHOT' && side) {
        side.shots += 1;
      } else if (ev.eventType === 'SAVE' && side) {
        side.saves += 1;
        const ps = ensureP(ev.actorName);
        if (ps) ps.saves += 1;
      } else if (ev.eventType === 'CORNER' && side) {
        side.corners += 1;
      } else if (ev.eventType === 'OFFSIDE' && side) {
        side.offsides += 1;
      } else if (ev.eventType === 'FOUL' && side) {
        side.fouls += 1;
      } else if (ev.eventType === 'HALF_TIME') period = 'Half Time';
      else if (ev.eventType === 'SECOND_HALF') period = '2nd Half';
      else if (ev.eventType === 'EXTRA_TIME_1') period = 'Extra Time 1';
      else if (ev.eventType === 'EXTRA_TIME_2') period = 'Extra Time 2';
      else if (ev.eventType === 'PENALTY_SHOOTOUT') period = 'Penalty Shootout';
      else if (ev.eventType === 'FULL_TIME') period = 'Full Time';
    }

    let winnerName: string | null = null;
    let resultSummary = `${period} (${team1Goals} - ${team2Goals})`;
    if (targetStatus === 'COMPLETED' || period === 'Full Time') {
      if (team1Goals > team2Goals) {
        winnerName = ctx.team1Name;
        resultSummary = `${ctx.team1Name} won ${team1Goals}-${team2Goals}`;
      } else if (team2Goals > team1Goals) {
        winnerName = ctx.team2Name;
        resultSummary = `${ctx.team2Name} won ${team2Goals}-${team1Goals}`;
      } else if (penaltyShootout.team1 !== penaltyShootout.team2) {
        winnerName = penaltyShootout.team1 > penaltyShootout.team2 ? ctx.team1Name : ctx.team2Name;
        resultSummary = `${winnerName} won on penalties (${penaltyShootout.team1}-${penaltyShootout.team2})`;
      } else {
        resultSummary = `Match Drawn ${team1Goals}-${team2Goals}`;
      }
    }

    return {
      team1ScoreDisplay: String(team1Goals),
      team2ScoreDisplay: String(team2Goals),
      winnerName,
      resultSummary,
      playerStats,
      teamStats: { team1, team2 },
      state: {
        period,
        team1Goals,
        team2Goals,
        penaltyShootout,
        sentOffPlayers,
        team1,
        team2,
        timeline,
        cards,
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
