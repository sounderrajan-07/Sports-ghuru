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

export type BadmintonPresetKey =
  | 'BWF_3X21'
  | 'BWF_3X15'
  | 'BO5_TO_11'
  | 'ONE_GAME_21'
  | 'CHENNAI_LOCAL_30'
  | 'CUSTOM';

export type BadmintonCategory = 'MS' | 'WS' | 'MD' | 'WD' | 'XD' | 'TEAM_TIE';

export const BWF_3X15_EFFECTIVE_DATE = '2027-01-04';

export interface BadmintonPresetConfig {
  key: BadmintonPresetKey;
  label: string;
  description: string;
  bestOfSets: number;
  pointsPerGame: number;
  minWinMargin: number;
  goldenPointCap: number;
  intervalPoint: number;
  intervalSeconds: number;
  betweenGamesSeconds: number;
  deciderSwitchPoint: number;
  challengesPerMatch: number;
  allowCoachingOnlyInInterval: boolean;
  effectiveNote?: string;
}

export const BADMINTON_PRESETS: Record<Exclude<BadmintonPresetKey, 'CUSTOM'>, BadmintonPresetConfig> = {
  BWF_3X21: {
    key: 'BWF_3X21',
    label: 'BWF 3×21 (Classic)',
    description: 'Best of 3 games to 21, win by 2 from 20-all, cap 30, interval & G3 switch at 11.',
    bestOfSets: 3,
    pointsPerGame: 21,
    minWinMargin: 2,
    goldenPointCap: 30,
    intervalPoint: 11,
    intervalSeconds: 60,
    betweenGamesSeconds: 120,
    deciderSwitchPoint: 11,
    challengesPerMatch: 2,
    allowCoachingOnlyInInterval: true,
    effectiveNote: 'Standard through 3 Jan 2027; approved alternate after.',
  },
  BWF_3X15: {
    key: 'BWF_3X15',
    label: 'BWF 3×15 (2027 Standard)',
    description: 'Best of 3 games to 15, win by 2 from 14-all, cap 21, interval & G3 switch at 8.',
    bestOfSets: 3,
    pointsPerGame: 15,
    minWinMargin: 2,
    goldenPointCap: 21,
    intervalPoint: 8,
    intervalSeconds: 60,
    betweenGamesSeconds: 120,
    deciderSwitchPoint: 8,
    challengesPerMatch: 2,
    allowCoachingOnlyInInterval: true,
    effectiveNote: 'BWF standard effective 4 January 2027.',
  },
  BO5_TO_11: {
    key: 'BO5_TO_11',
    label: 'Best of 5 to 11',
    description: 'Best of 5 fast games to 11, win by 2 from 10-all, cap 15, interval & decider switch at 6.',
    bestOfSets: 5,
    pointsPerGame: 11,
    minWinMargin: 2,
    goldenPointCap: 15,
    intervalPoint: 6,
    intervalSeconds: 60,
    betweenGamesSeconds: 120,
    deciderSwitchPoint: 6,
    challengesPerMatch: 2,
    allowCoachingOnlyInInterval: true,
  },
  ONE_GAME_21: {
    key: 'ONE_GAME_21',
    label: 'Single Game to 21',
    description: '1 game to 21, win by 2, cap 30, interval & switch at 11.',
    bestOfSets: 1,
    pointsPerGame: 21,
    minWinMargin: 2,
    goldenPointCap: 30,
    intervalPoint: 11,
    intervalSeconds: 60,
    betweenGamesSeconds: 0,
    deciderSwitchPoint: 11,
    challengesPerMatch: 1,
    allowCoachingOnlyInInterval: true,
  },
  CHENNAI_LOCAL_30: {
    key: 'CHENNAI_LOCAL_30',
    label: 'Chennai Local 30-Point',
    description: 'Single game to 30 (sudden death, no deuce), switch ends at 15, open coaching.',
    bestOfSets: 1,
    pointsPerGame: 30,
    minWinMargin: 1,
    goldenPointCap: 30,
    intervalPoint: 15,
    intervalSeconds: 60,
    betweenGamesSeconds: 0,
    deciderSwitchPoint: 15,
    challengesPerMatch: 0,
    allowCoachingOnlyInInterval: false,
  },
};

export const BADMINTON_CATEGORIES: Array<{ code: BadmintonCategory; label: string; playersPerSide: number }> = [
  { code: 'MS', label: "Men's Singles", playersPerSide: 1 },
  { code: 'WS', label: "Women's Singles", playersPerSide: 1 },
  { code: 'MD', label: "Men's Doubles", playersPerSide: 2 },
  { code: 'WD', label: "Women's Doubles", playersPerSide: 2 },
  { code: 'XD', label: 'Mixed Doubles', playersPerSide: 2 },
];

export const BADMINTON_FAULT_TYPES = [
  'SERVICE_HEIGHT_FAULT',
  'FOOT_FAULT',
  'WRONG_COURT',
  'SHUTTLE_MISSED',
  'SERVICE_DELAY',
  'RECEIVER_FAULT',
  'NET_TOUCH',
  'INVASION',
  'OBSTRUCTION',
  'DOUBLE_HIT',
  'CARRY_SLING',
  'OUT_OF_BOUNDS',
  'DISTRACTION',
] as const;

export const BADMINTON_RALLY_REASONS = [
  'SMASH_WINNER',
  'NET_KILL',
  'DROP_SHOT',
  'CLEAR',
  'DRIVE',
  'UNFORCED_ERROR_OUT',
  'UNFORCED_ERROR_NET',
  'SERVICE_ERROR',
] as const;

export function getRecommendedBadmintonPreset(matchDate?: Date | string | null): BadmintonPresetKey {
  if (!matchDate) return 'BWF_3X21';
  const iso = typeof matchDate === 'string' ? matchDate.slice(0, 10) : matchDate.toISOString().slice(0, 10);
  return iso >= BWF_3X15_EFFECTIVE_DATE ? 'BWF_3X15' : 'BWF_3X21';
}

function resolveCategory(format: string, rules: Record<string, any>): { category: BadmintonCategory; isDoubles: boolean } {
  const explicit = String(rules.category || '').toUpperCase();
  if (['MS', 'WS', 'MD', 'WD', 'XD'].includes(explicit)) {
    return { category: explicit as BadmintonCategory, isDoubles: explicit.endsWith('D') };
  }
  const f = (format || 'Singles').toLowerCase();
  if (f.includes('mixed') || f.includes('xd')) return { category: 'XD', isDoubles: true };
  if (f.includes('women') && f.includes('double')) return { category: 'WD', isDoubles: true };
  if (f.includes('double') || f.includes('md')) return { category: 'MD', isDoubles: true };
  if (f.includes('women') || f.includes('ws')) return { category: 'WS', isDoubles: false };
  return { category: 'MS', isDoubles: false };
}

function wouldPointWinGame(
  ptsFor: number,
  ptsAgainst: number,
  target: number,
  margin: number,
  cap: number
): boolean {
  const next = ptsFor + 1;
  return (next >= target && next - ptsAgainst >= margin) || next >= cap;
}

export class BadmintonRuleEngine implements SportRuleEngine {
  readonly sport = 'Badminton';
  readonly version = '3.0.0';

  getDefaultRules(
    format: string,
    profileType: RuleProfileType = 'OFFICIAL',
    overrides: Record<string, any> = {}
  ): Record<string, any> {
    const requestedKey = String(overrides.presetKey || '').toUpperCase() as BadmintonPresetKey;
    const presetKey: BadmintonPresetKey =
      requestedKey && requestedKey !== 'CUSTOM' && requestedKey in BADMINTON_PRESETS
        ? requestedKey
        : getRecommendedBadmintonPreset(overrides.scheduledAt || null);
    const basePreset = presetKey !== 'CUSTOM' ? BADMINTON_PRESETS[presetKey] : BADMINTON_PRESETS.BWF_3X21;

    const { category, isDoubles } = resolveCategory(format, overrides);
    const playersPerSide = isDoubles ? 2 : 1;

    return {
      profileType,
      presetKey,
      category,
      isDoubles,
      playersPerSide,
      bestOfSets: basePreset.bestOfSets,
      pointsPerGame: basePreset.pointsPerGame,
      minWinMargin: basePreset.minWinMargin,
      goldenPointCap: basePreset.goldenPointCap,
      intervalPoint: basePreset.intervalPoint,
      intervalSeconds: basePreset.intervalSeconds,
      betweenGamesSeconds: basePreset.betweenGamesSeconds,
      deciderSwitchPoint: basePreset.deciderSwitchPoint,
      challengesPerMatch: basePreset.challengesPerMatch,
      allowCoachingOnlyInInterval: basePreset.allowCoachingOnlyInInterval,
      requireCaptain: false,
      tossChoice: overrides.tossChoice || 'SERVE',
      officials: overrides.officials || {},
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
    const setsToWin = Math.ceil((Number(rules.bestOfSets) || 3) / 2);

    if (event.eventType === 'NEXT_SET') return this.validatePeriodTransition(ctx, event);

    // Terminal actions allowed only while match is not already decided
    const isTerminal = ['RETIREMENT', 'WALKOVER', 'NO_SHOW'].includes(event.eventType);
    if (st.matchEndedBy || st.team1SetsWon >= setsToWin || st.team2SetsWon >= setsToWin) {
      return fail('MATCH_DECIDED', `Badminton match is already won (${st.team1SetsWon}-${st.team2SetsWon}).`);
    }
    if (isTerminal) return ok();

    // Non-scoring administrative/official events allowed during play or intervals
    if (
      [
        'INTERVAL_COMPLETE',
        'CHANGE_ENDS_CONFIRMED',
        'LET',
        'SHUTTLE_CHANGE',
        'MEDICAL_TIMEOUT',
        'SERVICE_ERROR_CORRECTION',
        'CARD',
      ].includes(event.eventType)
    ) {
      return ok();
    }

    if (event.eventType === 'CHALLENGE') {
      const maxCh = Number(rules.challengesPerMatch ?? 2);
      if (maxCh <= 0) {
        return fail('CHALLENGES_DISABLED', 'Instant Review challenges are disabled for this preset.');
      }
      const isT1 = event.teamName === ctx.team1Name;
      const left = isT1 ? st.challengesLeft?.team1 : st.challengesLeft?.team2;
      if (typeof left === 'number' && left <= 0) {
        return fail('NO_CHALLENGES_LEFT', `${event.teamName} has no unsuccessful challenges remaining.`);
      }
      return ok();
    }

    const activeSet = st.sets[st.sets.length - 1];
    if (activeSet.isCompleted) {
      return fail('GAME_COMPLETED', `Game ${activeSet.setNumber} is already finished. Advance to next game.`);
    }

    const p = event.payload || {};
    if ((event.eventType === 'POINT' || event.eventType === 'ACE' || event.eventType === 'WINNER') && p.serverName && st.currentServer) {
      if (p.serverName !== st.currentServer) {
        return fail(
          'INVALID_BADMINTON_SERVER',
          `Invalid server. The current BWF service order requires "${st.currentServer}" to serve (from ${st.serviceCourt}).`
        );
      }
    }
    if ((event.eventType === 'POINT' || event.eventType === 'ACE' || event.eventType === 'WINNER') && p.serviceCourt && p.serviceCourt !== st.serviceCourt) {
      return fail('INVALID_SERVICE_COURT', `Invalid service court. Score requires serving from the ${st.serviceCourt} court.`);
    }

    return ok();
  }

  validatePlayerReplacement(_ctx: MatchEngineContext, _event: ScoringEventInput): RuleValidationResult {
    return fail('BADMINTON_NO_MID_MATCH_SUB', 'Standard BWF Badminton matches do not permit player substitutions.');
  }

  validatePeriodTransition(ctx: MatchEngineContext, _event: ScoringEventInput): RuleValidationResult {
    const st = this.applyScoringAction(ctx, ctx.events, ctx.status).state;
    if (st.matchEndedBy) {
      return fail('MATCH_DECIDED', `Match already ended by ${st.matchEndedBy}.`);
    }
    const activeSet = st.sets[st.sets.length - 1];
    if (!activeSet.isCompleted) {
      return fail('GAME_IN_PROGRESS', `Game ${activeSet.setNumber} (${activeSet.team1Points}-${activeSet.team2Points}) is not yet won.`);
    }
    const rules = this.getRules(ctx);
    const setsToWin = Math.ceil((Number(rules.bestOfSets) || 3) / 2);
    if (st.team1SetsWon >= setsToWin || st.team2SetsWon >= setsToWin) {
      return fail('MATCH_DECIDED', 'Cannot start another game after a side has already won the match.');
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
    const bestOfSets = Math.max(1, Number(rules.bestOfSets) || 3);
    const setsToWin = Math.ceil(bestOfSets / 2);
    const target = Math.max(1, Number(rules.pointsPerGame) || 21);
    const margin = Math.max(1, Number(rules.minWinMargin ?? 2));
    const cap = Math.max(target, Number(rules.goldenPointCap ?? (target === 15 ? 21 : target === 11 ? 15 : 30)));
    const intervalPoint = Math.max(1, Number(rules.intervalPoint ?? (target === 15 ? 8 : target === 11 ? 6 : Math.ceil(target / 2))));
    const deciderSwitchPoint = Math.max(1, Number(rules.deciderSwitchPoint ?? intervalPoint));
    const maxChallenges = Math.max(0, Number(rules.challengesPerMatch ?? 2));

    const activeEvents = events.filter((e) => !e.isReverted).sort((a, b) => a.sequenceNo - b.sequenceNo);

    const t1Players = ctx.team1Lineup.filter((p) => p.lineupStatus !== 'SUBSTITUTE').map((p) => p.playerName);
    const t2Players = ctx.team2Lineup.filter((p) => p.lineupStatus !== 'SUBSTITUTE').map((p) => p.playerName);
    const baseCourts = {
      team1: [t1Players[0] || ctx.team1Name, t1Players[1] || t1Players[0] || ctx.team1Name] as [string, string],
      team2: [t2Players[0] || ctx.team2Name, t2Players[1] || t2Players[0] || ctx.team2Name] as [string, string],
    };

    const courts = {
      team1: [...baseCourts.team1] as [string, string],
      team2: [...baseCourts.team2] as [string, string],
    };

    const sets: Array<{
      setNumber: number;
      team1Points: number;
      team2Points: number;
      isCompleted: boolean;
      intervalTriggered: boolean;
      switchEndsTriggered: boolean;
    }> = [
      {
        setNumber: 1,
        team1Points: 0,
        team2Points: 0,
        isCompleted: false,
        intervalTriggered: false,
        switchEndsTriggered: false,
      },
    ];

    // Respect tossWinner + tossChoice (SERVE / RECEIVE)
    const tossWinnerIsT2 = ctx.tossWinner === ctx.team2Name;
    const tossChoice = String(rules.tossChoice || 'SERVE').toUpperCase();
    let servingTeam: string;
    if (tossChoice === 'RECEIVE') {
      servingTeam = tossWinnerIsT2 ? ctx.team1Name : ctx.team2Name;
    } else {
      servingTeam = tossWinnerIsT2 ? ctx.team2Name : ctx.team1Name;
    }
    let serviceCourt: 'EVEN_RIGHT' | 'ODD_LEFT' = 'EVEN_RIGHT';
    let currentServer = servingTeam === ctx.team1Name ? courts.team1[0] : courts.team2[0];
    let currentReceiver = servingTeam === ctx.team1Name ? courts.team2[0] : courts.team1[0];

    const challengesLeft = { team1: maxChallenges, team2: maxChallenges };
    const challengeHistory: Array<{
      teamName: string;
      setNumber: number;
      scoreAtCall: string;
      outcome: 'SUCCESSFUL' | 'UNSUCCESSFUL' | 'REPLAY';
      callType: string;
    }> = [];
    const cards: Array<{
      teamName: string;
      playerName: string;
      card: 'YELLOW' | 'RED' | 'BLACK';
      reason: string;
      setNumber: number;
    }> = [];
    const serviceHistory: Array<{ setNumber: number; score: string; server: string; court: string; winner: string }> = [];

    let intervalActive = false;
    let changeEndsPrompt: string | null = null;
    let shuttleChanges = 0;
    let letsCount = 0;
    let medicalTimeouts = { team1: 0, team2: 0 };
    let matchEndedBy: 'NORMAL' | 'RETIREMENT' | 'WALKOVER' | 'NO_SHOW' | 'DISQUALIFICATION' | null = null;
    let terminalWinner: string | null = null;

    // Streaks, comebacks & rally duration tracking
    let curStreakTeam = '';
    let curStreakLen = 0;
    const longestStreak = { team1: 0, team2: 0 };
    const totalPointsWon = { team1: 0, team2: 0 };
    const matchPointsSaved = { team1: 0, team2: 0 };
    const rallyDurationsMs: number[] = [];
    let lastWonFirstGame: string | null = null;
    let serviceCorrections = 0;

    const playerStats: Record<string, Record<string, any>> = {};
    const ensureP = (name?: string | null) => {
      if (!name || name === ctx.team1Name || name === ctx.team2Name) return null;
      if (!playerStats[name]) {
        playerStats[name] = {
          pointsWon: 0,
          aces: 0,
          smashWinners: 0,
          netWinners: 0,
          drops: 0,
          unforcedErrors: 0,
          yellowCards: 0,
          redCards: 0,
          blackCards: 0,
        };
      }
      return playerStats[name];
    };

    const getSetsWon = () => {
      let w1 = 0;
      let w2 = 0;
      for (const s of sets) {
        if (s.isCompleted) {
          if (s.team1Points > s.team2Points) w1 += 1;
          else if (s.team2Points > s.team1Points) w2 += 1;
        }
      }
      return { w1, w2 };
    };

    const awardRallyPoint = (winningSide: string, actorName?: string | null, evType?: string, payload: Record<string, any> = {}) => {
      const curSet = sets[sets.length - 1];
      const { w1, w2 } = getSetsWon();

      // Detect if the opposing side was holding match point before this rally
      const t1OnMP = w1 + 1 >= setsToWin && wouldPointWinGame(curSet.team1Points, curSet.team2Points, target, margin, cap);
      const t2OnMP = w2 + 1 >= setsToWin && wouldPointWinGame(curSet.team2Points, curSet.team1Points, target, margin, cap);

      const isT1Win = winningSide === ctx.team1Name;
      if (isT1Win) {
        curSet.team1Points += 1;
        totalPointsWon.team1 += 1;
        if (t2OnMP) matchPointsSaved.team1 += 1;
      } else if (winningSide === ctx.team2Name) {
        curSet.team2Points += 1;
        totalPointsWon.team2 += 1;
        if (t1OnMP) matchPointsSaved.team2 += 1;
      }

      if (curStreakTeam === winningSide) {
        curStreakLen += 1;
      } else {
        curStreakTeam = winningSide;
        curStreakLen = 1;
      }
      if (isT1Win) longestStreak.team1 = Math.max(longestStreak.team1, curStreakLen);
      else longestStreak.team2 = Math.max(longestStreak.team2, curStreakLen);

      if (typeof payload.rallyDurationMs === 'number' && payload.rallyDurationMs > 0) {
        rallyDurationsMs.push(payload.rallyDurationMs);
      }

      const winScore = isT1Win ? curSet.team1Points : curSet.team2Points;
      const winKey = isT1Win ? 'team1' : 'team2';
      const loseKey = isT1Win ? 'team2' : 'team1';

      serviceHistory.push({
        setNumber: curSet.setNumber,
        score: `${curSet.team1Points}-${curSet.team2Points}`,
        server: currentServer,
        court: serviceCourt,
        winner: winningSide,
      });

      if (winningSide === servingTeam) {
        // Serving side won rally: players on serving side swap left/right courts!
        const [r, l] = courts[winKey];
        courts[winKey] = [l, r];
      } else if (winningSide) {
        servingTeam = winningSide;
      }

      serviceCourt = winScore % 2 === 0 ? 'EVEN_RIGHT' : 'ODD_LEFT';
      const idx = winScore % 2 === 0 ? 0 : 1;
      currentServer = courts[winKey][idx];
      currentReceiver = courts[loseKey][idx];

      // Only record reason-based stats when scorer explicitly tagged them (never fake)
      const reason = String(payload.reason || payload.shotType || '').toUpperCase();
      const ps = ensureP(actorName);
      if (ps) {
        if (evType === 'FAULT' || reason.startsWith('UNFORCED_ERROR')) {
          if (reason.startsWith('UNFORCED_ERROR')) ps.unforcedErrors += 1;
        } else {
          ps.pointsWon += 1;
          if (evType === 'ACE' || payload.isAce) ps.aces += 1;
          if (reason.includes('SMASH') || evType === 'SMASH_WINNER') ps.smashWinners += 1;
          if (reason.includes('NET_KILL') || reason === 'NET_WINNER') ps.netWinners += 1;
          if (reason.includes('DROP')) ps.drops += 1;
        }
      }

      // Check mid-game interval & deciding-game change of ends
      const maxPts = Math.max(curSet.team1Points, curSet.team2Points);
      const diff = Math.abs(curSet.team1Points - curSet.team2Points);
      const isDeciderGame = bestOfSets > 1 && curSet.setNumber === bestOfSets;

      if (!curSet.intervalTriggered && maxPts >= intervalPoint && maxPts < target) {
        curSet.intervalTriggered = true;
        intervalActive = true;
        if (isDeciderGame && !curSet.switchEndsTriggered && maxPts >= deciderSwitchPoint) {
          curSet.switchEndsTriggered = true;
          changeEndsPrompt = `Decider Game ${curSet.setNumber} reached ${deciderSwitchPoint}: Change ends & 60s interval.`;
        }
      } else if (isDeciderGame && !curSet.switchEndsTriggered && maxPts >= deciderSwitchPoint && maxPts < target) {
        curSet.switchEndsTriggered = true;
        changeEndsPrompt = `Decider Game ${curSet.setNumber} reached ${deciderSwitchPoint}: Change ends.`;
      }

      if ((maxPts >= target && diff >= margin) || maxPts >= cap) {
        curSet.isCompleted = true;
        intervalActive = true;
        if (curSet.setNumber === 1) {
          lastWonFirstGame = curSet.team1Points > curSet.team2Points ? ctx.team1Name : ctx.team2Name;
        }
        const post = getSetsWon();
        if (post.w1 < setsToWin && post.w2 < setsToWin) {
          changeEndsPrompt = `Game ${curSet.setNumber} complete: Change ends & 120s interval before Game ${curSet.setNumber + 1}.`;
        } else {
          changeEndsPrompt = null;
          intervalActive = false;
        }
      }
    };

    for (const ev of activeEvents) {
      const p = parseEventPayload(ev.payloadJson);
      const curSet = sets[sets.length - 1];

      if (ev.eventType === 'INTERVAL_COMPLETE') {
        intervalActive = false;
        continue;
      }
      if (ev.eventType === 'CHANGE_ENDS_CONFIRMED') {
        changeEndsPrompt = null;
        continue;
      }
      if (ev.eventType === 'SHUTTLE_CHANGE') {
        shuttleChanges += 1;
        continue;
      }
      if (ev.eventType === 'LET') {
        letsCount += 1;
        continue;
      }
      if (ev.eventType === 'MEDICAL_TIMEOUT') {
        if (ev.teamName === ctx.team1Name) medicalTimeouts.team1 += 1;
        else medicalTimeouts.team2 += 1;
        continue;
      }
      if (ev.eventType === 'SERVICE_ERROR_CORRECTION') {
        serviceCorrections += 1;
        if (p.swapTeam === ctx.team1Name) courts.team1 = [courts.team1[1], courts.team1[0]];
        if (p.swapTeam === ctx.team2Name) courts.team2 = [courts.team2[1], courts.team2[0]];
        if (p.overrideServingTeam) servingTeam = p.overrideServingTeam;
        const winKey = servingTeam === ctx.team1Name ? 'team1' : 'team2';
        const loseKey = servingTeam === ctx.team1Name ? 'team2' : 'team1';
        const srvScore = winKey === 'team1' ? curSet.team1Points : curSet.team2Points;
        serviceCourt = srvScore % 2 === 0 ? 'EVEN_RIGHT' : 'ODD_LEFT';
        const idx = srvScore % 2 === 0 ? 0 : 1;
        currentServer = courts[winKey][idx];
        currentReceiver = courts[loseKey][idx];
        continue;
      }

      if (ev.eventType === 'RETIREMENT' || ev.eventType === 'WALKOVER' || ev.eventType === 'NO_SHOW') {
        const concedingSide = ev.teamName;
        terminalWinner = concedingSide === ctx.team1Name ? ctx.team2Name : ctx.team1Name;
        matchEndedBy = ev.eventType;
        intervalActive = false;
        changeEndsPrompt = null;
        continue;
      }

      if (ev.eventType === 'CARD') {
        const cardType = String(p.cardType || p.card || 'YELLOW').toUpperCase() as 'YELLOW' | 'RED' | 'BLACK';
        const targetSide = ev.teamName || ctx.team1Name;
        const playerName = ev.actorName || targetSide;
        cards.push({
          teamName: targetSide,
          playerName,
          card: cardType,
          reason: p.reason || cardType,
          setNumber: curSet.setNumber,
        });
        const ps = ensureP(ev.actorName);
        if (ps) {
          if (cardType === 'YELLOW') ps.yellowCards += 1;
          else if (cardType === 'RED') ps.redCards += 1;
          else if (cardType === 'BLACK') ps.blackCards += 1;
        }
        if (cardType === 'RED') {
          const opp = targetSide === ctx.team1Name ? ctx.team2Name : ctx.team1Name;
          awardRallyPoint(opp, opp, 'RED_CARD_POINT', {});
        } else if (cardType === 'BLACK') {
          terminalWinner = targetSide === ctx.team1Name ? ctx.team2Name : ctx.team1Name;
          matchEndedBy = 'DISQUALIFICATION';
          intervalActive = false;
          changeEndsPrompt = null;
        }
        continue;
      }

      if (ev.eventType === 'CHALLENGE') {
        const isT1 = ev.teamName === ctx.team1Name;
        const outcome = String(p.outcome || 'REPLAY').toUpperCase() as 'SUCCESSFUL' | 'UNSUCCESSFUL' | 'REPLAY';
        const callType = String(p.callType || 'IN_OUT').toUpperCase();
        challengeHistory.push({
          teamName: ev.teamName || ctx.team1Name,
          setNumber: curSet.setNumber,
          scoreAtCall: `${curSet.team1Points}-${curSet.team2Points}`,
          outcome,
          callType,
        });
        if (outcome === 'UNSUCCESSFUL') {
          if (isT1) challengesLeft.team1 = Math.max(0, challengesLeft.team1 - 1);
          else challengesLeft.team2 = Math.max(0, challengesLeft.team2 - 1);
        } else if (outcome === 'SUCCESSFUL') {
          // Called IN shown OUT: challenger wins the rally & retains challenge
          awardRallyPoint(ev.teamName || ctx.team1Name, ev.actorName || ev.teamName, 'POINT', { reason: 'CHALLENGE_WIN' });
        }
        // REPLAY (called OUT shown IN): challenge retained, rally replayed
        continue;
      }

      if (ev.eventType === 'NEXT_SET') {
        curSet.isCompleted = true;
        const lastWinner = curSet.team1Points > curSet.team2Points ? ctx.team1Name : ctx.team2Name;
        servingTeam = lastWinner;
        // Reset court sides to starting order for new game
        courts.team1 = [...baseCourts.team1] as [string, string];
        courts.team2 = [...baseCourts.team2] as [string, string];
        serviceCourt = 'EVEN_RIGHT';
        currentServer = servingTeam === ctx.team1Name ? courts.team1[0] : courts.team2[0];
        currentReceiver = servingTeam === ctx.team1Name ? courts.team2[0] : courts.team1[0];
        intervalActive = false;
        changeEndsPrompt = null;
        sets.push({
          setNumber: sets.length + 1,
          team1Points: 0,
          team2Points: 0,
          isCompleted: false,
          intervalTriggered: false,
          switchEndsTriggered: false,
        });
        continue;
      }

      if (ev.eventType === 'POINT' || ev.eventType === 'ACE' || ev.eventType === 'WINNER' || ev.eventType === 'SMASH_WINNER' || ev.eventType === 'FAULT') {
        const winningSide = ev.eventType === 'FAULT'
          ? (ev.teamName === ctx.team1Name ? ctx.team2Name : ctx.team1Name)
          : (ev.teamName || ctx.team1Name);
        awardRallyPoint(winningSide, ev.actorName, ev.eventType, p);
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
    let winnerName: string | null = terminalWinner;
    let resultSummary = `Game ${activeSet.setNumber}: ${summary}`;
    const isMatchOver = Boolean(matchEndedBy) || targetStatus === 'COMPLETED' || team1SetsWon >= setsToWin || team2SetsWon >= setsToWin;

    if (matchEndedBy && terminalWinner) {
      const label =
        matchEndedBy === 'RETIREMENT' ? 'by retirement'
        : matchEndedBy === 'WALKOVER' ? 'by walkover'
        : matchEndedBy === 'NO_SHOW' ? 'by opponent no-show'
        : 'by disqualification';
      resultSummary = `${terminalWinner} won ${label} (${summary})`;
    } else if (isMatchOver) {
      if (team1SetsWon > team2SetsWon) {
        winnerName = ctx.team1Name;
        resultSummary = `${ctx.team1Name} won ${team1SetsWon}-${team2SetsWon} (${summary})`;
        if (!matchEndedBy) matchEndedBy = 'NORMAL';
      } else if (team2SetsWon > team1SetsWon) {
        winnerName = ctx.team2Name;
        resultSummary = `${ctx.team2Name} won ${team2SetsWon}-${team1SetsWon} (${summary})`;
        if (!matchEndedBy) matchEndedBy = 'NORMAL';
      }
    }

    // Compute Game Point / Match Point indicators
    let gamePointTeam: string | null = null;
    let matchPointTeam: string | null = null;
    if (!isMatchOver && !activeSet.isCompleted) {
      const t1GP = wouldPointWinGame(activeSet.team1Points, activeSet.team2Points, target, margin, cap);
      const t2GP = wouldPointWinGame(activeSet.team2Points, activeSet.team1Points, target, margin, cap);
      if (t1GP) gamePointTeam = ctx.team1Name;
      else if (t2GP) gamePointTeam = ctx.team2Name;
      if (t1GP && team1SetsWon + 1 >= setsToWin) matchPointTeam = ctx.team1Name;
      else if (t2GP && team2SetsWon + 1 >= setsToWin) matchPointTeam = ctx.team2Name;
    }

    // Milestones (only real, verifiable triggers)
    const milestones: Array<{ code: string; label: string; teamName: string; detail: string }> = [];
    if (winnerName && matchEndedBy === 'NORMAL') {
      const winKey = winnerName === ctx.team1Name ? 'team1' : 'team2';
      const winSets = winKey === 'team1' ? team1SetsWon : team2SetsWon;
      const loseSets = winKey === 'team1' ? team2SetsWon : team1SetsWon;
      if (bestOfSets >= 3 && loseSets === 0 && winSets === setsToWin) {
        milestones.push({
          code: 'STRAIGHT_GAMES_WIN',
          label: 'Straight-Games Win',
          teamName: winnerName,
          detail: `${winSets}-0 (${summary})`,
        });
      }
      if (matchPointsSaved[winKey] > 0 || (lastWonFirstGame && lastWonFirstGame !== winnerName)) {
        milestones.push({
          code: 'COMEBACK_WIN',
          label: 'Comeback King/Queen',
          teamName: winnerName,
          detail: matchPointsSaved[winKey] > 0
            ? `Saved ${matchPointsSaved[winKey]} match point(s)`
            : 'Won after dropping Game 1',
        });
      }
      if (bestOfSets >= 3 && sets.length === bestOfSets) {
        milestones.push({
          code: 'DECIDER_SPECIALIST',
          label: 'Decider Specialist',
          teamName: winnerName,
          detail: `Won final Game ${bestOfSets} (${activeSet.team1Points}-${activeSet.team2Points})`,
        });
      }
      const s1 = Number(rules.team1Seed || 0);
      const s2 = Number(rules.team2Seed || 0);
      if (s1 > 0 && s2 > 0) {
        if ((winKey === 'team1' && s1 > s2) || (winKey === 'team2' && s2 > s1)) {
          milestones.push({
            code: 'GIANT_KILLER',
            label: 'Giant Killer',
            teamName: winnerName,
            detail: `Seed #${winKey === 'team1' ? s1 : s2} upset Seed #${winKey === 'team1' ? s2 : s1}`,
          });
        }
      }
    }

    const avgRallySeconds = rallyDurationsMs.length > 0
      ? Number((rallyDurationsMs.reduce((a, b) => a + b, 0) / rallyDurationsMs.length / 1000).toFixed(1))
      : null;

    return {
      team1ScoreDisplay: `${activeSet.team1Points} (Games: ${team1SetsWon})`,
      team2ScoreDisplay: `${activeSet.team2Points} (Games: ${team2SetsWon})`,
      winnerName,
      resultSummary,
      playerStats,
      teamStats: {
        team1: {
          gamesWon: team1SetsWon,
          points: activeSet.team1Points,
          totalPointsWon: totalPointsWon.team1,
          longestStreak: longestStreak.team1,
          matchPointsSaved: matchPointsSaved.team1,
          challengesLeft: challengesLeft.team1,
        },
        team2: {
          gamesWon: team2SetsWon,
          points: activeSet.team2Points,
          totalPointsWon: totalPointsWon.team2,
          longestStreak: longestStreak.team2,
          matchPointsSaved: matchPointsSaved.team2,
          challengesLeft: challengesLeft.team2,
        },
      },
      state: {
        sport: 'Badminton',
        presetKey: rules.presetKey,
        category: rules.category,
        isDoubles: Boolean(rules.isDoubles),
        bestOfSets,
        pointsPerGame: target,
        goldenPointCap: cap,
        intervalPoint,
        deciderSwitchPoint,
        servingTeam,
        currentServer,
        currentReceiver,
        serviceCourt,
        courts,
        currentSetNumber: activeSet.setNumber,
        sets,
        team1SetsWon,
        team2SetsWon,
        intervalActive,
        changeEndsPrompt,
        gamePointTeam,
        matchPointTeam,
        challengesLeft,
        challengeHistory,
        cards,
        shuttleChanges,
        letsCount,
        medicalTimeouts,
        serviceCorrections,
        serviceHistory: serviceHistory.slice(-40),
        longestStreak,
        totalPointsWon,
        matchPointsSaved,
        avgRallySeconds,
        matchEndedBy,
        milestones,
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

// ---------- Phase 5 Pure Helpers: Team Ties, Category Rankings & Rest-Time Warnings ----------

export interface TeamTieRubber {
  order: number;
  category: Exclude<BadmintonCategory, 'TEAM_TIE'>;
  team1Entry: string;
  team2Entry: string;
  winnerSide?: 'TEAM1' | 'TEAM2' | null;
  status?: 'SCHEDULED' | 'LIVE' | 'COMPLETED' | 'WALKOVER' | 'RETIREMENT' | 'SKIPPED_DEAD_RUBBER';
}

export function computeBadmintonTeamTie(
  rubbers: TeamTieRubber[],
  options: { playDeadRubbers?: boolean; defaultOrder?: Array<Exclude<BadmintonCategory, 'TEAM_TIE'>> } = {}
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

export interface BadmintonRankingEntry {
  playerId: string;
  playerName: string;
  category: Exclude<BadmintonCategory, 'TEAM_TIE'>;
  points: number;
  ageDays?: number;
}

export function computeBadmintonRankings(
  entries: BadmintonRankingEntry[],
  options: { decayPerYear?: number } = {}
) {
  const decay = Math.min(0.9, Math.max(0, Number(options.decayPerYear ?? 0)));
  const totals = new Map<string, { playerId: string; playerName: string; category: string; points: number }>();

  for (const e of entries) {
    const years = Math.max(0, (e.ageDays || 0) / 365);
    const effectivePts = decay > 0 ? e.points * Math.pow(1 - decay, years) : e.points;
    const key = `${e.category}::${e.playerId}`;
    const existing = totals.get(key) || {
      playerId: e.playerId,
      playerName: e.playerName,
      category: e.category,
      points: 0,
    };
    existing.points = Number((existing.points + effectivePts).toFixed(2));
    totals.set(key, existing);
  }

  return Array.from(totals.values())
    .sort((a, b) => b.points - a.points || a.playerName.localeCompare(b.playerName))
    .map((row, idx) => ({ ...row, rank: idx + 1, seed: idx + 1 }));
}

export interface ScheduledCourtMatch {
  matchId: string;
  court: string;
  startTimeIso: string;
  estimatedMinutes?: number;
  playerNames: string[];
}

export function detectRestTimeWarnings(
  schedule: ScheduledCourtMatch[],
  minRestMinutes = 30
): Array<{ playerName: string; prevMatchId: string; nextMatchId: string; gapMinutes: number }> {
  const byPlayer = new Map<string, Array<{ matchId: string; startMs: number; endMs: number }>>();
  for (const m of schedule) {
    const startMs = new Date(m.startTimeIso).getTime();
    if (!Number.isFinite(startMs)) continue;
    const endMs = startMs + (m.estimatedMinutes ?? 40) * 60_000;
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
      const prev = list[i - 1];
      const next = list[i];
      const gapMinutes = Math.round((next.startMs - prev.endMs) / 60_000);
      if (gapMinutes < minRestMinutes) {
        warnings.push({ playerName, prevMatchId: prev.matchId, nextMatchId: next.matchId, gapMinutes });
      }
    }
  }
  return warnings;
}
