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

const PHASE_ORDER = [
  '1st Half',
  'Half Time',
  '2nd Half',
  'Extra Time 1',
  'Extra Time 2',
  'Penalty Shootout',
  'Full Time',
];

export type FootballPresetKey =
  | 'PRO_11V11'
  | 'YOUTH_11V11'
  | 'YOUTH_9V9'
  | 'CHENNAI_7V7'
  | 'FUTSAL_5V5'
  | 'SCHOOL_COLLEGE';

export const FOOTBALL_CARD_REASONS = [
  'FOUL',
  'HANDBALL',
  'DISSENT',
  'TIME_WASTING',
  'TACTICAL_FOUL',
  'UNSPORTING_BEHAVIOUR',
  'DOGSO',
  'SERIOUS_FOUL_PLAY',
  'VIOLENT_CONDUCT',
  'SPITTING',
  'ABUSIVE_LANGUAGE',
  'SIMULATION',
  'SECOND_YELLOW',
  'OTHER',
] as const;

export const FOOTBALL_PRESETS: Record<FootballPresetKey, Record<string, any>> = {
  PRO_11V11: {
    presetKey: 'PRO_11V11',
    label: 'Pro 11v11 (IFAB)',
    playersPerSide: 11,
    minPlayersRequired: 7,
    benchSize: 9,
    halfMinutes: 45,
    halfTimeMinutes: 15,
    extraTimeMinutes: 15,
    drinksBreakMinutes: 1,
    coolingBreakMinutes: 3,
    maxSubstitutions: 5,
    maxSubWindows: 3,
    etExtraSub: 1,
    etExtraWindow: 1,
    allowReturnSubs: false,
    concussionProtocol: true,
    offsideEnabled: true,
    sinBinEnabled: false,
    varEnabled: true,
    requireGoalkeeper: true,
    requireCaptain: true,
    requireViceCaptain: true,
    allowExtraTime: true,
    allowPenalties: true,
    yellowBanThreshold: 2,
    formation: '4-3-3',
    leaguePointsMode: '3_1_0',
    tieBreakOrder: ['POINTS', 'GD', 'GS', 'H2H', 'FAIR_PLAY', 'LOTS'],
  },
  YOUTH_11V11: {
    presetKey: 'YOUTH_11V11',
    label: 'Youth 11v11 (Return Subs)',
    playersPerSide: 11,
    minPlayersRequired: 7,
    benchSize: 9,
    halfMinutes: 35,
    halfTimeMinutes: 10,
    extraTimeMinutes: 10,
    maxSubstitutions: 99,
    maxSubWindows: 99,
    etExtraSub: 0,
    etExtraWindow: 0,
    allowReturnSubs: true,
    concussionProtocol: true,
    offsideEnabled: true,
    sinBinEnabled: true,
    varEnabled: false,
    requireGoalkeeper: true,
    requireCaptain: true,
    requireViceCaptain: false,
    allowExtraTime: false,
    allowPenalties: true,
    yellowBanThreshold: 2,
    formation: '4-3-3',
    leaguePointsMode: '3_1_0',
    tieBreakOrder: ['POINTS', 'GD', 'GS', 'H2H', 'FAIR_PLAY', 'LOTS'],
  },
  YOUTH_9V9: {
    presetKey: 'YOUTH_9V9',
    label: 'Youth 9v9',
    playersPerSide: 9,
    minPlayersRequired: 6,
    benchSize: 7,
    halfMinutes: 30,
    halfTimeMinutes: 10,
    extraTimeMinutes: 10,
    maxSubstitutions: 99,
    maxSubWindows: 99,
    etExtraSub: 0,
    etExtraWindow: 0,
    allowReturnSubs: true,
    concussionProtocol: true,
    offsideEnabled: true,
    sinBinEnabled: true,
    varEnabled: false,
    requireGoalkeeper: true,
    requireCaptain: true,
    requireViceCaptain: false,
    allowExtraTime: false,
    allowPenalties: true,
    yellowBanThreshold: 2,
    formation: '3-3-2',
    leaguePointsMode: '3_1_0',
    tieBreakOrder: ['POINTS', 'GD', 'GS', 'H2H', 'FAIR_PLAY', 'LOTS'],
  },
  CHENNAI_7V7: {
    presetKey: 'CHENNAI_7V7',
    label: 'Chennai Local 7v7 (Turf)',
    playersPerSide: 7,
    minPlayersRequired: 5,
    benchSize: 5,
    halfMinutes: 25,
    halfTimeMinutes: 5,
    extraTimeMinutes: 5,
    maxSubstitutions: 99,
    maxSubWindows: 99,
    etExtraSub: 0,
    etExtraWindow: 0,
    allowReturnSubs: true,
    concussionProtocol: false,
    offsideEnabled: false,
    sinBinEnabled: true,
    varEnabled: false,
    requireGoalkeeper: true,
    requireCaptain: true,
    requireViceCaptain: false,
    allowExtraTime: false,
    allowPenalties: true,
    yellowBanThreshold: 2,
    formation: '2-3-1',
    leaguePointsMode: '3_1_0',
    tieBreakOrder: ['POINTS', 'GD', 'GS', 'H2H', 'FAIR_PLAY', 'LOTS'],
  },
  FUTSAL_5V5: {
    presetKey: 'FUTSAL_5V5',
    label: 'Futsal / 5v5 Turf',
    playersPerSide: 5,
    minPlayersRequired: 3,
    benchSize: 7,
    halfMinutes: 20,
    halfTimeMinutes: 5,
    extraTimeMinutes: 5,
    maxSubstitutions: 99,
    maxSubWindows: 99,
    etExtraSub: 0,
    etExtraWindow: 0,
    allowReturnSubs: true,
    concussionProtocol: false,
    offsideEnabled: false,
    sinBinEnabled: false,
    varEnabled: false,
    requireGoalkeeper: true,
    requireCaptain: true,
    requireViceCaptain: false,
    allowExtraTime: true,
    allowPenalties: true,
    yellowBanThreshold: 2,
    formation: '1-2-1',
    leaguePointsMode: '3_1_0',
    tieBreakOrder: ['POINTS', 'GD', 'GS', 'H2H', 'FAIR_PLAY', 'LOTS'],
  },
  SCHOOL_COLLEGE: {
    presetKey: 'SCHOOL_COLLEGE',
    label: 'School / College 11v11',
    playersPerSide: 11,
    minPlayersRequired: 7,
    benchSize: 7,
    halfMinutes: 35,
    halfTimeMinutes: 10,
    extraTimeMinutes: 10,
    maxSubstitutions: 7,
    maxSubWindows: 4,
    etExtraSub: 1,
    etExtraWindow: 1,
    allowReturnSubs: false,
    concussionProtocol: true,
    offsideEnabled: true,
    sinBinEnabled: false,
    varEnabled: false,
    requireGoalkeeper: true,
    requireCaptain: true,
    requireViceCaptain: false,
    allowExtraTime: true,
    allowPenalties: true,
    yellowBanThreshold: 2,
    formation: '4-4-2',
    leaguePointsMode: '3_1_0',
    tieBreakOrder: ['POINTS', 'GD', 'GS', 'H2H', 'FAIR_PLAY', 'LOTS'],
  },
};

export function resolveFootballPreset(format?: string): Record<string, any> {
  const f = String(format || '').toUpperCase();
  if (f.includes('5V5') || f.includes('FUTSAL')) return { ...FOOTBALL_PRESETS.FUTSAL_5V5 };
  if (f.includes('7V7') || f.includes('TURF') || f.includes('CHENNAI')) return { ...FOOTBALL_PRESETS.CHENNAI_7V7 };
  if (f.includes('9V9')) return { ...FOOTBALL_PRESETS.YOUTH_9V9 };
  if (f.includes('YOUTH')) return { ...FOOTBALL_PRESETS.YOUTH_11V11 };
  if (f.includes('SCHOOL') || f.includes('COLLEGE')) return { ...FOOTBALL_PRESETS.SCHOOL_COLLEGE };
  return { ...FOOTBALL_PRESETS.PRO_11V11 };
}

/**
 * Pure IFAB-style configurable Football standings tie-breaker.
 */
export function sortFootballStandings<
  T extends {
    teamName: string;
    points: number;
    goalDiff?: number;
    goalsFor?: number;
    fairPlayScore?: number; // lower cards = better
    headToHeadPts?: number;
  }
>(rows: T[], tieBreakOrder: string[] = ['POINTS', 'GD', 'GS', 'H2H', 'FAIR_PLAY', 'LOTS']): T[] {
  return [...rows].sort((a, b) => {
    for (const key of tieBreakOrder) {
      const k = key.toUpperCase();
      if (k === 'POINTS' && b.points !== a.points) return b.points - a.points;
      if (k === 'GD' && (b.goalDiff ?? 0) !== (a.goalDiff ?? 0)) return (b.goalDiff ?? 0) - (a.goalDiff ?? 0);
      if (k === 'GS' && (b.goalsFor ?? 0) !== (a.goalsFor ?? 0)) return (b.goalsFor ?? 0) - (a.goalsFor ?? 0);
      if (k === 'H2H' && (b.headToHeadPts ?? 0) !== (a.headToHeadPts ?? 0)) {
        return (b.headToHeadPts ?? 0) - (a.headToHeadPts ?? 0);
      }
      if (k === 'FAIR_PLAY' && (a.fairPlayScore ?? 0) !== (b.fairPlayScore ?? 0)) {
        return (a.fairPlayScore ?? 0) - (b.fairPlayScore ?? 0); // fewer disciplinary points wins
      }
    }
    return a.teamName.localeCompare(b.teamName);
  });
}

/**
 * Pure two-leg knockout aggregate calculator (away goals toggleable).
 */
export function computeTwoLegAggregate(
  leg1: { homeTeam: string; awayTeam: string; homeGoals: number; awayGoals: number },
  leg2: { homeTeam: string; awayTeam: string; homeGoals: number; awayGoals: number },
  awayGoalsEnabled = false
) {
  const teamA = leg1.homeTeam;
  const teamB = leg1.awayTeam;
  const aTotal = leg1.homeGoals + (leg2.homeTeam === teamA ? leg2.homeGoals : leg2.awayGoals);
  const bTotal = leg1.awayGoals + (leg2.homeTeam === teamB ? leg2.homeGoals : leg2.awayGoals);
  const aAway = leg2.awayTeam === teamA ? leg2.awayGoals : 0;
  const bAway = leg1.awayGoals;

  let winner: string | null = null;
  let method: 'AGGREGATE' | 'AWAY_GOALS' | 'EXTRA_TIME_OR_PENALTIES' = 'AGGREGATE';
  if (aTotal > bTotal) winner = teamA;
  else if (bTotal > aTotal) winner = teamB;
  else if (awayGoalsEnabled && aAway !== bAway) {
    winner = aAway > bAway ? teamA : teamB;
    method = 'AWAY_GOALS';
  } else {
    method = 'EXTRA_TIME_OR_PENALTIES';
  }

  return { teamA, teamB, teamATotal: aTotal, teamBTotal: bTotal, teamAAwayGoals: aAway, teamBAwayGoals: bAway, winner, method };
}

export class FootballRuleEngine implements SportRuleEngine {
  readonly sport = 'Football';
  readonly version = '3.0.0';

  getDefaultRules(
    format: string,
    profileType: RuleProfileType = 'OFFICIAL',
    overrides: Record<string, any> = {}
  ): Record<string, any> {
    const preset = resolveFootballPreset(format);
    const isFriendly = profileType === 'FRIENDLY';
    return {
      ...preset,
      profileType,
      requireViceCaptain: isFriendly ? false : Boolean(preset.requireViceCaptain),
      allowReturnSubs: isFriendly ? true : Boolean(preset.allowReturnSubs),
      ...overrides,
    };
  }

  validateTeamRoster(roster: LineupPlayerInput[], rules: Record<string, any>): RuleValidationResult {
    return validateRosterCommon(roster, 'Team', {
      requireCaptain: Boolean(rules.requireCaptain),
      minStarting: Number(rules.playersPerSide ?? 11),
    });
  }

  validateStartingLineup(lineup: LineupPlayerInput[], rules: Record<string, any>, teamName: string): RuleValidationResult {
    const playersPerSide = Number(rules.playersPerSide ?? 11);
    const base = validateRosterCommon(lineup, teamName, {
      requireCaptain: rules.requireCaptain !== false,
      requireViceCaptain: Boolean(rules.requireViceCaptain),
      minStarting: playersPerSide,
      maxStarting: playersPerSide,
    });
    if (!base.valid) return base;

    if (rules.requireGoalkeeper !== false) {
      const starters = lineup.filter((p) => p.lineupStatus !== 'SUBSTITUTE' && p.lineupStatus !== 'INELIGIBLE');
      const gks = starters.filter(
        (p) =>
          String(p.role || '').toLowerCase().includes('goalkeeper') ||
          String(p.role || '').toUpperCase() === 'GK'
      );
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

  private getRules(ctx: MatchEngineContext): Record<string, any> {
    return Object.keys(ctx.ruleSnapshot || {}).length
      ? { ...FOOTBALL_PRESETS.PRO_11V11, ...ctx.ruleSnapshot }
      : this.getDefaultRules(ctx.format, ctx.ruleProfileType, ctx.rulesConfig);
  }

  private getLineup(ctx: MatchEngineContext, teamName?: string | null): LineupPlayerInput[] {
    if (teamName === ctx.team1Name) return ctx.team1Lineup;
    if (teamName === ctx.team2Name) return ctx.team2Lineup;
    return [];
  }

  validateScoringAction(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    const out = this.applyScoringAction(ctx, ctx.events, ctx.status);
    const st = out.state;
    const rules = this.getRules(ctx);
    const p = event.payload || {};

    if (
      ['HALF_TIME', 'SECOND_HALF', 'EXTRA_TIME_1', 'EXTRA_TIME_2', 'PENALTY_SHOOTOUT', 'FULL_TIME'].includes(
        event.eventType
      )
    ) {
      return this.validatePeriodTransition(ctx, event);
    }

    if (event.eventType === 'ABANDONED' || event.eventType === 'FORFEIT') {
      return ok();
    }

    if (st.period === 'Full Time') {
      return fail('MATCH_ENDED', 'Full Time already reached; no further match events allowed.');
    }

    // Half-time block: only free substitutions, cards (dissent/tunnel), VAR, breaks, or period resume allowed
    if (
      st.period === 'Half Time' &&
      !['SUBSTITUTION', 'YELLOW_CARD', 'RED_CARD', 'SECOND_YELLOW', 'VAR_CHECK', 'DRINKS_BREAK', 'COOLING_BREAK'].includes(
        event.eventType
      )
    ) {
      return fail(
        'HALF_TIME_ACTIVE',
        `Cannot record "${event.eventType}" during Half Time. Start 2nd Half first.`
      );
    }

    const sideKey =
      event.teamName === ctx.team1Name ? 'team1' : event.teamName === ctx.team2Name ? 'team2' : null;

    if (event.eventType === 'VAR_CHECK' && rules.varEnabled === false) {
      return fail('VAR_DISABLED', 'VAR / Video review checks are disabled for this match preset.');
    }

    if (event.eventType === 'SIN_BIN' && !rules.sinBinEnabled) {
      return fail('SIN_BIN_DISABLED', 'Sin-bin temporary suspensions are only allowed in youth/grassroots presets.');
    }

    // Penalty Shoot-out rules (IFAB ABAB order, early finish, on-pitch eligibility, no repeat until cycle)
    if (event.eventType === 'PENALTY_KICK') {
      if (st.period !== 'Penalty Shootout') {
        return fail('NOT_IN_SHOOTOUT', 'Penalty shoot-out kicks can only be recorded during Penalty Shootout period.');
      }
      if (st.shootoutDecided) {
        return fail('SHOOTOUT_ALREADY_DECIDED', `Penalty shoot-out is already decided (${st.penaltyShootout.team1}-${st.penaltyShootout.team2}).`);
      }
      if (st.lastShootoutTeam && event.teamName === st.lastShootoutTeam) {
        return fail('SHOOTOUT_ORDER_VIOLATION', `Teams must alternate kicks (ABAB order) in the penalty shoot-out.`);
      }
      if (sideKey && this.getLineup(ctx, event.teamName).length > 0 && event.actorName && event.actorName !== event.teamName) {
        if (st.sentOffPlayers.includes(event.actorName)) {
          return fail('PLAYER_SENT_OFF', `"${event.actorName}" was sent off and cannot take a shoot-out kick.`);
        }
        if (st[sideKey].concussionReplacedPlayers.includes(event.actorName)) {
          return fail('CONCUSSION_CANNOT_RETURN', `"${event.actorName}" was permanently replaced (concussion sub) and is ineligible for the shoot-out.`);
        }
        if (!st[sideKey].activePlayers.includes(event.actorName)) {
          return fail('PLAYER_INELIGIBLE_SHOOTOUT', `"${event.actorName}" is not on the pitch at the end of play and cannot take a shoot-out kick.`);
        }
        const alreadyKicked: string[] = st[sideKey].shootoutKickers || [];
        const eligibleCount = st[sideKey].activePlayers.length;
        if (alreadyKicked.includes(event.actorName) && alreadyKicked.length < eligibleCount) {
          return fail('SHOOTOUT_DUPLICATE_KICKER', `"${event.actorName}" has already kicked. All eligible on-pitch players must kick before repeating.`);
        }
      }
      return ok();
    }

    const lineup = this.getLineup(ctx, event.teamName);
    const enforceLineup = lineup.length > 0 && sideKey !== null;

    if (enforceLineup && sideKey) {
      const teamSt = st[sideKey];
      const activeSet: string[] = teamSt.activePlayers;
      const minPlayers = Number(rules.minPlayersRequired ?? 7);
      const isOfficialCard =
        Boolean(p.isOfficial) && ['YELLOW_CARD', 'RED_CARD', 'SECOND_YELLOW'].includes(event.eventType);

      if (activeSet.length < minPlayers && event.eventType !== 'SUBSTITUTION' && !isOfficialCard) {
        return fail(
          'BELOW_MINIMUM_PLAYERS',
          `${event.teamName} has only ${activeSet.length} active player(s), below the IFAB minimum of ${minPlayers}. Record Abandon/Forfeit to end the match.`
        );
      }

      if (event.eventType === 'SUBSTITUTION') {
        const playerOff = p.playerOff || event.actorName;
        const playerOn = p.playerOn || event.secondaryActorName;
        if (!playerOff || !playerOn) {
          return fail('SUB_PLAYERS_REQUIRED', 'Both player leaving and substitute entering must be specified.');
        }
        if (!activeSet.includes(playerOff)) {
          return fail('PLAYER_NOT_ACTIVE', `Cannot substitute "${playerOff}": player is not currently on the pitch.`);
        }
        if (st.sentOffPlayers.includes(playerOn)) {
          return fail('SENT_OFF_CANNOT_ENTER', `"${playerOn}" was sent off and cannot re-enter.`);
        }
        if (teamSt.concussionReplacedPlayers.includes(playerOn)) {
          return fail(
            'CONCUSSION_CANNOT_RETURN',
            `"${playerOn}" was permanently replaced via concussion protocol and cannot return.`
          );
        }

        const isConcussion = Boolean(p.isConcussion);
        if (isConcussion) {
          if (!rules.concussionProtocol) {
            return fail('CONCUSSION_PROTOCOL_DISABLED', 'Concussion substitution protocol is disabled for this preset.');
          }
          if (teamSt.concussionSubsUsed >= 1) {
            return fail('CONCUSSION_SUB_LIMIT_REACHED', `${event.teamName} has already used its 1 permanent concussion substitute.`);
          }
        } else {
          if (teamSt.subsUsed >= teamSt.effectiveMaxSubs) {
            return fail(
              'SUB_LIMIT_REACHED',
              `${event.teamName} has already used all ${teamSt.effectiveMaxSubs} allowed substitutions.`
            );
          }
          const isFreeWindow = st.period === 'Half Time' || Boolean(p.isFreeWindow);
          const windowId = p.windowId ? String(p.windowId) : null;
          const alreadyOpenWindow = windowId && teamSt.subWindowIds.includes(windowId);
          if (!isFreeWindow && !alreadyOpenWindow && teamSt.subWindowsUsed >= teamSt.effectiveMaxWindows) {
            return fail(
              'SUB_WINDOW_LIMIT_REACHED',
              `${event.teamName} has exhausted all ${teamSt.effectiveMaxWindows} in-play substitution windows. (Half-time subs are free.)`
            );
          }
        }

        const benchList = teamSt.benchPlayers;
        const subOffList = teamSt.substitutedOff;
        if (!benchList.includes(playerOn)) {
          if (subOffList.includes(playerOn) && !rules.allowReturnSubs) {
            return fail(
              'RETURN_SUB_NOT_ALLOWED',
              `"${playerOn}" was already substituted off and cannot return in ${rules.label || 'Pro'} format.`
            );
          }
          if (!(rules.allowReturnSubs && subOffList.includes(playerOn))) {
            return fail('INVALID_SUBSTITUTE', `"${playerOn}" is not an eligible substitute on the bench for ${event.teamName}.`);
          }
        }
        return ok();
      }

      if (!isOfficialCard && event.actorName && event.actorName !== event.teamName) {
        if (st.sentOffPlayers.includes(event.actorName)) {
          return fail('PLAYER_SENT_OFF', `Action rejected: "${event.actorName}" has already been sent off with a Red Card.`);
        }
        if (teamSt.sinBinPlayers.includes(event.actorName) && event.eventType !== 'SIN_BIN_RELEASE') {
          return fail('PLAYER_IN_SIN_BIN', `Action rejected: "${event.actorName}" is currently serving a sin-bin suspension.`);
        }
        if (!activeSet.includes(event.actorName) && event.eventType !== 'SIN_BIN_RELEASE') {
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
    const rules = this.getRules(ctx);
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
    if (nextPeriod.startsWith('Extra Time') && rules.allowExtraTime === false) {
      return fail('EXTRA_TIME_DISABLED', 'Extra time is disabled for this match preset.');
    }
    if (nextPeriod === 'Penalty Shootout' && rules.allowPenalties === false) {
      return fail('PENALTIES_DISABLED', 'Penalty shoot-out is disabled for this match preset.');
    }
    const curIdx = PHASE_ORDER.indexOf(st.period);
    const nextIdx = PHASE_ORDER.indexOf(nextPeriod);
    if (nextIdx <= curIdx) {
      return fail('INVALID_PERIOD_ORDER', `Cannot move Football phase backwards from "${st.period}" to "${nextPeriod}".`);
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
    const baseMaxSubs = Number(rules.maxSubstitutions ?? 5);
    const baseMaxWindows = Number(rules.maxSubWindows ?? 3);
    const etExtraSub = Number(rules.etExtraSub ?? 1);
    const etExtraWindow = Number(rules.etExtraWindow ?? 1);

    const activeEvents = events.filter((e) => !e.isReverted).sort((a, b) => a.sequenceNo - b.sequenceNo);
    let team1Goals = 0;
    let team2Goals = 0;
    let period = '1st Half';
    let extraTimeStarted = false;
    let abandonedReason: string | null = null;
    let forfeitWinner: string | null = null;
    const timeline: any[] = [];
    const cards: any[] = [];
    const disallowedGoals: any[] = [];
    const varChecks: any[] = [];
    const yellowCounts: Record<string, number> = {};
    const sentOffPlayers: string[] = [];

    const penaltyShootout = {
      team1: 0,
      team2: 0,
      team1Kicks: 0,
      team2Kicks: 0,
      history: [] as Array<{ team: string; kicker: string | null; scored: boolean; order: number }>,
    };
    let lastShootoutTeam: string | null = null;
    let shootoutDecided = false;
    let shootoutWinner: string | null = null;

    const makeTeamState = (lineup: LineupPlayerInput[]) => ({
      activePlayers: lineup
        .filter((p) => p.lineupStatus !== 'SUBSTITUTE' && p.lineupStatus !== 'INELIGIBLE')
        .map((p) => p.playerName),
      benchPlayers: lineup.filter((p) => p.lineupStatus === 'SUBSTITUTE').map((p) => p.playerName),
      substitutedOff: [] as string[],
      concussionReplacedPlayers: [] as string[],
      sinBinPlayers: [] as string[],
      shootoutKickers: [] as string[],
      subsUsed: 0,
      concussionSubsUsed: 0,
      opponentConcussionBonus: 0,
      subWindowsUsed: 0,
      subWindowIds: [] as string[],
      effectiveMaxSubs: baseMaxSubs,
      effectiveMaxWindows: baseMaxWindows,
      shots: 0,
      shotsOnTarget: 0,
      corners: 0,
      offsides: 0,
      fouls: 0,
      freeKicks: 0,
      saves: 0,
      tackles: 0,
      interceptions: 0,
      clearances: 0,
    });

    const team1 = makeTeamState(ctx.team1Lineup);
    const team2 = makeTeamState(ctx.team2Lineup);

    const recomputeLimits = () => {
      const etBonusSub = extraTimeStarted ? etExtraSub : 0;
      const etBonusWin = extraTimeStarted ? etExtraWindow : 0;
      team1.effectiveMaxSubs = baseMaxSubs + etBonusSub + team1.opponentConcussionBonus;
      team2.effectiveMaxSubs = baseMaxSubs + etBonusSub + team2.opponentConcussionBonus;
      team1.effectiveMaxWindows = baseMaxWindows + etBonusWin + team1.opponentConcussionBonus;
      team2.effectiveMaxWindows = baseMaxWindows + etBonusWin + team2.opponentConcussionBonus;
    };

    const playerStats: Record<string, Record<string, any>> = {};
    const playerTeamMap: Record<string, string> = {};
    const playerRoleMap: Record<string, string> = {};
    for (const lp of [...ctx.team1Lineup, ...ctx.team2Lineup]) {
      if (lp.playerName && lp.role) playerRoleMap[lp.playerName] = lp.role;
    }
    for (const lp of ctx.team1Lineup) if (lp.playerName) playerTeamMap[lp.playerName] = ctx.team1Name;
    for (const lp of ctx.team2Lineup) if (lp.playerName) playerTeamMap[lp.playerName] = ctx.team2Name;

    const ensureP = (name?: string | null, teamHint?: string | null) => {
      if (!name || name === ctx.team1Name || name === ctx.team2Name) return null;
      if (teamHint && !playerTeamMap[name]) playerTeamMap[name] = teamHint;
      if (!playerStats[name]) {
        playerStats[name] = {
          teamName: playerTeamMap[name] || teamHint || null,
          goals: 0,
          assists: 0,
          penaltyGoals: 0,
          penaltiesTaken: 0,
          freeKickGoals: 0,
          headerGoals: 0,
          ownGoals: 0,
          yellowCards: 0,
          redCards: 0,
          shots: 0,
          shotsOnTarget: 0,
          conversionPct: 0,
          saves: 0,
          tackles: 0,
          interceptions: 0,
          clearances: 0,
          brace: false,
          hatTrick: false,
          cleanSheet: false,
          perfectPenaltyRecord: false,
          goalsPer90: 0,
          potmScore: 0,
        };
      }
      return playerStats[name];
    };

    for (const ev of activeEvents) {
      const p = parseEventPayload(ev.payloadJson);
      const minute = p.minute || (ev.value ? `${ev.value}'` : '');
      const isT1 = ev.teamName === ctx.team1Name;
      const isT2 = ev.teamName === ctx.team2Name;
      const side = isT1 ? team1 : isT2 ? team2 : null;
      const opp = isT1 ? team2 : isT2 ? team1 : null;

      if (ev.eventType === 'GOAL' || ev.eventType === 'PENALTY_GOAL') {
        const goalType =
          ev.eventType === 'PENALTY_GOAL'
            ? 'PENALTY'
            : String(p.goalType || 'OPEN_PLAY').toUpperCase();
        if (isT1) team1Goals += 1;
        else if (isT2) team2Goals += 1;
        const ps = ensureP(ev.actorName);
        if (ps) {
          ps.goals += 1;
          if (goalType === 'PENALTY') {
            ps.penaltyGoals += 1;
            ps.penaltiesTaken += 1;
          } else if (goalType === 'FREE_KICK') {
            ps.freeKickGoals += 1;
          } else if (goalType === 'HEADER') {
            ps.headerGoals += 1;
          }
        }
        const assistName = ev.secondaryActorName || p.assistBy || p.assist || null;
        if (assistName && goalType !== 'PENALTY') {
          const asst = ensureP(assistName);
          if (asst) asst.assists += 1;
        }
        timeline.push({
          type: ev.eventType,
          goalType,
          team: ev.teamName,
          benefitingTeam: ev.teamName,
          player: ev.actorName,
          assist: goalType === 'PENALTY' ? null : assistName,
          minute,
        });
      } else if (ev.eventType === 'OWN_GOAL') {
        const benefitingTeam = isT1 ? ctx.team2Name : ctx.team1Name;
        if (isT1) team2Goals += 1;
        else if (isT2) team1Goals += 1;
        const ps = ensureP(ev.actorName);
        if (ps) ps.ownGoals += 1;
        timeline.push({
          type: 'OWN_GOAL',
          goalType: 'OWN_GOAL',
          team: ev.teamName,
          benefitingTeam,
          player: ev.actorName,
          minute,
        });
      } else if (ev.eventType === 'PENALTY_MISSED' || ev.eventType === 'PENALTY_SAVED') {
        const ps = ensureP(ev.actorName);
        if (ps) ps.penaltiesTaken += 1;
        if (ev.eventType === 'PENALTY_SAVED' && p.savedBy) {
          const gk = ensureP(p.savedBy);
          if (gk) gk.saves += 1;
          if (opp) opp.saves += 1;
        }
        timeline.push({ type: ev.eventType, team: ev.teamName, player: ev.actorName, minute });
      } else if (ev.eventType === 'GOAL_DISALLOWED') {
        disallowedGoals.push({
          team: ev.teamName,
          player: ev.actorName,
          reason: String(p.reason || ev.commentary || 'Disallowed by referee'),
          minute,
        });
        timeline.push({ type: 'GOAL_DISALLOWED', team: ev.teamName, player: ev.actorName, reason: p.reason || null, minute });
      } else if (ev.eventType === 'VAR_CHECK') {
        varChecks.push({
          checkType: String(p.checkType || 'GOAL').toUpperCase(),
          outcome: String(p.outcome || 'CHECK_COMPLETE').toUpperCase(),
          reason: String(p.reason || ev.commentary || ''),
          minute,
        });
      } else if (ev.eventType === 'PENALTY_KICK') {
        // IFAB Law: Shoot-out goals NEVER count in match score or player goal stats!
        const scored = Boolean(p.scored);
        if (isT1) {
          penaltyShootout.team1Kicks += 1;
          if (scored) penaltyShootout.team1 += 1;
        } else if (isT2) {
          penaltyShootout.team2Kicks += 1;
          if (scored) penaltyShootout.team2 += 1;
        }
        if (side && ev.actorName && ev.actorName !== ev.teamName) {
          side.shootoutKickers.push(ev.actorName);
        }
        lastShootoutTeam = ev.teamName || null;
        penaltyShootout.history.push({
          team: ev.teamName || '',
          kicker: ev.actorName || null,
          scored,
          order: penaltyShootout.history.length + 1,
        });
        // Check best-of-5 early finish & sudden death completion
        const k1 = penaltyShootout.team1Kicks;
        const k2 = penaltyShootout.team2Kicks;
        if (k1 <= 5 && k2 <= 5) {
          const rem1 = 5 - k1;
          const rem2 = 5 - k2;
          if (penaltyShootout.team1 > penaltyShootout.team2 + rem2) {
            shootoutDecided = true;
            shootoutWinner = ctx.team1Name;
          } else if (penaltyShootout.team2 > penaltyShootout.team1 + rem1) {
            shootoutDecided = true;
            shootoutWinner = ctx.team2Name;
          }
        } else if (k1 === k2 && penaltyShootout.team1 !== penaltyShootout.team2) {
          shootoutDecided = true;
          shootoutWinner = penaltyShootout.team1 > penaltyShootout.team2 ? ctx.team1Name : ctx.team2Name;
        }
      } else if (ev.eventType === 'YELLOW_CARD') {
        const actor = ev.actorName || '';
        const isOfficial = Boolean(p.isOfficial);
        const reason = String(p.reason || 'FOUL').toUpperCase();
        const key = isOfficial ? `OFFICIAL:${actor}` : actor;
        yellowCounts[key] = (yellowCounts[key] || 0) + 1;
        const ps = !isOfficial ? ensureP(actor) : null;
        if (ps) ps.yellowCards += 1;
        const isSecondYellow = yellowCounts[key] >= 2;
        cards.push({
          team: ev.teamName || '',
          player: actor,
          cardType: isSecondYellow ? 'SECOND_YELLOW' : 'YELLOW_CARD',
          reason: isSecondYellow ? 'SECOND_YELLOW' : reason,
          isOfficial,
          minute,
        });
        if (isSecondYellow && actor && !isOfficial) {
          if (!sentOffPlayers.includes(actor)) sentOffPlayers.push(actor);
          if (ps) ps.redCards += 1;
          if (side) side.activePlayers = side.activePlayers.filter((n) => n !== actor);
        }
      } else if (ev.eventType === 'RED_CARD' || ev.eventType === 'SECOND_YELLOW') {
        const actor = ev.actorName || '';
        const isOfficial = Boolean(p.isOfficial);
        const reason = String(p.reason || ev.eventType).toUpperCase();
        cards.push({ team: ev.teamName || '', player: actor, cardType: ev.eventType, reason, isOfficial, minute });
        if (!isOfficial) {
          const ps = ensureP(actor);
          if (ps) ps.redCards += 1;
          if (actor && !sentOffPlayers.includes(actor)) sentOffPlayers.push(actor);
          if (side) side.activePlayers = side.activePlayers.filter((n) => n !== actor);
        }
      } else if (ev.eventType === 'SIN_BIN' && side && ev.actorName) {
        if (!side.sinBinPlayers.includes(ev.actorName)) side.sinBinPlayers.push(ev.actorName);
      } else if (ev.eventType === 'SIN_BIN_RELEASE' && side && ev.actorName) {
        side.sinBinPlayers = side.sinBinPlayers.filter((n) => n !== ev.actorName);
      } else if (ev.eventType === 'SUBSTITUTION' && side) {
        const off = p.playerOff || ev.actorName;
        const on = p.playerOn || ev.secondaryActorName;
        const isConcussion = Boolean(p.isConcussion);
        const isFreeWindow = period === 'Half Time' || Boolean(p.isFreeWindow);
        const windowId = p.windowId ? String(p.windowId) : null;
        if (off && on) {
          side.activePlayers = side.activePlayers.filter((n) => n !== off);
          side.benchPlayers = side.benchPlayers.filter((n) => n !== on);
          side.substitutedOff = side.substitutedOff.filter((n) => n !== on);
          side.activePlayers.push(on);
          side.substitutedOff.push(off);
          if (isConcussion) {
            side.concussionSubsUsed += 1;
            if (!side.concussionReplacedPlayers.includes(off)) side.concussionReplacedPlayers.push(off);
            if (opp) opp.opponentConcussionBonus += 1;
            recomputeLimits();
          } else {
            side.subsUsed += 1;
            if (!isFreeWindow) {
              if (windowId) {
                if (!side.subWindowIds.includes(windowId)) {
                  side.subWindowIds.push(windowId);
                  side.subWindowsUsed += 1;
                }
              } else {
                side.subWindowsUsed += 1;
              }
            }
          }
          timeline.push({
            type: 'SUBSTITUTION',
            team: ev.teamName,
            playerOff: off,
            playerOn: on,
            isConcussion,
            minute,
          });
        }
      } else if (ev.eventType === 'SHOT_ON_TARGET' && side) {
        side.shotsOnTarget += 1;
        side.shots += 1;
        const ps = ensureP(ev.actorName);
        if (ps) {
          ps.shotsOnTarget += 1;
          ps.shots += 1;
        }
      } else if (ev.eventType === 'SHOT' && side) {
        side.shots += 1;
        const ps = ensureP(ev.actorName);
        if (ps) ps.shots += 1;
      } else if (ev.eventType === 'SAVE' && side) {
        side.saves += 1;
        const ps = ensureP(ev.actorName);
        if (ps) ps.saves += 1;
      } else if (ev.eventType === 'CORNER' && side) side.corners += 1;
      else if (ev.eventType === 'OFFSIDE' && side) side.offsides += 1;
      else if (ev.eventType === 'FOUL' && side) side.fouls += 1;
      else if (ev.eventType === 'FREE_KICK' && side) side.freeKicks += 1;
      else if (ev.eventType === 'TACKLE' && side) {
        side.tackles += 1;
        const ps = ensureP(ev.actorName);
        if (ps) ps.tackles += 1;
      } else if (ev.eventType === 'INTERCEPTION' && side) {
        side.interceptions += 1;
        const ps = ensureP(ev.actorName);
        if (ps) ps.interceptions += 1;
      } else if (ev.eventType === 'CLEARANCE' && side) {
        side.clearances += 1;
        const ps = ensureP(ev.actorName);
        if (ps) ps.clearances += 1;
      } else if (ev.eventType === 'ABANDONED' || ev.eventType === 'FORFEIT') {
        abandonedReason = String(p.reason || ev.commentary || 'Match abandoned / forfeited');
        if (ev.eventType === 'FORFEIT' && (isT1 || isT2)) {
          forfeitWinner = isT1 ? ctx.team2Name : ctx.team1Name;
        }
        period = 'Full Time';
      } else if (ev.eventType === 'HALF_TIME') period = 'Half Time';
      else if (ev.eventType === 'SECOND_HALF') period = '2nd Half';
      else if (ev.eventType === 'EXTRA_TIME_1') {
        period = 'Extra Time 1';
        if (!extraTimeStarted) {
          extraTimeStarted = true;
          recomputeLimits();
        }
      } else if (ev.eventType === 'EXTRA_TIME_2') period = 'Extra Time 2';
      else if (ev.eventType === 'PENALTY_SHOOTOUT') period = 'Penalty Shootout';
      else if (ev.eventType === 'FULL_TIME') period = 'Full Time';
    }

    recomputeLimits();

    const isMatchEnded = targetStatus === 'COMPLETED' || period === 'Full Time';
    const matchMinutes = Math.max(1, Number(rules.halfMinutes ?? 45) * 2);
    const potmFormula = 'Goals×4 + Assists×3 + Saves×1.5 + Tackles×1 + CleanSheet×3 − YC×1 − RC×4';
    const milestones: Array<{
      type: 'HAT_TRICK' | 'BRACE' | 'CLEAN_SHEET' | 'PERFECT_PENALTY';
      playerName: string;
      teamName: string | null;
      value: number;
    }> = [];

    // Seed clean-sheet credit for GK starters when team conceded 0 goals at Full Time
    if (isMatchEnded) {
      const awardCleanSheet = (lineup: LineupPlayerInput[], conceded: number, tmName: string) => {
        if (conceded !== 0) return;
        for (const lp of lineup) {
          const roleLow = String(lp.role || '').toLowerCase();
          if (lp.lineupStatus !== 'SUBSTITUTE' && (roleLow.includes('goal') || roleLow === 'gk')) {
            const ps = ensureP(lp.playerName, tmName);
            if (ps) ps.cleanSheet = true;
          }
        }
      };
      awardCleanSheet(ctx.team1Lineup, team2Goals, ctx.team1Name);
      awardCleanSheet(ctx.team2Lineup, team1Goals, ctx.team2Name);
    }

    let topScorer: { playerName: string; teamName: string | null; goals: number; hatTrick: boolean } | null = null;
    let topPlaymaker: { playerName: string; teamName: string | null; assists: number } | null = null;
    let topKeeper: { playerName: string; teamName: string | null; saves: number; cleanSheet: boolean } | null = null;
    let potmPlayer: { playerName: string; teamName: string | null; potmScore: number } | null = null;

    for (const [name, ps] of Object.entries(playerStats)) {
      ps.conversionPct = ps.shots > 0 ? Math.round((ps.goals / ps.shots) * 1000) / 10 : 0;
      ps.goalsPer90 = Math.round(((ps.goals || 0) * (90 / matchMinutes)) * 100) / 100;
      ps.hatTrick = (ps.goals || 0) >= 3;
      ps.brace = (ps.goals || 0) === 2;
      ps.perfectPenaltyRecord = (ps.penaltiesTaken || 0) >= 1 && ps.penaltyGoals === ps.penaltiesTaken;
      ps.potmScore =
        Math.round(
          ((ps.goals || 0) * 4 +
            (ps.assists || 0) * 3 +
            (ps.saves || 0) * 1.5 +
            (ps.tackles || 0) * 1 +
            (ps.cleanSheet ? 3 : 0) -
            (ps.yellowCards || 0) * 1 -
            (ps.redCards || 0) * 4) *
            10
        ) / 10;

      if (ps.hatTrick) milestones.push({ type: 'HAT_TRICK', playerName: name, teamName: ps.teamName || null, value: ps.goals });
      else if (ps.brace) milestones.push({ type: 'BRACE', playerName: name, teamName: ps.teamName || null, value: ps.goals });
      if (ps.cleanSheet) milestones.push({ type: 'CLEAN_SHEET', playerName: name, teamName: ps.teamName || null, value: 0 });
      if (ps.perfectPenaltyRecord) milestones.push({ type: 'PERFECT_PENALTY', playerName: name, teamName: ps.teamName || null, value: ps.penaltyGoals });

      if (ps.goals > 0 && (!topScorer || ps.goals > topScorer.goals)) {
        topScorer = { playerName: name, teamName: ps.teamName || null, goals: ps.goals, hatTrick: ps.hatTrick };
      }
      if (ps.assists > 0 && (!topPlaymaker || ps.assists > topPlaymaker.assists)) {
        topPlaymaker = { playerName: name, teamName: ps.teamName || null, assists: ps.assists };
      }
      const roleLow = String(playerRoleMap[name] || '').toLowerCase();
      if ((ps.saves > 0 || ps.cleanSheet) && (roleLow.includes('goal') || roleLow === 'gk' || ps.saves > 0)) {
        if (!topKeeper || (ps.cleanSheet ? 100 : 0) + ps.saves > (topKeeper.cleanSheet ? 100 : 0) + topKeeper.saves) {
          topKeeper = { playerName: name, teamName: ps.teamName || null, saves: ps.saves, cleanSheet: ps.cleanSheet };
        }
      }
      if (!potmPlayer || ps.potmScore > potmPlayer.potmScore) {
        potmPlayer = { playerName: name, teamName: ps.teamName || null, potmScore: ps.potmScore };
      }
    }

    let winnerName: string | null = null;
    let resultSummary = `${period} (${team1Goals} - ${team2Goals})`;
    if (forfeitWinner) {
      winnerName = forfeitWinner;
      resultSummary = `${forfeitWinner} won by forfeit (${abandonedReason})`;
    } else if (shootoutDecided && shootoutWinner) {
      winnerName = shootoutWinner;
      resultSummary = `${shootoutWinner} won on penalties (${penaltyShootout.team1}-${penaltyShootout.team2})`;
    } else if (targetStatus === 'COMPLETED' || period === 'Full Time') {
      if (abandonedReason) {
        resultSummary = `Match Abandoned: ${abandonedReason}`;
      } else if (team1Goals > team2Goals) {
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
        lastShootoutTeam,
        shootoutDecided,
        sentOffPlayers,
        abandonedReason,
        forfeitWinner,
        disallowedGoals,
        varChecks,
        milestones,
        topScorer,
        topPlaymaker,
        topKeeper,
        potmPlayer,
        potmFormula,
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
