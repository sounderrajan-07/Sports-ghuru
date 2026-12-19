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

export class BasketballRuleEngine implements SportRuleEngine {
  readonly sport = 'Basketball';
  readonly version = '2.0.0';

  getDefaultRules(
    format: string,
    profileType: RuleProfileType = 'OFFICIAL',
    overrides: Record<string, any> = {}
  ): Record<string, any> {
    const f = (format || '5v5').toLowerCase();
    const is3x3 = f.includes('3x3');
    const isNBA = f.includes('nba');
    return {
      profileType,
      playersOnCourt: is3x3 ? 3 : 5,
      periodMinutes: isNBA ? 12 : 10,
      shotClockSeconds: is3x3 ? 12 : 24,
      personalFoulLimit: isNBA ? 6 : 5,
      teamFoulBonusLimit: 5,
      requireCaptain: true,
      requireViceCaptain: false,
      ...overrides,
    };
  }

  validateTeamRoster(roster: LineupPlayerInput[], rules: Record<string, any>): RuleValidationResult {
    return validateRosterCommon(roster, 'Team', {
      requireCaptain: Boolean(rules.requireCaptain),
      minStarting: Number(rules.playersOnCourt) || 5,
    });
  }

  validateStartingLineup(lineup: LineupPlayerInput[], rules: Record<string, any>, teamName: string): RuleValidationResult {
    const count = Number(rules.playersOnCourt) || 5;
    return validateRosterCommon(lineup, teamName, {
      requireCaptain: rules.requireCaptain !== false,
      requireViceCaptain: Boolean(rules.requireViceCaptain),
      minStarting: count,
      maxStarting: count,
    });
  }

  validatePlayerEligibility(player: LineupPlayerInput, state: any): RuleValidationResult {
    if (player.eligibilityStatus && player.eligibilityStatus !== 'ELIGIBLE') {
      return fail('INELIGIBLE_PLAYER', `${player.playerName} is ${player.eligibilityStatus}.`);
    }
    if ((state?.disqualifiedPlayers || []).includes(player.playerName)) {
      return fail('PLAYER_FOULED_OUT', `${player.playerName} is fouled out / disqualified and cannot play.`);
    }
    return ok();
  }

  validateMatchSetup(ctx: MatchEngineContext): RuleValidationResult {
    if (ctx.team1Name.trim().toLowerCase() === ctx.team2Name.trim().toLowerCase()) {
      return fail('SAME_TEAMS', 'Home and Away teams must be different.');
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

    if (event.eventType === 'NEXT_QUARTER' || event.eventType === 'HALF_TIME' || event.eventType === 'OVERTIME') {
      return this.validatePeriodTransition(ctx, event);
    }

    const sideKey = event.teamName === ctx.team1Name ? 'team1' : event.teamName === ctx.team2Name ? 'team2' : null;
    const lineup = sideKey === 'team1' ? ctx.team1Lineup : sideKey === 'team2' ? ctx.team2Lineup : [];
    const enforceLineup = lineup.length > 0 && sideKey !== null;

    if (enforceLineup && sideKey) {
      const onCourt: string[] = st[sideKey].onCourt;
      const bench: string[] = st[sideKey].bench;

      if (event.eventType === 'SUBSTITUTION') {
        const playerOff = p.playerOff || event.actorName;
        const playerOn = p.playerOn || event.secondaryActorName;
        if (!playerOff || !playerOn) return fail('SUB_PLAYERS_REQUIRED', 'Both exiting court player and entering bench player are required.');
        if (!onCourt.includes(playerOff)) return fail('NOT_ON_COURT', `"${playerOff}" is not currently on the court.`);
        if (st.disqualifiedPlayers.includes(playerOn)) {
          return fail('PLAYER_DISQUALIFIED', `Substitution unavailable: "${playerOn}" is fouled out / disqualified and ineligible to re-enter.`);
        }
        if (!bench.includes(playerOn)) {
          return fail('NOT_ON_BENCH', `Substitution unavailable: "${playerOn}" is not an eligible bench player.`);
        }
        return ok();
      }

      if (onCourt.length < (Number(rules.playersOnCourt) || 5)) {
        return fail(
          'INVALID_COURT_COUNT',
          `Complete required substitution first: ${event.teamName} currently has ${onCourt.length} players on court (needs ${rules.playersOnCourt || 5}).`
        );
      }

      if (event.actorName && event.actorName !== event.teamName) {
        if (st.disqualifiedPlayers.includes(event.actorName)) {
          return fail('PLAYER_FOULED_OUT', `"${event.actorName}" has fouled out / been disqualified and cannot continue playing.`);
        }
        if (!onCourt.includes(event.actorName)) {
          return fail('PLAYER_NOT_ON_COURT', `"${event.actorName}" is currently on the bench and must be substituted onto the court first.`);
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
    if (event.eventType === 'OVERTIME' && st.team1Total !== st.team2Total) {
      return fail('OVERTIME_ONLY_ON_TIE', 'Overtime is only permitted when scores are tied at the end of Q4 / OT.');
    }
    if (event.eventType === 'NEXT_QUARTER' && st.currentQuarter === 'Q4' && st.team1Total !== st.team2Total) {
      return fail('REGULATION_DECIDED', 'Cannot advance beyond Q4 when scores are not tied.');
    }
    return ok();
  }

  validateMatchCompletion(ctx: MatchEngineContext): RuleValidationResult {
    const st = this.applyScoringAction(ctx, ctx.events, ctx.status).state;
    if (st.team1Total === st.team2Total) {
      return fail('BASKETBALL_TIE_REQUIRES_OT', 'Basketball games cannot finish tied; advance to Overtime.');
    }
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
    const foulLimit = Number(rules.personalFoulLimit) || 5;
    const activeEvents = events.filter((e) => !e.isReverted).sort((a, b) => a.sequenceNo - b.sequenceNo);

    const quarters: Record<string, { team1: number; team2: number; team1Fouls: number; team2Fouls: number }> = {
      Q1: { team1: 0, team2: 0, team1Fouls: 0, team2Fouls: 0 },
      Q2: { team1: 0, team2: 0, team1Fouls: 0, team2Fouls: 0 },
      Q3: { team1: 0, team2: 0, team1Fouls: 0, team2Fouls: 0 },
      Q4: { team1: 0, team2: 0, team1Fouls: 0, team2Fouls: 0 },
    };
    let currentQuarter = 'Q1';
    let team1Total = 0;
    let team2Total = 0;
    let team1Fouls = 0;
    let team2Fouls = 0;
    const disqualifiedPlayers: string[] = [];

    const makeTeam = (lineup: LineupPlayerInput[]) => ({
      onCourt: lineup.filter((p) => p.lineupStatus !== 'SUBSTITUTE' && p.lineupStatus !== 'INELIGIBLE').map((p) => p.playerName),
      bench: lineup.filter((p) => p.lineupStatus === 'SUBSTITUTE').map((p) => p.playerName),
    });
    const team1 = makeTeam(ctx.team1Lineup);
    const team2 = makeTeam(ctx.team2Lineup);

    const playerStats: Record<string, Record<string, any>> = {};
    const ensureP = (name?: string | null) => {
      if (!name || name === ctx.team1Name || name === ctx.team2Name) return null;
      if (!playerStats[name]) {
        playerStats[name] = { pts: 0, ftm: 0, fg2m: 0, fg3m: 0, reb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0 };
      }
      return playerStats[name];
    };

    for (const ev of activeEvents) {
      const p = parseEventPayload(ev.payloadJson);
      const isT1 = ev.teamName === ctx.team1Name;
      const side = isT1 ? team1 : ev.teamName === ctx.team2Name ? team2 : null;

      if (ev.eventType === 'NEXT_QUARTER' || ev.eventType === 'OVERTIME') {
        const order = ['Q1', 'Q2', 'Q3', 'Q4', 'OT'];
        const idx = order.indexOf(currentQuarter);
        if (idx >= 0 && idx < order.length - 1) {
          currentQuarter = order[idx + 1];
          if (!quarters[currentQuarter]) quarters[currentQuarter] = { team1: 0, team2: 0, team1Fouls: 0, team2Fouls: 0 };
        }
        continue;
      }

      if (ev.eventType === 'SUBSTITUTION' && side) {
        const off = p.playerOff || ev.actorName;
        const on = p.playerOn || ev.secondaryActorName;
        if (off && on) {
          side.onCourt = side.onCourt.filter((n) => n !== off);
          side.bench = side.bench.filter((n) => n !== on);
          side.onCourt.push(on);
          if (!disqualifiedPlayers.includes(off)) side.bench.push(off);
        }
        continue;
      }

      if (['FOUL', 'PERSONAL_FOUL', 'TECHNICAL_FOUL', 'UNSPORTSMANLIKE_FOUL', 'DISQUALIFYING_FOUL'].includes(ev.eventType)) {
        if (isT1) {
          team1Fouls += 1;
          quarters[currentQuarter].team1Fouls += 1;
        } else if (ev.teamName === ctx.team2Name) {
          team2Fouls += 1;
          quarters[currentQuarter].team2Fouls += 1;
        }
        const ps = ensureP(ev.actorName);
        if (ps) {
          ps.pf += 1;
          if (ps.pf >= foulLimit || ev.eventType === 'DISQUALIFYING_FOUL') {
            if (ev.actorName && !disqualifiedPlayers.includes(ev.actorName)) {
              disqualifiedPlayers.push(ev.actorName);
              if (side) side.onCourt = side.onCourt.filter((n) => n !== ev.actorName);
            }
          }
        }
        continue;
      }

      const ps = ensureP(ev.actorName);
      if (ev.eventType === 'REBOUND' && ps) ps.reb += 1;
      else if (ev.eventType === 'ASSIST' && ps) ps.ast += 1;
      else if (ev.eventType === 'STEAL' && ps) ps.stl += 1;
      else if (ev.eventType === 'BLOCK' && ps) ps.blk += 1;
      else if (ev.eventType === 'TURNOVER' && ps) ps.tov += 1;

      const pts =
        ev.eventType === 'THREE_POINTER' ? 3 : ev.eventType === 'TWO_POINTER' ? 2 : ev.eventType === 'FREE_THROW' ? 1 : Number(ev.value || 0);
      if (pts > 0) {
        if (isT1) {
          team1Total += pts;
          quarters[currentQuarter].team1 += pts;
        } else if (ev.teamName === ctx.team2Name) {
          team2Total += pts;
          quarters[currentQuarter].team2 += pts;
        }
        if (ps) {
          ps.pts += pts;
          if (pts === 1) ps.ftm += 1;
          else if (pts === 2) ps.fg2m += 1;
          else if (pts === 3) ps.fg3m += 1;
        }
      }
    }

    let winnerName: string | null = null;
    let resultSummary = `${currentQuarter} • Team Fouls: ${quarters[currentQuarter].team1Fouls}-${quarters[currentQuarter].team2Fouls}`;
    if (targetStatus === 'COMPLETED') {
      if (team1Total > team2Total) {
        winnerName = ctx.team1Name;
        resultSummary = `${ctx.team1Name} won ${team1Total}-${team2Total}`;
      } else if (team2Total > team1Total) {
        winnerName = ctx.team2Name;
        resultSummary = `${ctx.team2Name} won ${team2Total}-${team1Total}`;
      }
    }

    return {
      team1ScoreDisplay: String(team1Total),
      team2ScoreDisplay: String(team2Total),
      winnerName,
      resultSummary,
      playerStats,
      teamStats: {
        team1: { total: team1Total, fouls: team1Fouls, qFouls: quarters[currentQuarter].team1Fouls },
        team2: { total: team2Total, fouls: team2Fouls, qFouls: quarters[currentQuarter].team2Fouls },
      },
      state: {
        currentQuarter,
        quarters,
        team1Total,
        team2Total,
        team1Fouls,
        team2Fouls,
        disqualifiedPlayers,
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
