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

export type BasketballPresetKey =
  | 'FIBA_5V5'
  | 'NBA_STYLE'
  | 'YOUTH_SCHOOL'
  | 'FIBA_3X3'
  | 'CHENNAI_STREET';

export const BASKETBALL_PRESETS: Record<BasketballPresetKey, Record<string, any>> = {
  FIBA_5V5: {
    presetKey: 'FIBA_5V5',
    label: 'FIBA 5v5',
    playersOnCourt: 5,
    maxSquadSize: 12,
    quartersCount: 4,
    periodMinutes: 10,
    overtimeMinutes: 5,
    halfTimeMinutes: 15,
    quarterBreakMinutes: 2,
    shotClockSeconds: 24,
    shotClockResetSeconds: 14,
    personalFoulLimit: 5,
    teamFoulBonusLimit: 5,
    timeoutsH1: 2,
    timeoutsH2: 3,
    timeoutsLast2MinQ4: 2,
    timeoutsPerOT: 1,
    timeoutSeconds: 60,
    is3x3: false,
    targetScore: 0,
    otTargetPoints: 0,
    irsEnabled: true,
    requireCaptain: true,
    requireViceCaptain: false,
    leaguePointsMode: 'FIBA_2_1_0',
  },
  NBA_STYLE: {
    presetKey: 'NBA_STYLE',
    label: 'NBA-Style 5v5',
    playersOnCourt: 5,
    maxSquadSize: 15,
    quartersCount: 4,
    periodMinutes: 12,
    overtimeMinutes: 5,
    halfTimeMinutes: 15,
    quarterBreakMinutes: 2,
    shotClockSeconds: 24,
    shotClockResetSeconds: 14,
    personalFoulLimit: 6,
    teamFoulBonusLimit: 5,
    timeoutsH1: 4,
    timeoutsH2: 3,
    timeoutsLast2MinQ4: 2,
    timeoutsPerOT: 2,
    timeoutSeconds: 60,
    is3x3: false,
    targetScore: 0,
    otTargetPoints: 0,
    irsEnabled: true,
    requireCaptain: true,
    requireViceCaptain: false,
    leaguePointsMode: 'FIBA_2_1_0',
  },
  YOUTH_SCHOOL: {
    presetKey: 'YOUTH_SCHOOL',
    label: 'Youth / School 5v5',
    playersOnCourt: 5,
    maxSquadSize: 12,
    quartersCount: 4,
    periodMinutes: 8,
    overtimeMinutes: 4,
    halfTimeMinutes: 10,
    quarterBreakMinutes: 2,
    shotClockSeconds: 24,
    shotClockResetSeconds: 14,
    personalFoulLimit: 5,
    teamFoulBonusLimit: 5,
    timeoutsH1: 2,
    timeoutsH2: 3,
    timeoutsLast2MinQ4: 2,
    timeoutsPerOT: 1,
    timeoutSeconds: 60,
    is3x3: false,
    targetScore: 0,
    otTargetPoints: 0,
    irsEnabled: false,
    requireCaptain: true,
    requireViceCaptain: false,
    leaguePointsMode: 'FIBA_2_1_0',
  },
  FIBA_3X3: {
    presetKey: 'FIBA_3X3',
    label: 'FIBA 3x3',
    playersOnCourt: 3,
    maxSquadSize: 4,
    quartersCount: 1,
    periodMinutes: 10,
    overtimeMinutes: 0,
    halfTimeMinutes: 0,
    quarterBreakMinutes: 0,
    shotClockSeconds: 12,
    shotClockResetSeconds: 12,
    personalFoulLimit: 99, // No personal foul-out in FIBA 3x3!
    teamFoulBonusLimit: 7, // 7-9 = 2 FT, 10+ = 2 FT + possession
    teamFoulPenaltyPosLimit: 10,
    timeoutsH1: 1,
    timeoutsH2: 0,
    timeoutsLast2MinQ4: 1,
    timeoutsPerOT: 0,
    timeoutSeconds: 30,
    is3x3: true,
    targetScore: 21,
    otTargetPoints: 2,
    irsEnabled: false,
    requireCaptain: true,
    requireViceCaptain: false,
    leaguePointsMode: 'FIBA_2_1_0',
  },
  CHENNAI_STREET: {
    presetKey: 'CHENNAI_STREET',
    label: 'Chennai Street 3x3 / Custom',
    playersOnCourt: 3,
    maxSquadSize: 5,
    quartersCount: 1,
    periodMinutes: 12,
    overtimeMinutes: 0,
    halfTimeMinutes: 0,
    quarterBreakMinutes: 0,
    shotClockSeconds: 12,
    shotClockResetSeconds: 12,
    personalFoulLimit: 99,
    teamFoulBonusLimit: 7,
    teamFoulPenaltyPosLimit: 10,
    timeoutsH1: 1,
    timeoutsH2: 0,
    timeoutsLast2MinQ4: 1,
    timeoutsPerOT: 0,
    timeoutSeconds: 30,
    is3x3: true,
    targetScore: 21,
    otTargetPoints: 2,
    irsEnabled: false,
    requireCaptain: true,
    requireViceCaptain: false,
    leaguePointsMode: 'FIBA_2_1_0',
  },
};

export function resolveBasketballPreset(format?: string): Record<string, any> {
  const f = String(format || '').toUpperCase();
  if (f.includes('3X3')) return { ...BASKETBALL_PRESETS.FIBA_3X3 };
  if (f.includes('STREET')) return { ...BASKETBALL_PRESETS.CHENNAI_STREET };
  if (f.includes('NBA')) return { ...BASKETBALL_PRESETS.NBA_STYLE };
  if (f.includes('YOUTH') || f.includes('SCHOOL')) return { ...BASKETBALL_PRESETS.YOUTH_SCHOOL };
  return { ...BASKETBALL_PRESETS.FIBA_5V5 };
}

export function computeBasketballLeaguePoints(outcome: 'WIN' | 'LOSS' | 'FORFEIT'): number {
  if (outcome === 'WIN') return 2;
  if (outcome === 'LOSS') return 1;
  return 0; // Forfeit = 0 (FIBA rules)
}

export function sortBasketballStandings<
  T extends { teamName: string; points: number; headToHeadPts?: number; pointDiff?: number; pointsFor?: number }
>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if ((b.headToHeadPts ?? 0) !== (a.headToHeadPts ?? 0)) return (b.headToHeadPts ?? 0) - (a.headToHeadPts ?? 0);
    if ((b.pointDiff ?? 0) !== (a.pointDiff ?? 0)) return (b.pointDiff ?? 0) - (a.pointDiff ?? 0);
    if ((b.pointsFor ?? 0) !== (a.pointsFor ?? 0)) return (b.pointsFor ?? 0) - (a.pointsFor ?? 0);
    return a.teamName.localeCompare(b.teamName);
  });
}

function isOtQuarter(q: string): boolean {
  return q === 'OT' || q.startsWith('OT');
}

function nextQuarterLabel(current: string, is3x3: boolean): string {
  if (is3x3) {
    if (current === 'REG') return 'OT1';
    const m = current.match(/^OT(\d+)$/);
    return m ? `OT${Number(m[1]) + 1}` : 'OT1';
  }
  if (current === 'Q1') return 'Q2';
  if (current === 'Q2') return 'Q3';
  if (current === 'Q3') return 'Q4';
  if (current === 'Q4') return 'OT1';
  const m = current.match(/^OT(\d+)$/);
  return m ? `OT${Number(m[1]) + 1}` : 'OT1';
}

export class BasketballRuleEngine implements SportRuleEngine {
  readonly sport = 'Basketball';
  readonly version = '3.0.0';

  getDefaultRules(
    format: string,
    profileType: RuleProfileType = 'OFFICIAL',
    overrides: Record<string, any> = {}
  ): Record<string, any> {
    const preset = resolveBasketballPreset(format);
    return {
      ...preset,
      profileType,
      ...overrides,
    };
  }

  private getRules(ctx: MatchEngineContext): Record<string, any> {
    return Object.keys(ctx.ruleSnapshot || {}).length
      ? { ...resolveBasketballPreset(ctx.format), ...ctx.ruleSnapshot }
      : this.getDefaultRules(ctx.format, ctx.ruleProfileType, ctx.rulesConfig);
  }

  validateTeamRoster(roster: LineupPlayerInput[], rules: Record<string, any>): RuleValidationResult {
    return validateRosterCommon(roster, 'Team', {
      requireCaptain: Boolean(rules.requireCaptain),
      minStarting: Number(rules.playersOnCourt ?? 5),
    });
  }

  validateStartingLineup(lineup: LineupPlayerInput[], rules: Record<string, any>, teamName: string): RuleValidationResult {
    const count = Number(rules.playersOnCourt ?? 5);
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
      const r1 = this.validateStartingLineup(ctx.team1Lineup, this.getRules(ctx), ctx.team1Name);
      if (!r1.valid) return r1;
      const r2 = this.validateStartingLineup(ctx.team2Lineup, this.getRules(ctx), ctx.team2Name);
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
    const rules = this.getRules(ctx);
    const p = event.payload || {};

    if (event.eventType === 'NEXT_QUARTER' || event.eventType === 'HALF_TIME' || event.eventType === 'OVERTIME') {
      return this.validatePeriodTransition(ctx, event);
    }

    if (st.gameTargetReached && !['IRS_REVIEW', 'FULL_TIME'].includes(event.eventType)) {
      return fail('GAME_ENDED_TARGET', `Target score reached (${st.team1Total}-${st.team2Total}). Game is decided.`);
    }

    if (event.eventType === 'IRS_REVIEW' && rules.irsEnabled === false) {
      return fail('IRS_DISABLED', 'Instant Replay / Coach Challenge is disabled for this preset.');
    }

    const sideKey = event.teamName === ctx.team1Name ? 'team1' : event.teamName === ctx.team2Name ? 'team2' : null;
    if (event.eventType === 'TIMEOUT' && sideKey) {
      const ts = st[sideKey];
      const q = st.currentQuarter;
      if (rules.is3x3) {
        if (ts.timeoutsUsedTotal >= Number(rules.timeoutsH1 ?? 1)) {
          return fail('TIMEOUT_LIMIT_REACHED', `${event.teamName} has already used its 3x3 time-out.`);
        }
      } else if (q === 'Q1' || q === 'Q2') {
        if (ts.timeoutsH1Used >= Number(rules.timeoutsH1 ?? 2)) {
          return fail('TIMEOUT_LIMIT_REACHED', `${event.teamName} has used all ${rules.timeoutsH1 ?? 2} first-half time-outs.`);
        }
      } else if (q === 'Q3' || q === 'Q4') {
        if (ts.timeoutsH2Used >= Number(rules.timeoutsH2 ?? 3)) {
          return fail('TIMEOUT_LIMIT_REACHED', `${event.teamName} has used all ${rules.timeoutsH2 ?? 3} second-half time-outs.`);
        }
        if (p.lastTwoMin && q === 'Q4' && ts.timeoutsLast2MinUsed >= Number(rules.timeoutsLast2MinQ4 ?? 2)) {
          return fail('TIMEOUT_LAST_2MIN_LIMIT', `${event.teamName} can use at most ${rules.timeoutsLast2MinQ4 ?? 2} time-outs in the last 2:00 of Q4.`);
        }
      } else if (isOtQuarter(q)) {
        if (ts.timeoutsOtUsed >= Number(rules.timeoutsPerOT ?? 1)) {
          return fail('TIMEOUT_LIMIT_REACHED', `${event.teamName} has used its ${rules.timeoutsPerOT ?? 1} overtime time-out.`);
        }
      }
      return ok();
    }

    const lineup = sideKey === 'team1' ? ctx.team1Lineup : sideKey === 'team2' ? ctx.team2Lineup : [];
    const enforceLineup = lineup.length > 0 && sideKey !== null;
    const isCoachTech = Boolean(p.isCoach && event.eventType === 'TECHNICAL_FOUL');

    if (enforceLineup && sideKey && !isCoachTech) {
      const onCourt: string[] = st[sideKey].onCourt;
      const bench: string[] = st[sideKey].bench;

      if (event.eventType === 'SUBSTITUTION') {
        if (p.deadBall === false) {
          return fail('SUB_DEAD_BALL_ONLY', 'Substitutions are only allowed during a dead ball / stopped clock.');
        }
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

      if (
        !['TIMEOUT', 'POSSESSION_ARROW', 'SHOT_CLOCK_VIOLATION', 'IRS_REVIEW', 'FULL_TIME'].includes(event.eventType) &&
        onCourt.length < Number(rules.playersOnCourt ?? 5)
      ) {
        return fail(
          'INVALID_COURT_COUNT',
          `Complete required substitution first: ${event.teamName} currently has ${onCourt.length} players on court (needs ${rules.playersOnCourt ?? 5}).`
        );
      }

      if (
        !['TIMEOUT', 'POSSESSION_ARROW', 'SHOT_CLOCK_VIOLATION', 'IRS_REVIEW', 'FULL_TIME'].includes(event.eventType) &&
        event.actorName &&
        event.actorName !== event.teamName
      ) {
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
    const rules = this.getRules(ctx);
    if (event.eventType === 'OVERTIME' && st.team1Total !== st.team2Total) {
      return fail('OVERTIME_ONLY_ON_TIE', 'Overtime is only permitted when scores are tied at the end of regulation / OT.');
    }
    if (
      event.eventType === 'NEXT_QUARTER' &&
      !rules.is3x3 &&
      (st.currentQuarter === 'Q4' || isOtQuarter(st.currentQuarter)) &&
      st.team1Total !== st.team2Total
    ) {
      return fail('REGULATION_DECIDED', 'Cannot advance beyond Q4/OT when scores are not tied.');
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
    const rules = this.getRules(ctx);
    const is3x3 = Boolean(rules.is3x3);
    const foulLimit = Number(rules.personalFoulLimit ?? 5);
    const bonusLimit = Number(rules.teamFoulBonusLimit ?? 5);
    const penaltyPosLimit = Number(rules.teamFoulPenaltyPosLimit ?? 10);
    const targetScore = Number(rules.targetScore ?? 0);
    const otTargetPoints = Number(rules.otTargetPoints ?? 0);

    const activeEvents = events.filter((e) => !e.isReverted).sort((a, b) => a.sequenceNo - b.sequenceNo);

    const quarters: Record<string, { team1: number; team2: number; team1Fouls: number; team2Fouls: number }> = is3x3
      ? { REG: { team1: 0, team2: 0, team1Fouls: 0, team2Fouls: 0 } }
      : {
          Q1: { team1: 0, team2: 0, team1Fouls: 0, team2Fouls: 0 },
          Q2: { team1: 0, team2: 0, team1Fouls: 0, team2Fouls: 0 },
          Q3: { team1: 0, team2: 0, team1Fouls: 0, team2Fouls: 0 },
          Q4: { team1: 0, team2: 0, team1Fouls: 0, team2Fouls: 0 },
        };
    let currentQuarter = is3x3 ? 'REG' : 'Q1';
    let team1Total = 0;
    let team2Total = 0;
    let team1Fouls = 0;
    let team2Fouls = 0;
    let otStartT1 = 0;
    let otStartT2 = 0;
    let gameTargetReached = false;
    let possessionArrow: string = ctx.team1Name;
    const disqualifiedPlayers: string[] = [];
    const playerFouls: Record<string, number> = {};
    const shotChart: Array<{ playerName: string; teamName: string; x: number; y: number; made: boolean; pts: number }> = [];
    const irsReviews: Array<{ checkType: string; outcome: string; reason: string }> = [];
    const foulConsequences: Array<{ eventType: string; teamName: string; actor: string; freeThrows: number; retainsPossession: boolean }> = [];

    const makeTeam = (lineup: LineupPlayerInput[]) => ({
      onCourt: lineup.filter((p) => p.lineupStatus !== 'SUBSTITUTE' && p.lineupStatus !== 'INELIGIBLE').map((p) => p.playerName),
      bench: lineup.filter((p) => p.lineupStatus === 'SUBSTITUTE').map((p) => p.playerName),
      timeoutsH1Used: 0,
      timeoutsH2Used: 0,
      timeoutsLast2MinUsed: 0,
      timeoutsOtUsed: 0,
      timeoutsUsedTotal: 0,
    });
    const team1 = makeTeam(ctx.team1Lineup);
    const team2 = makeTeam(ctx.team2Lineup);

    const playerStats: Record<string, Record<string, any>> = {};
    const playerTeamMap: Record<string, string> = {};
    for (const lp of ctx.team1Lineup) if (lp.playerName) playerTeamMap[lp.playerName] = ctx.team1Name;
    for (const lp of ctx.team2Lineup) if (lp.playerName) playerTeamMap[lp.playerName] = ctx.team2Name;

    const ensureP = (name?: string | null, teamHint?: string | null) => {
      if (!name || name === ctx.team1Name || name === ctx.team2Name) return null;
      if (teamHint && !playerTeamMap[name]) playerTeamMap[name] = teamHint;
      if (!playerStats[name]) {
        playerStats[name] = {
          teamName: playerTeamMap[name] || teamHint || null,
          pts: 0,
          ftm: 0,
          fta: 0,
          fg2m: 0,
          fg2a: 0,
          fg3m: 0,
          fg3a: 0,
          fgm: 0,
          fga: 0,
          fgPct: 0,
          fg3Pct: 0,
          ftPct: 0,
          efgPct: 0,
          tsPct: 0,
          reb: 0,
          offReb: 0,
          defReb: 0,
          ast: 0,
          stl: 0,
          blk: 0,
          tov: 0,
          pf: 0,
          pir: 0,
          doubleDouble: false,
          tripleDouble: false,
          thirtyPtGame: false,
          buzzerBeaters: 0,
        };
      }
      return playerStats[name];
    };

    for (const ev of activeEvents) {
      const p = parseEventPayload(ev.payloadJson);
      const isT1 = ev.teamName === ctx.team1Name;
      const isT2 = ev.teamName === ctx.team2Name;
      const side = isT1 ? team1 : isT2 ? team2 : null;

      if (ev.eventType === 'NEXT_QUARTER' || ev.eventType === 'OVERTIME') {
        const prevQ = currentQuarter;
        currentQuarter = ev.eventType === 'OVERTIME' && !isOtQuarter(currentQuarter)
          ? 'OT1'
          : nextQuarterLabel(currentQuarter, is3x3);
        if (!quarters[currentQuarter]) {
          // FIBA rule: Q4 team fouls carry over into OT1 (and OT -> OT)!
          const carryFouls = currentQuarter.startsWith('OT') && (prevQ === 'Q4' || isOtQuarter(prevQ) || prevQ === 'REG');
          quarters[currentQuarter] = {
            team1: 0,
            team2: 0,
            team1Fouls: carryFouls ? quarters[prevQ].team1Fouls : 0,
            team2Fouls: carryFouls ? quarters[prevQ].team2Fouls : 0,
          };
          if (currentQuarter.startsWith('OT')) {
            otStartT1 = team1Total;
            otStartT2 = team2Total;
            team1.timeoutsOtUsed = 0;
            team2.timeoutsOtUsed = 0;
          }
        }
        continue;
      }

      if (ev.eventType === 'POSSESSION_ARROW') {
        possessionArrow = p.arrowTeam || (possessionArrow === ctx.team1Name ? ctx.team2Name : ctx.team1Name);
        continue;
      }

      if (ev.eventType === 'IRS_REVIEW') {
        irsReviews.push({
          checkType: String(p.checkType || 'BUZZER_SHOT').toUpperCase(),
          outcome: String(p.outcome || 'CONFIRMED').toUpperCase(),
          reason: String(p.reason || ev.commentary || ''),
        });
        continue;
      }

      if (ev.eventType === 'TIMEOUT' && side) {
        side.timeoutsUsedTotal += 1;
        if (is3x3) side.timeoutsH1Used += 1;
        else if (currentQuarter === 'Q1' || currentQuarter === 'Q2') side.timeoutsH1Used += 1;
        else if (currentQuarter === 'Q3' || currentQuarter === 'Q4') {
          side.timeoutsH2Used += 1;
          if (p.lastTwoMin && currentQuarter === 'Q4') side.timeoutsLast2MinUsed += 1;
        } else if (isOtQuarter(currentQuarter)) {
          side.timeoutsOtUsed += 1;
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

      if (
        ['FOUL', 'PERSONAL_FOUL', 'TECHNICAL_FOUL', 'UNSPORTSMANLIKE_FOUL', 'DISQUALIFYING_FOUL'].includes(
          ev.eventType
        )
      ) {
        const isCoachTech = Boolean(p.isCoach && ev.eventType === 'TECHNICAL_FOUL');
        if (isT1) {
          team1Fouls += 1;
          quarters[currentQuarter].team1Fouls += 1;
        } else if (isT2) {
          team2Fouls += 1;
          quarters[currentQuarter].team2Fouls += 1;
        }
        const curTeamQFouls = isT1 ? quarters[currentQuarter].team1Fouls : quarters[currentQuarter].team2Fouls;
        let fts = 0;
        let retainsPos = false;
        if (ev.eventType === 'TECHNICAL_FOUL') fts = 1;
        else if (ev.eventType === 'UNSPORTSMANLIKE_FOUL' || ev.eventType === 'DISQUALIFYING_FOUL') {
          fts = 2;
          retainsPos = true;
        } else if (is3x3 && curTeamQFouls >= penaltyPosLimit) {
          fts = 2;
          retainsPos = true;
        } else if (curTeamQFouls >= bonusLimit) {
          fts = 2;
        } else if (p.shootingFoul) {
          fts = p.isThreePtAttempt ? 3 : 2;
        }
        foulConsequences.push({
          eventType: ev.eventType,
          teamName: ev.teamName || '',
          actor: ev.actorName || '',
          freeThrows: fts,
          retainsPossession: retainsPos,
        });

        if (!isCoachTech) {
          const ps = ensureP(ev.actorName, ev.teamName);
          if (ps) {
            ps.pf += 1;
            if (ev.actorName) playerFouls[ev.actorName] = ps.pf;
            if ((!is3x3 && ps.pf >= foulLimit) || ev.eventType === 'DISQUALIFYING_FOUL') {
              if (ev.actorName && !disqualifiedPlayers.includes(ev.actorName)) {
                disqualifiedPlayers.push(ev.actorName);
                if (side) side.onCourt = side.onCourt.filter((n) => n !== ev.actorName);
              }
            }
          }
        }
        continue;
      }

      const ps = ensureP(ev.actorName, ev.teamName);
      if (ev.eventType === 'REBOUND' && ps) {
        ps.reb += 1;
        if (p.type === 'OFF') ps.offReb += 1;
        else ps.defReb += 1;
      } else if (ev.eventType === 'ASSIST' && ps) ps.ast += 1;
      else if (ev.eventType === 'STEAL' && ps) ps.stl += 1;
      else if (ev.eventType === 'BLOCK' && ps) ps.blk += 1;
      else if (ev.eventType === 'TURNOVER' && ps) ps.tov += 1;
      else if (ev.eventType === 'SHOT_CLOCK_VIOLATION' && ps) ps.tov += 1;
      else if (ev.eventType === 'TWO_MISS' && ps) {
        ps.fg2a += 1;
        ps.fga += 1;
        if (typeof p.x === 'number' && typeof p.y === 'number') {
          shotChart.push({ playerName: ev.actorName || '', teamName: ev.teamName || '', x: p.x, y: p.y, made: false, pts: 2 });
        }
      } else if (ev.eventType === 'THREE_MISS' && ps) {
        ps.fg3a += 1;
        ps.fga += 1;
        if (typeof p.x === 'number' && typeof p.y === 'number') {
          shotChart.push({ playerName: ev.actorName || '', teamName: ev.teamName || '', x: p.x, y: p.y, made: false, pts: 3 });
        }
      } else if (ev.eventType === 'FT_MISS' && ps) {
        ps.fta += 1;
      }

      // Waved-off buzzer beater does not count!
      if (ev.eventType === 'BUZZER_BEATER' && p.releasedBeforeBuzzer === false) continue;

      const pts =
        ev.eventType === 'ARC_2PT'
          ? 2
          : ev.eventType === 'ARC_1PT'
          ? 1
          : ev.eventType === 'THREE_POINTER'
          ? 3
          : ev.eventType === 'TWO_POINTER' || ev.eventType === 'AND_ONE'
          ? Number(p.points ?? 2)
          : ev.eventType === 'FREE_THROW'
          ? 1
          : ev.eventType === 'BUZZER_BEATER' || ev.eventType === 'GOALTENDING'
          ? Math.max(1, Number(p.points ?? ev.value ?? 2))
          : Number(ev.value || 0);

      if (pts > 0) {
        if (isT1) {
          team1Total += pts;
          quarters[currentQuarter].team1 += pts;
        } else if (isT2) {
          team2Total += pts;
          quarters[currentQuarter].team2 += pts;
        }
        if (ps) {
          ps.pts += pts;
          if (ev.eventType === 'FREE_THROW') {
            ps.ftm += 1;
            ps.fta += 1;
          } else if (ev.eventType === 'THREE_POINTER' || (!is3x3 && pts === 3)) {
            ps.fg3m += 1;
            ps.fg3a += 1;
            ps.fgm += 1;
            ps.fga += 1;
          } else if (ev.eventType === 'ARC_2PT' || ev.eventType === 'ARC_1PT' || pts === 2 || (!is3x3 && pts === 1 && ev.eventType !== 'FREE_THROW')) {
            if (ev.eventType === 'ARC_2PT') {
              ps.fg3m += 1;
              ps.fg3a += 1;
            } else {
              ps.fg2m += 1;
              ps.fg2a += 1;
            }
            ps.fgm += 1;
            ps.fga += 1;
          }
          if (ev.eventType === 'BUZZER_BEATER') ps.buzzerBeaters += 1;
          if (typeof p.x === 'number' && typeof p.y === 'number') {
            shotChart.push({ playerName: ev.actorName || '', teamName: ev.teamName || '', x: p.x, y: p.y, made: true, pts });
          }
        }
        // Check 3x3 target score (21 in reg, first to +2 in OT)
        if (is3x3) {
          if (!isOtQuarter(currentQuarter) && targetScore > 0 && (team1Total >= targetScore || team2Total >= targetScore)) {
            gameTargetReached = true;
          } else if (isOtQuarter(currentQuarter) && otTargetPoints > 0 && (team1Total - otStartT1 >= otTargetPoints || team2Total - otStartT2 >= otTargetPoints)) {
            gameTargetReached = true;
          }
        }
      }
    }

    // Compute shooting percentages, efficiency/PIR, milestones & spotlights
    const mvpFormula = 'PTS + REB + AST + STL + BLK − Missed FG − Missed FT − TOV';
    const milestones: Array<{
      type: 'DOUBLE_DOUBLE' | 'TRIPLE_DOUBLE' | 'THIRTY_PT_GAME' | 'BUZZER_BEATER';
      playerName: string;
      teamName: string | null;
      value: number;
    }> = [];
    let topScorer: { playerName: string; pts: number } | null = null;
    let topRebounder: { playerName: string; reb: number } | null = null;
    let topPlaymaker: { playerName: string; ast: number } | null = null;
    let mvpPlayer: { playerName: string; pir: number } | null = null;

    for (const [name, ps] of Object.entries(playerStats)) {
      ps.fgPct = ps.fga > 0 ? Math.round((ps.fgm / ps.fga) * 1000) / 10 : 0;
      ps.fg3Pct = ps.fg3a > 0 ? Math.round((ps.fg3m / ps.fg3a) * 1000) / 10 : 0;
      ps.ftPct = ps.fta > 0 ? Math.round((ps.ftm / ps.fta) * 1000) / 10 : 0;
      ps.efgPct = ps.fga > 0 ? Math.round(((ps.fgm + 0.5 * ps.fg3m) / ps.fga) * 1000) / 10 : 0;
      const tsa = ps.fga + 0.44 * ps.fta;
      ps.tsPct = tsa > 0 ? Math.round((ps.pts / (2 * tsa)) * 1000) / 10 : 0;
      ps.pir =
        ps.pts +
        ps.reb +
        ps.ast +
        ps.stl +
        ps.blk -
        Math.max(0, ps.fga - ps.fgm) -
        Math.max(0, ps.fta - ps.ftm) -
        ps.tov;

      const tens = [ps.pts, ps.reb, ps.ast, ps.stl, ps.blk].filter((v) => v >= 10).length;
      ps.tripleDouble = tens >= 3;
      ps.doubleDouble = tens >= 2;
      ps.thirtyPtGame = ps.pts >= 30;
      if (ps.tripleDouble) milestones.push({ type: 'TRIPLE_DOUBLE', playerName: name, teamName: ps.teamName || null, value: tens });
      else if (ps.doubleDouble) milestones.push({ type: 'DOUBLE_DOUBLE', playerName: name, teamName: ps.teamName || null, value: tens });
      if (ps.thirtyPtGame) milestones.push({ type: 'THIRTY_PT_GAME', playerName: name, teamName: ps.teamName || null, value: ps.pts });
      if (ps.buzzerBeaters > 0) milestones.push({ type: 'BUZZER_BEATER', playerName: name, teamName: ps.teamName || null, value: ps.buzzerBeaters });

      if (ps.pts > 0 && (!topScorer || ps.pts > topScorer.pts)) topScorer = { playerName: name, pts: ps.pts };
      if (ps.reb > 0 && (!topRebounder || ps.reb > topRebounder.reb)) topRebounder = { playerName: name, reb: ps.reb };
      if (ps.ast > 0 && (!topPlaymaker || ps.ast > topPlaymaker.ast)) topPlaymaker = { playerName: name, ast: ps.ast };
      if (!mvpPlayer || ps.pir > mvpPlayer.pir) mvpPlayer = { playerName: name, pir: ps.pir };
    }

    const qT1Fouls = quarters[currentQuarter].team1Fouls;
    const qT2Fouls = quarters[currentQuarter].team2Fouls;
    const team1Out = { ...team1, total: team1Total, fouls: team1Fouls, teamFouls: qT1Fouls, qFouls: qT1Fouls, inBonus: qT1Fouls >= bonusLimit, penaltyPossession: is3x3 && qT1Fouls >= penaltyPosLimit };
    const team2Out = { ...team2, total: team2Total, fouls: team2Fouls, teamFouls: qT2Fouls, qFouls: qT2Fouls, inBonus: qT2Fouls >= bonusLimit, penaltyPossession: is3x3 && qT2Fouls >= penaltyPosLimit };

    let winnerName: string | null = null;
    let resultSummary = `${currentQuarter} • Team Fouls: ${qT1Fouls}-${qT2Fouls}`;
    if (targetStatus === 'COMPLETED' || gameTargetReached) {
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
      teamStats: { team1: team1Out, team2: team2Out },
      state: {
        currentQuarter,
        quarters,
        is3x3,
        gameTargetReached,
        team1Total,
        team2Total,
        team1Fouls,
        team2Fouls,
        playerFouls,
        disqualifiedPlayers,
        possessionArrow,
        shotChart,
        irsReviews,
        foulConsequences,
        milestones,
        topScorer,
        topRebounder,
        topPlaymaker,
        mvpPlayer,
        mvpFormula,
        team1: team1Out,
        team2: team2Out,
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
