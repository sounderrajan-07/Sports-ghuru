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

const TENNIS_LABELS = ['0', '15', '30', '40'];

export type TennisPresetKey =
  | 'ITF_BO3'
  | 'GRAND_SLAM_BO5'
  | 'TOUR_DOUBLES'
  | 'YOUTH_SHORT'
  | 'CHENNAI_LOCAL_PRO8'
  | 'TEAM_TIE'
  | 'CUSTOM';

export type TennisFinalSetMode = 'TB7' | 'TB10' | 'ADVANTAGE_SET' | 'MATCH_TB10_DECIDER';
export type TennisCategory = 'MS' | 'WS' | 'MD' | 'WD' | 'XD' | 'TEAM_TIE';

export interface TennisPresetConfig {
  key: TennisPresetKey;
  label: string;
  description: string;
  bestOfSets: number;
  gamesToWinSet: number;
  tiebreakAt: number;
  tiebreakTarget: number;
  finalSetMode: TennisFinalSetMode;
  noAd: boolean;
  serveClockSeconds: number;
  changeoverSeconds: number;
  setBreakSeconds: number;
  challengesPerSet: number;
  elcMode: boolean;
  ballChangeFirst: number;
  ballChangeEvery: number;
  ballCategory?: 'YELLOW' | 'GREEN' | 'ORANGE' | 'RED';
}

export const TENNIS_PRESETS: Record<Exclude<TennisPresetKey, 'CUSTOM'>, TennisPresetConfig> = {
  ITF_BO3: {
    key: 'ITF_BO3',
    label: 'ITF Best of 3',
    description: 'Best of 3 sets to 6, 7-pt tiebreak at 6-6, standard Deuce/AD, 25s serve clock.',
    bestOfSets: 3,
    gamesToWinSet: 6,
    tiebreakAt: 6,
    tiebreakTarget: 7,
    finalSetMode: 'TB7',
    noAd: false,
    serveClockSeconds: 25,
    changeoverSeconds: 90,
    setBreakSeconds: 120,
    challengesPerSet: 3,
    elcMode: false,
    ballChangeFirst: 7,
    ballChangeEvery: 9,
  },
  GRAND_SLAM_BO5: {
    key: 'GRAND_SLAM_BO5',
    label: 'Grand Slam Best of 5',
    description: 'Best of 5 sets to 6, 10-pt final-set tiebreak at 6-6, standard Deuce/AD.',
    bestOfSets: 5,
    gamesToWinSet: 6,
    tiebreakAt: 6,
    tiebreakTarget: 7,
    finalSetMode: 'TB10',
    noAd: false,
    serveClockSeconds: 25,
    changeoverSeconds: 90,
    setBreakSeconds: 120,
    challengesPerSet: 3,
    elcMode: false,
    ballChangeFirst: 7,
    ballChangeEvery: 9,
  },
  TOUR_DOUBLES: {
    key: 'TOUR_DOUBLES',
    label: 'Tour Doubles (No-Ad + Match TB)',
    description: 'Best of 3 with No-Ad deciding point and 10-pt Match Tiebreak replacing Set 3.',
    bestOfSets: 3,
    gamesToWinSet: 6,
    tiebreakAt: 6,
    tiebreakTarget: 7,
    finalSetMode: 'MATCH_TB10_DECIDER',
    noAd: true,
    serveClockSeconds: 25,
    changeoverSeconds: 90,
    setBreakSeconds: 120,
    challengesPerSet: 3,
    elcMode: false,
    ballChangeFirst: 7,
    ballChangeEvery: 9,
  },
  YOUTH_SHORT: {
    key: 'YOUTH_SHORT',
    label: 'Youth Short Sets',
    description: 'Short sets to 4, 7-pt TB at 4-4, No-Ad, 10-pt Match TB decider (Green/Orange/Red ball).',
    bestOfSets: 3,
    gamesToWinSet: 4,
    tiebreakAt: 4,
    tiebreakTarget: 7,
    finalSetMode: 'MATCH_TB10_DECIDER',
    noAd: true,
    serveClockSeconds: 25,
    changeoverSeconds: 90,
    setBreakSeconds: 120,
    challengesPerSet: 0,
    elcMode: false,
    ballChangeFirst: 0,
    ballChangeEvery: 0,
    ballCategory: 'GREEN',
  },
  CHENNAI_LOCAL_PRO8: {
    key: 'CHENNAI_LOCAL_PRO8',
    label: 'Chennai Local Pro-Set to 8',
    description: 'Single pro-set to 8 games, 7-pt TB at 8-8, No-Ad deciding point.',
    bestOfSets: 1,
    gamesToWinSet: 8,
    tiebreakAt: 8,
    tiebreakTarget: 7,
    finalSetMode: 'TB7',
    noAd: true,
    serveClockSeconds: 25,
    changeoverSeconds: 90,
    setBreakSeconds: 0,
    challengesPerSet: 0,
    elcMode: false,
    ballChangeFirst: 0,
    ballChangeEvery: 0,
  },
  TEAM_TIE: {
    key: 'TEAM_TIE',
    label: 'Team Tie (Davis / BJK Style)',
    description: 'Best of 3 rubber inside a configurable multi-match team tie.',
    bestOfSets: 3,
    gamesToWinSet: 6,
    tiebreakAt: 6,
    tiebreakTarget: 7,
    finalSetMode: 'TB7',
    noAd: false,
    serveClockSeconds: 25,
    changeoverSeconds: 90,
    setBreakSeconds: 120,
    challengesPerSet: 3,
    elcMode: false,
    ballChangeFirst: 7,
    ballChangeEvery: 9,
  },
};

export const TENNIS_CODE_REASONS = [
  'RACQUET_ABUSE',
  'BALL_ABUSE',
  'AUDIBLE_OBSCENITY',
  'VERBAL_ABUSE',
  'PHYSICAL_ABUSE',
  'COACHING',
  'DELAY',
  'UNSPORTSMANLIKE_CONDUCT',
] as const;

export const TENNIS_SHOT_REASONS = [
  'ACE',
  'SERVICE_WINNER',
  'FOREHAND_WINNER',
  'BACKHAND_WINNER',
  'VOLLEY_WINNER',
  'DROP_SHOT',
  'FORCED_ERROR',
  'UNFORCED_ERROR',
] as const;

function resolveTennisCategory(format: string, rules: Record<string, any>): { category: TennisCategory; isDoubles: boolean } {
  const explicit = String(rules.category || '').toUpperCase();
  if (['MS', 'WS', 'MD', 'WD', 'XD'].includes(explicit)) {
    return { category: explicit as TennisCategory, isDoubles: explicit.endsWith('D') };
  }
  const f = (format || 'Singles').toLowerCase();
  if (f.includes('mixed') || f.includes('xd')) return { category: 'XD', isDoubles: true };
  if (f.includes('women') && f.includes('double')) return { category: 'WD', isDoubles: true };
  if (f.includes('double') || f.includes('md')) return { category: 'MD', isDoubles: true };
  if (f.includes('women') || f.includes('ws')) return { category: 'WS', isDoubles: false };
  return { category: 'MS', isDoubles: false };
}

function wouldPointWinGame(gpFor: number, gpAgainst: number, noAd: boolean): boolean {
  if (noAd && gpFor === 3 && gpAgainst === 3) return true;
  return gpFor + 1 >= 4 && gpFor + 1 - gpAgainst >= 2;
}

function wouldGameWinSet(
  gFor: number,
  gAgainst: number,
  gamesToWinSet: number,
  tiebreakAt: number,
  isAdvantageSet: boolean
): boolean {
  const next = gFor + 1;
  if (isAdvantageSet) return next >= gamesToWinSet && next - gAgainst >= 2;
  if (next === tiebreakAt && gAgainst === tiebreakAt) return false; // enters tiebreak
  return next >= gamesToWinSet && next - gAgainst >= 2;
}

export class TennisRuleEngine implements SportRuleEngine {
  readonly sport = 'Tennis';
  readonly version = '3.0.0';

  getDefaultRules(
    format: string,
    profileType: RuleProfileType = 'OFFICIAL',
    overrides: Record<string, any> = {}
  ): Record<string, any> {
    const f = (format || 'Singles').toLowerCase();
    const requestedKey = String(overrides.presetKey || '').toUpperCase() as TennisPresetKey;
    const presetKey: Exclude<TennisPresetKey, 'CUSTOM'> =
      requestedKey && requestedKey !== 'CUSTOM' && requestedKey in TENNIS_PRESETS
        ? requestedKey
        : f.includes('5')
        ? 'GRAND_SLAM_BO5'
        : f.includes('short') || f.includes('fast4')
        ? 'YOUTH_SHORT'
        : 'ITF_BO3';
    const preset = TENNIS_PRESETS[presetKey];
    const { category, isDoubles } = resolveTennisCategory(format, overrides);
    const playersPerSide = isDoubles ? 2 : 1;

    return {
      profileType,
      presetKey,
      category,
      isDoubles,
      playersPerSide,
      bestOfSets: preset.bestOfSets,
      gamesToWinSet: f.includes('fast4') ? 4 : preset.gamesToWinSet,
      tiebreakAt: f.includes('fast4') ? 3 : preset.tiebreakAt,
      tiebreakTarget: preset.tiebreakTarget,
      finalSetMode: preset.finalSetMode,
      noAd: f.includes('no-ad') || f.includes('fast4') || preset.noAd,
      serveClockSeconds: preset.serveClockSeconds,
      changeoverSeconds: preset.changeoverSeconds,
      setBreakSeconds: preset.setBreakSeconds,
      challengesPerSet: preset.challengesPerSet,
      elcMode: preset.elcMode,
      ballChangeFirst: preset.ballChangeFirst,
      ballChangeEvery: preset.ballChangeEvery,
      surface: overrides.surface || 'HARD',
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
    const setsToWin = Math.ceil((Number(rules.bestOfSets) || 3) / 2);

    if (st.matchWinner || st.team1SetsWon >= setsToWin || st.team2SetsWon >= setsToWin) {
      return fail('MATCH_DECIDED', 'Tennis match has already concluded.');
    }

    if (event.eventType === 'RESUME_PLAY') return ok();
    if (st.isSuspended && ['POINT', 'ACE', 'FIRST_SERVE_FAULT', 'DOUBLE_FAULT', 'WINNER'].includes(event.eventType)) {
      return fail('MATCH_SUSPENDED', `Play is suspended (${st.suspensionReason || 'weather'}). Resume play first.`);
    }

    if (event.eventType === 'CHALLENGE') {
      if (rules.elcMode) {
        return fail('ELC_MODE_ACTIVE', 'Electronic Line Calling (ELC) is active — player challenges are disabled.');
      }
      const maxCh = Number(rules.challengesPerSet ?? 3);
      if (maxCh <= 0) {
        return fail('CHALLENGES_DISABLED', 'Challenges are disabled for this preset.');
      }
      const left = event.teamName === ctx.team1Name ? st.challengesLeft?.team1 : st.challengesLeft?.team2;
      if (typeof left === 'number' && left <= 0) {
        return fail('NO_CHALLENGES_LEFT', `${event.teamName} has no challenges remaining this set.`);
      }
      return ok();
    }

    const p = event.payload || {};
    if (
      ['POINT', 'ACE', 'FIRST_SERVE_FAULT', 'DOUBLE_FAULT', 'WINNER'].includes(event.eventType) &&
      p.serverName &&
      st.currentServer &&
      p.serverName !== st.currentServer
    ) {
      return fail(
        'INVALID_TENNIS_SERVER',
        `Invalid service order. "${st.currentServer}" is scheduled to serve this point/game, not "${p.serverName}".`
      );
    }
    return ok();
  }

  validatePlayerReplacement(_ctx: MatchEngineContext, _event: ScoringEventInput): RuleValidationResult {
    return fail('TENNIS_NO_SUBSTITUTION', 'Tennis does not permit mid-match player substitutions.');
  }

  validatePeriodTransition(_ctx: MatchEngineContext, _event: ScoringEventInput): RuleValidationResult {
    return ok();
  }

  validateMatchCompletion(ctx: MatchEngineContext): RuleValidationResult {
    const st = this.applyScoringAction(ctx, ctx.events, ctx.status).state;
    if (st.matchWinner) return ok();
    if (st.isInTiebreak || st.gamePoints1 > 0 || st.gamePoints2 > 0) {
      return fail(
        'GAME_OR_TIEBREAK_IN_PROGRESS',
        'Cannot arbitrarily complete Tennis match while a game or tiebreak is currently in progress.'
      );
    }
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
    const gamesToWinSet = Math.max(1, Number(rules.gamesToWinSet) || 6);
    const tiebreakAt = Math.max(1, Number(rules.tiebreakAt) || 6);
    const defaultTbTarget = Math.max(1, Number(rules.tiebreakTarget) || 7);
    const finalSetMode = String(rules.finalSetMode || 'TB7').toUpperCase() as TennisFinalSetMode;
    const noAd = Boolean(rules.noAd);
    const maxChallengesPerSet = Math.max(0, Number(rules.challengesPerSet ?? 3));
    const ballChangeFirst = Math.max(0, Number(rules.ballChangeFirst ?? 0));
    const ballChangeEvery = Math.max(0, Number(rules.ballChangeEvery ?? 0));

    const activeEvents = events.filter((e) => !e.isReverted).sort((a, b) => a.sequenceNo - b.sequenceNo);

    const t1Names = ctx.team1Lineup.filter((p) => p.lineupStatus !== 'SUBSTITUTE').map((p) => p.playerName);
    const t2Names = ctx.team2Lineup.filter((p) => p.lineupStatus !== 'SUBSTITUTE').map((p) => p.playerName);

    const tossWinnerIsT2 = ctx.tossWinner === ctx.team2Name;
    const tossChoice = String(rules.tossChoice || 'SERVE').toUpperCase();
    const t1ServesFirst = tossChoice === 'RECEIVE' ? tossWinnerIsT2 : !tossWinnerIsT2;

    const serveRotation = t1Names.length === 2 && t2Names.length === 2
      ? (t1ServesFirst
          ? [t1Names[0], t2Names[0], t1Names[1], t2Names[1]]
          : [t2Names[0], t1Names[0], t2Names[1], t1Names[1]])
      : (t1ServesFirst
          ? [t1Names[0] || ctx.team1Name, t2Names[0] || ctx.team2Name]
          : [t2Names[0] || ctx.team2Name, t1Names[0] || ctx.team1Name]);

    const isServerTeam1 = (serverName: string) =>
      t1Names.includes(serverName) || serverName === ctx.team1Name;

    let totalGamesCompleted = 0;
    const sets: Array<{
      setNumber: number;
      team1Games: number;
      team2Games: number;
      tiebreak?: { t1: number; t2: number; target: number };
      isMatchTiebreak?: boolean;
      isCompleted: boolean;
    }> = [{ setNumber: 1, team1Games: 0, team2Games: 0, isCompleted: false }];

    let gamePoints1 = 0;
    let gamePoints2 = 0;
    let isInTiebreak = false;
    let activeTbTarget = defaultTbTarget;
    let tbPoints1 = 0;
    let tbPoints2 = 0;
    let serveFaultsInPoint = 0;
    let matchWinner: string | null = null;
    let terminationReason: string | null = null;

    let changeEndsPrompt: string | null = null;
    let ballChangeDue = false;
    let isSuspended = false;
    let suspensionReason: string | null = null;
    let letsCount = 0;

    const challengesLeft = { team1: maxChallengesPerSet, team2: maxChallengesPerSet };
    const challengeHistory: Array<{
      teamName: string;
      setNumber: number;
      outcome: 'SUCCESSFUL' | 'UNSUCCESSFUL';
      callType: string;
    }> = [];
    const codeViolations: Array<{
      teamName: string;
      playerName: string;
      step: 'WARNING' | 'POINT_PENALTY' | 'GAME_PENALTY' | 'DEFAULT';
      reason: string;
      setNumber: number;
    }> = [];
    const timeViolations: Array<{
      teamName: string;
      role: 'SERVER' | 'RECEIVER';
      step: 'WARNING' | 'LOSS_OF_FIRST_SERVE' | 'POINT_PENALTY';
      setNumber: number;
    }> = [];
    const medicalTimeouts = { team1: 0, team2: 0 };

    const codeCount = { team1: 0, team2: 0 };
    const timeCount = { team1: 0, team2: 0 };
    const tiebreaksWon = { team1: 0, team2: 0 };
    const breakPointsConverted = { team1: 0, team2: 0 };
    const breakPointsSaved = { team1: 0, team2: 0 };
    const matchPointsSaved = { team1: 0, team2: 0 };
    const serviceGamesHeld = { team1: 0, team2: 0 };
    const returnGamesWon = { team1: 0, team2: 0 };
    const firstServes = { team1: { in: 0, total: 0 }, team2: { in: 0, total: 0 } };
    const servePtsWon = { team1: { first: 0, second: 0 }, team2: { first: 0, second: 0 } };

    const playerStats: Record<string, Record<string, any>> = {};
    const ensureP = (name?: string | null) => {
      if (!name) return null;
      if (!playerStats[name]) {
        playerStats[name] = {
          aces: 0,
          doubleFaults: 0,
          winners: 0,
          unforcedErrors: 0,
          forcedErrors: 0,
          pointsWon: 0,
        };
      }
      return playerStats[name];
    };

    const getCurrentServer = () => {
      if (!isInTiebreak) return serveRotation[totalGamesCompleted % serveRotation.length];
      const tbTotalPts = tbPoints1 + tbPoints2;
      if (tbTotalPts === 0) return serveRotation[totalGamesCompleted % serveRotation.length];
      const steps = Math.floor((tbTotalPts + 1) / 2);
      return serveRotation[(totalGamesCompleted + steps) % serveRotation.length];
    };

    const getSetsWon = () => ({
      t1: sets.filter((s) => s.isCompleted && s.team1Games > s.team2Games).length,
      t2: sets.filter((s) => s.isCompleted && s.team2Games > s.team1Games).length,
    });

    const isDecidingSetNow = () => bestOfSets > 1 && sets.length === bestOfSets;

    const finalizeSetIfWon = (curSet: (typeof sets)[number]) => {
      const sw = getSetsWon();
      if (sw.t1 >= setsToWin) {
        matchWinner = ctx.team1Name;
        changeEndsPrompt = null;
      } else if (sw.t2 >= setsToWin) {
        matchWinner = ctx.team2Name;
        changeEndsPrompt = null;
      } else if (sets.length < bestOfSets) {
        const nextSetNo = sets.length + 1;
        sets.push({ setNumber: nextSetNo, team1Games: 0, team2Games: 0, isCompleted: false });
        // Reset per-set challenges
        challengesLeft.team1 = maxChallengesPerSet;
        challengesLeft.team2 = maxChallengesPerSet;
        changeEndsPrompt = `Set ${curSet.setNumber} complete: Change ends & 120s set break.`;
        // Check Tour Doubles / Match Tiebreak Decider variant
        if (nextSetNo === bestOfSets && finalSetMode === 'MATCH_TB10_DECIDER') {
          isInTiebreak = true;
          activeTbTarget = 10;
          sets[sets.length - 1].isMatchTiebreak = true;
        }
      }
    };

    const checkBallChange = () => {
      if (ballChangeFirst > 0 && totalGamesCompleted === ballChangeFirst) {
        ballChangeDue = true;
      } else if (
        ballChangeFirst > 0 &&
        ballChangeEvery > 0 &&
        totalGamesCompleted > ballChangeFirst &&
        (totalGamesCompleted - ballChangeFirst) % ballChangeEvery === 0
      ) {
        ballChangeDue = true;
      } else {
        ballChangeDue = false;
      }
    };

    const awardGame = (winnerSide: string) => {
      const curSet = sets[sets.length - 1];
      const srvT1 = isServerTeam1(serveRotation[totalGamesCompleted % serveRotation.length]);
      const isT1Win = winnerSide === ctx.team1Name;

      if (isT1Win) curSet.team1Games += 1;
      else curSet.team2Games += 1;

      if (isT1Win === srvT1) {
        if (isT1Win) serviceGamesHeld.team1 += 1;
        else serviceGamesHeld.team2 += 1;
      } else {
        if (isT1Win) returnGamesWon.team1 += 1;
        else returnGamesWon.team2 += 1;
      }

      gamePoints1 = 0;
      gamePoints2 = 0;
      serveFaultsInPoint = 0;
      totalGamesCompleted += 1;
      checkBallChange();

      const deciderAdv = isDecidingSetNow() && finalSetMode === 'ADVANTAGE_SET';
      const deciderTb10 = isDecidingSetNow() && finalSetMode === 'TB10';

      if (!deciderAdv && curSet.team1Games === tiebreakAt && curSet.team2Games === tiebreakAt) {
        isInTiebreak = true;
        activeTbTarget = deciderTb10 ? 10 : defaultTbTarget;
        changeEndsPrompt = `Tiebreak (${activeTbTarget}-pt) begins!`;
      } else {
        const maxG = Math.max(curSet.team1Games, curSet.team2Games);
        const diffG = Math.abs(curSet.team1Games - curSet.team2Games);
        if (maxG >= gamesToWinSet && diffG >= 2) {
          curSet.isCompleted = true;
          finalizeSetIfWon(curSet);
        } else if ((curSet.team1Games + curSet.team2Games) % 2 === 1) {
          changeEndsPrompt =
            curSet.team1Games + curSet.team2Games === 1
              ? 'Change ends after Game 1 (no 90s changeover).'
              : `Change ends & 90s changeover (after Game ${curSet.team1Games + curSet.team2Games}).`;
        } else {
          changeEndsPrompt = null;
        }
      }
    };

    const awardPoint = (winnerSide: string, opts: { isDoubleFault?: boolean } = {}) => {
      const wasFirstServe = serveFaultsInPoint === 0 && !opts.isDoubleFault;
      const srvName = getCurrentServer();
      const srvKey = isServerTeam1(srvName) ? 'team1' : 'team2';

      // Track first serve %
      firstServes[srvKey].total += 1;
      if (wasFirstServe) firstServes[srvKey].in += 1;

      const isT1 = winnerSide === ctx.team1Name;
      if (isT1 === (srvKey === 'team1')) {
        if (wasFirstServe) servePtsWon[srvKey].first += 1;
        else servePtsWon[srvKey].second += 1;
      }

      // Check Break Point & Match Point BEFORE awarding
      const curSet = sets[sets.length - 1];
      const sw = getSetsWon();
      if (!isInTiebreak) {
        const t1BP = !isServerTeam1(srvName) && wouldPointWinGame(gamePoints1, gamePoints2, noAd);
        const t2BP = isServerTeam1(srvName) && wouldPointWinGame(gamePoints2, gamePoints1, noAd);
        if (t1BP) {
          if (isT1) breakPointsConverted.team1 += 1;
          else breakPointsSaved.team2 += 1;
        } else if (t2BP) {
          if (!isT1) breakPointsConverted.team2 += 1;
          else breakPointsSaved.team1 += 1;
        }

        const isAdv = isDecidingSetNow() && finalSetMode === 'ADVANTAGE_SET';
        const t1MP =
          sw.t1 + 1 >= setsToWin &&
          wouldPointWinGame(gamePoints1, gamePoints2, noAd) &&
          wouldGameWinSet(curSet.team1Games, curSet.team2Games, gamesToWinSet, tiebreakAt, isAdv);
        const t2MP =
          sw.t2 + 1 >= setsToWin &&
          wouldPointWinGame(gamePoints2, gamePoints1, noAd) &&
          wouldGameWinSet(curSet.team2Games, curSet.team1Games, gamesToWinSet, tiebreakAt, isAdv);
        if (t1MP && !isT1) matchPointsSaved.team2 += 1;
        if (t2MP && isT1) matchPointsSaved.team1 += 1;
      } else {
        const t1TBMP = sw.t1 + 1 >= setsToWin && tbPoints1 + 1 >= activeTbTarget && tbPoints1 + 1 - tbPoints2 >= 2;
        const t2TBMP = sw.t2 + 1 >= setsToWin && tbPoints2 + 1 >= activeTbTarget && tbPoints2 + 1 - tbPoints1 >= 2;
        if (t1TBMP && !isT1) matchPointsSaved.team2 += 1;
        if (t2TBMP && isT1) matchPointsSaved.team1 += 1;
      }

      serveFaultsInPoint = 0;

      if (isInTiebreak) {
        if (isT1) tbPoints1 += 1;
        else tbPoints2 += 1;
        const tbTotal = tbPoints1 + tbPoints2;
        const maxTb = Math.max(tbPoints1, tbPoints2);
        const diffTb = Math.abs(tbPoints1 - tbPoints2);
        if (maxTb >= activeTbTarget && diffTb >= 2) {
          curSet.tiebreak = { t1: tbPoints1, t2: tbPoints2, target: activeTbTarget };
          if (tbPoints1 > tbPoints2) {
            curSet.team1Games += 1;
            tiebreaksWon.team1 += 1;
          } else {
            curSet.team2Games += 1;
            tiebreaksWon.team2 += 1;
          }
          curSet.isCompleted = true;
          isInTiebreak = false;
          tbPoints1 = 0;
          tbPoints2 = 0;
          totalGamesCompleted += 1;
          finalizeSetIfWon(curSet);
        } else if (tbTotal > 0 && tbTotal % 6 === 0) {
          changeEndsPrompt = `Tiebreak change ends (${tbPoints1}-${tbPoints2}, every 6 points).`;
        } else {
          changeEndsPrompt = null;
        }
        return;
      }

      if (noAd && gamePoints1 === 3 && gamePoints2 === 3) {
        if (isT1) gamePoints1 += 2;
        else gamePoints2 += 2;
      } else {
        if (isT1) gamePoints1 += 1;
        else gamePoints2 += 1;
      }

      const maxGp = Math.max(gamePoints1, gamePoints2);
      const diffGp = Math.abs(gamePoints1 - gamePoints2);
      if (maxGp >= 4 && diffGp >= 2) {
        awardGame(gamePoints1 > gamePoints2 ? ctx.team1Name : ctx.team2Name);
      }
    };

    for (const ev of activeEvents) {
      if (matchWinner) break;
      const p = parseEventPayload(ev.payloadJson);
      const activeServer = getCurrentServer();
      const curSet = sets[sets.length - 1];

      if (ev.eventType === 'SUSPEND_PLAY') {
        isSuspended = true;
        suspensionReason = p.reason || 'RAIN';
        continue;
      }
      if (ev.eventType === 'RESUME_PLAY') {
        isSuspended = false;
        suspensionReason = null;
        continue;
      }
      if (ev.eventType === 'CHANGE_ENDS_CONFIRMED') {
        changeEndsPrompt = null;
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
      if (ev.eventType === 'RETIREMENT' || ev.eventType === 'WALKOVER' || ev.eventType === 'DEFAULT') {
        matchWinner = ev.teamName === ctx.team1Name ? ctx.team2Name : ctx.team1Name;
        terminationReason = ev.eventType;
        changeEndsPrompt = null;
        break;
      }

      if (ev.eventType === 'TIME_VIOLATION') {
        const isT1 = ev.teamName === ctx.team1Name;
        const key = isT1 ? 'team1' : 'team2';
        timeCount[key] += 1;
        const role = (String(p.role || 'SERVER').toUpperCase() === 'RECEIVER' ? 'RECEIVER' : 'SERVER') as 'SERVER' | 'RECEIVER';
        if (timeCount[key] === 1) {
          timeViolations.push({ teamName: ev.teamName || ctx.team1Name, role, step: 'WARNING', setNumber: curSet.setNumber });
        } else if (role === 'RECEIVER') {
          timeViolations.push({ teamName: ev.teamName || ctx.team1Name, role, step: 'POINT_PENALTY', setNumber: curSet.setNumber });
          awardPoint(isT1 ? ctx.team2Name : ctx.team1Name);
        } else {
          timeViolations.push({ teamName: ev.teamName || ctx.team1Name, role, step: 'LOSS_OF_FIRST_SERVE', setNumber: curSet.setNumber });
          serveFaultsInPoint += 1;
          if (serveFaultsInPoint >= 2) {
            const ps = ensureP(activeServer);
            if (ps) ps.doubleFaults += 1;
            awardPoint(isServerTeam1(activeServer) ? ctx.team2Name : ctx.team1Name, { isDoubleFault: true });
          }
        }
        continue;
      }

      if (ev.eventType === 'CODE_VIOLATION') {
        const isT1 = ev.teamName === ctx.team1Name;
        const key = isT1 ? 'team1' : 'team2';
        const opp = isT1 ? ctx.team2Name : ctx.team1Name;
        const reason = String(p.reason || 'UNSPORTSMANLIKE_CONDUCT');
        codeCount[key] += 1;
        if (p.immediateDefault || codeCount[key] >= 4) {
          codeViolations.push({ teamName: ev.teamName || ctx.team1Name, playerName: ev.actorName || ev.teamName || '', step: 'DEFAULT', reason, setNumber: curSet.setNumber });
          matchWinner = opp;
          terminationReason = 'DEFAULT';
          break;
        } else if (codeCount[key] === 1) {
          codeViolations.push({ teamName: ev.teamName || ctx.team1Name, playerName: ev.actorName || ev.teamName || '', step: 'WARNING', reason, setNumber: curSet.setNumber });
        } else if (codeCount[key] === 2) {
          codeViolations.push({ teamName: ev.teamName || ctx.team1Name, playerName: ev.actorName || ev.teamName || '', step: 'POINT_PENALTY', reason, setNumber: curSet.setNumber });
          awardPoint(opp);
        } else {
          codeViolations.push({ teamName: ev.teamName || ctx.team1Name, playerName: ev.actorName || ev.teamName || '', step: 'GAME_PENALTY', reason, setNumber: curSet.setNumber });
          awardGame(opp);
        }
        continue;
      }

      if (ev.eventType === 'CHALLENGE') {
        const isT1 = ev.teamName === ctx.team1Name;
        const outcome = String(p.outcome || 'UNSUCCESSFUL').toUpperCase() as 'SUCCESSFUL' | 'UNSUCCESSFUL';
        const callType = String(p.callType || 'IN_OUT').toUpperCase();
        challengeHistory.push({
          teamName: ev.teamName || ctx.team1Name,
          setNumber: curSet.setNumber,
          outcome,
          callType,
        });
        if (outcome === 'UNSUCCESSFUL') {
          if (isT1) challengesLeft.team1 = Math.max(0, challengesLeft.team1 - 1);
          else challengesLeft.team2 = Math.max(0, challengesLeft.team2 - 1);
        } else if (p.awardPoint) {
          awardPoint(ev.teamName || ctx.team1Name);
        }
        continue;
      }

      if (ev.eventType === 'FIRST_SERVE_FAULT') {
        const srvKey = isServerTeam1(activeServer) ? 'team1' : 'team2';
        firstServes[srvKey].total += 1;
        serveFaultsInPoint += 1;
        if (serveFaultsInPoint >= 2) {
          const ps = ensureP(activeServer);
          if (ps) ps.doubleFaults += 1;
          awardPoint(isServerTeam1(activeServer) ? ctx.team2Name : ctx.team1Name, { isDoubleFault: true });
        }
        continue;
      }

      if (ev.eventType === 'DOUBLE_FAULT' || ev.eventType === 'SECOND_SERVE_FAULT') {
        const ps = ensureP(activeServer);
        if (ps) ps.doubleFaults += 1;
        awardPoint(isServerTeam1(activeServer) ? ctx.team2Name : ctx.team1Name, { isDoubleFault: true });
        continue;
      }

      if (ev.eventType === 'POINT' || ev.eventType === 'ACE' || ev.eventType === 'WINNER' || ev.eventType === 'UNFORCED_ERROR') {
        const winnerSide =
          ev.eventType === 'UNFORCED_ERROR'
            ? (ev.teamName === ctx.team1Name ? ctx.team2Name : ctx.team1Name)
            : (ev.teamName || ctx.team1Name);
        const ps = ensureP(ev.actorName);
        if (ps) {
          if (ev.eventType === 'ACE' || p.isAce || p.reason === 'ACE') ps.aces += 1;
          if (ev.eventType === 'WINNER' || String(p.reason || '').includes('WINNER')) ps.winners += 1;
          if (ev.eventType === 'UNFORCED_ERROR' || p.reason === 'UNFORCED_ERROR') ps.unforcedErrors += 1;
          if (p.reason === 'FORCED_ERROR') ps.forcedErrors += 1;
          if (ev.eventType !== 'UNFORCED_ERROR') ps.pointsWon += 1;
        }
        awardPoint(winnerSide);
      }
    }

    const formatPoint = (g1: number, g2: number): [string, string] => {
      if (isInTiebreak) return [String(tbPoints1), String(tbPoints2)];
      if (g1 >= 3 && g2 >= 3) {
        if (g1 === g2) return ['40', '40'];
        return g1 > g2 ? ['AD', '40'] : ['40', 'AD'];
      }
      return [TENNIS_LABELS[g1] || '40', TENNIS_LABELS[g2] || '40'];
    };

    const [p1Disp, p2Disp] = formatPoint(gamePoints1, gamePoints2);
    const { t1: t1SetsWon, t2: t2SetsWon } = getSetsWon();
    const setScoreString = sets.map((s) => `${s.team1Games}-${s.team2Games}${s.tiebreak ? `(${Math.min(s.tiebreak.t1, s.tiebreak.t2)})` : ''}`).join(', ');
    const curSet = sets[sets.length - 1];
    const currentServer = getCurrentServer();
    const totalPtsCurrent = isInTiebreak ? tbPoints1 + tbPoints2 : gamePoints1 + gamePoints2;
    const courtSide: 'DEUCE' | 'AD' = totalPtsCurrent % 2 === 0 ? 'DEUCE' : 'AD';

    // Live BP / SP / MP flags
    let breakPointTeam: string | null = null;
    let setPointTeam: string | null = null;
    let matchPointTeam: string | null = null;
    if (!matchWinner) {
      if (!isInTiebreak) {
        const srvT1 = isServerTeam1(currentServer);
        if (!srvT1 && wouldPointWinGame(gamePoints1, gamePoints2, noAd)) breakPointTeam = ctx.team1Name;
        else if (srvT1 && wouldPointWinGame(gamePoints2, gamePoints1, noAd)) breakPointTeam = ctx.team2Name;

        const isAdv = isDecidingSetNow() && finalSetMode === 'ADVANTAGE_SET';
        const t1SP = wouldPointWinGame(gamePoints1, gamePoints2, noAd) && wouldGameWinSet(curSet.team1Games, curSet.team2Games, gamesToWinSet, tiebreakAt, isAdv);
        const t2SP = wouldPointWinGame(gamePoints2, gamePoints1, noAd) && wouldGameWinSet(curSet.team2Games, curSet.team1Games, gamesToWinSet, tiebreakAt, isAdv);
        if (t1SP) setPointTeam = ctx.team1Name;
        else if (t2SP) setPointTeam = ctx.team2Name;
        if (t1SP && t1SetsWon + 1 >= setsToWin) matchPointTeam = ctx.team1Name;
        else if (t2SP && t2SetsWon + 1 >= setsToWin) matchPointTeam = ctx.team2Name;
      } else {
        const t1SP = tbPoints1 + 1 >= activeTbTarget && tbPoints1 + 1 - tbPoints2 >= 2;
        const t2SP = tbPoints2 + 1 >= activeTbTarget && tbPoints2 + 1 - tbPoints1 >= 2;
        if (t1SP) setPointTeam = ctx.team1Name;
        else if (t2SP) setPointTeam = ctx.team2Name;
        if (t1SP && t1SetsWon + 1 >= setsToWin) matchPointTeam = ctx.team1Name;
        else if (t2SP && t2SetsWon + 1 >= setsToWin) matchPointTeam = ctx.team2Name;
      }
    }

    const winnerName = matchWinner || (targetStatus === 'COMPLETED' ? (t1SetsWon > t2SetsWon ? ctx.team1Name : t2SetsWon > t1SetsWon ? ctx.team2Name : null) : null);
    const resultSummary = winnerName
      ? `${winnerName} won${terminationReason ? ` (${terminationReason})` : ` ${t1SetsWon}-${t2SetsWon} (${setScoreString})`}`
      : `Sets: ${setScoreString} | Game: ${p1Disp}-${p2Disp}`;

    // Milestones
    const milestones: Array<{ code: string; label: string; teamName: string; detail: string }> = [];
    for (const s of sets) {
      if (s.isCompleted && s.team1Games === 6 && s.team2Games === 0) {
        milestones.push({ code: 'BAGEL_SET', label: 'Bagel Set (6-0)', teamName: ctx.team1Name, detail: `Set ${s.setNumber}` });
      }
      if (s.isCompleted && s.team2Games === 6 && s.team1Games === 0) {
        milestones.push({ code: 'BAGEL_SET', label: 'Bagel Set (6-0)', teamName: ctx.team2Name, detail: `Set ${s.setNumber}` });
      }
    }
    const bagelsT1 = sets.filter((s) => s.isCompleted && s.team1Games === 6 && s.team2Games === 0).length;
    const bagelsT2 = sets.filter((s) => s.isCompleted && s.team2Games === 6 && s.team1Games === 0).length;
    if (bagelsT1 >= 2) milestones.push({ code: 'DOUBLE_BAGEL', label: 'Double Bagel', teamName: ctx.team1Name, detail: setScoreString });
    if (bagelsT2 >= 2) milestones.push({ code: 'DOUBLE_BAGEL', label: 'Double Bagel', teamName: ctx.team2Name, detail: setScoreString });

    if (winnerName) {
      const winKey = winnerName === ctx.team1Name ? 'team1' : 'team2';
      if (matchPointsSaved[winKey] > 0) {
        milestones.push({ code: 'SAVED_MATCH_POINTS', label: 'Saved Match Points', teamName: winnerName, detail: `Saved ${matchPointsSaved[winKey]} MP` });
      }
      const s1 = Number(rules.team1Seed || 0);
      const s2 = Number(rules.team2Seed || 0);
      if (s1 > 0 && s2 > 0 && ((winKey === 'team1' && s1 > s2) || (winKey === 'team2' && s2 > s1))) {
        milestones.push({ code: 'GIANT_KILLER', label: 'Giant Killer', teamName: winnerName, detail: `Seed #${winKey === 'team1' ? s1 : s2} upset #${winKey === 'team1' ? s2 : s1}` });
      }
    }
    for (const [name, st] of Object.entries(playerStats)) {
      if ((st.aces || 0) >= 10) {
        milestones.push({ code: 'ACE_MACHINE', label: 'Ace Machine (10+)', teamName: name, detail: `${st.aces} aces` });
      }
    }

    const firstServePct = (k: 'team1' | 'team2') =>
      firstServes[k].total > 0 ? Math.round((firstServes[k].in / firstServes[k].total) * 100) : null;

    return {
      team1ScoreDisplay: `${curSet.team1Games}G (${p1Disp}) [Sets: ${t1SetsWon}]`,
      team2ScoreDisplay: `${curSet.team2Games}G (${p2Disp}) [Sets: ${t2SetsWon}]`,
      winnerName,
      resultSummary,
      playerStats,
      teamStats: {
        team1: {
          setsWon: t1SetsWon,
          games: curSet.team1Games,
          pointDisplay: p1Disp,
          firstServePct: firstServePct('team1'),
          breakPointsConverted: breakPointsConverted.team1,
          breakPointsSaved: breakPointsSaved.team1,
          serviceGamesHeld: serviceGamesHeld.team1,
          returnGamesWon: returnGamesWon.team1,
          tiebreaksWon: tiebreaksWon.team1,
          matchPointsSaved: matchPointsSaved.team1,
        },
        team2: {
          setsWon: t2SetsWon,
          games: curSet.team2Games,
          pointDisplay: p2Disp,
          firstServePct: firstServePct('team2'),
          breakPointsConverted: breakPointsConverted.team2,
          breakPointsSaved: breakPointsSaved.team2,
          serviceGamesHeld: serviceGamesHeld.team2,
          returnGamesWon: returnGamesWon.team2,
          tiebreaksWon: tiebreaksWon.team2,
          matchPointsSaved: matchPointsSaved.team2,
        },
      },
      state: {
        sport: 'Tennis',
        presetKey: rules.presetKey,
        category: rules.category,
        isDoubles: Boolean(rules.isDoubles),
        surface: rules.surface,
        finalSetMode,
        noAd,
        elcMode: Boolean(rules.elcMode),
        bestOfSets,
        sets,
        team1SetsWon: t1SetsWon,
        team2SetsWon: t2SetsWon,
        gamePoints1,
        gamePoints2,
        pointDisplay1: p1Disp,
        pointDisplay2: p2Disp,
        isInTiebreak,
        activeTbTarget,
        tbPoints1,
        tbPoints2,
        currentServer,
        courtSide,
        serveFaultsInPoint,
        breakPointTeam,
        setPointTeam,
        matchPointTeam,
        changeEndsPrompt,
        ballChangeDue,
        isSuspended,
        suspensionReason,
        letsCount,
        challengesLeft,
        challengeHistory,
        codeViolations,
        timeViolations,
        medicalTimeouts,
        tiebreaksWon,
        breakPointsConverted,
        breakPointsSaved,
        matchPointsSaved,
        serviceGamesHeld,
        returnGamesWon,
        firstServePct: { team1: firstServePct('team1'), team2: firstServePct('team2') },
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

  validateResult(ctx: MatchEngineContext): RuleValidationResult {
    return this.validateMatchCompletion(ctx);
  }

  generateMatchSummary(ctx: MatchEngineContext): string {
    return this.applyScoringAction(ctx, ctx.events, ctx.status).resultSummary || `${ctx.team1Name} vs ${ctx.team2Name}`;
  }
}

// ---------- Phase 5 Pure Helpers: Davis/BJK Team Ties, Rankings & Rest Warnings ----------

export interface TennisTeamTieRubber {
  order: number;
  category: Exclude<TennisCategory, 'TEAM_TIE'>;
  team1Entry: string;
  team2Entry: string;
  winnerSide?: 'TEAM1' | 'TEAM2' | null;
  status?: 'SCHEDULED' | 'LIVE' | 'COMPLETED' | 'WALKOVER' | 'RETIREMENT' | 'SKIPPED_DEAD_RUBBER';
}

export function computeTennisTeamTie(
  rubbers: TennisTeamTieRubber[],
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

export function computeTennisRankings(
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

export function detectTennisRestWarnings(
  schedule: Array<{ matchId: string; court: string; startTimeIso: string; estimatedMinutes?: number; playerNames: string[] }>,
  minRestMinutes = 45
) {
  const byPlayer = new Map<string, Array<{ matchId: string; startMs: number; endMs: number }>>();
  for (const m of schedule) {
    const startMs = new Date(m.startTimeIso).getTime();
    if (!Number.isFinite(startMs)) continue;
    const endMs = startMs + (m.estimatedMinutes ?? 90) * 60_000;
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
