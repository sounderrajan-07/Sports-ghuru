import {
  CricketBattingEntry,
  CricketBowlingEntry,
  CricketInningsState,
  formatDismissalText,
  normalizeDismissalType,
} from '@sports-ghuru/shared';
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

const NON_BOWLER_WICKETS = new Set([
  'Run Out',
  'Retired Out',
  'Timed Out',
  'Obstructing the Field',
  'Absent Hurt',
]);

function formatOversCustom(legalBalls: number, ballsPerOver: number): string {
  const completed = Math.floor(legalBalls / ballsPerOver);
  const rem = legalBalls % ballsPerOver;
  return `${completed}.${rem}`;
}

export class CricketRuleEngine implements SportRuleEngine {
  readonly sport = 'Cricket';
  readonly version = '3.0.0';

  getDefaultRules(
    format: string,
    profileType: RuleProfileType = 'OFFICIAL',
    overrides: Record<string, any> = {}
  ): Record<string, any> {
    const upper = (format || 'T20').toUpperCase();
    const isCustom = profileType === 'LOCAL' || profileType === 'FRIENDLY' || upper === 'CUSTOM';

    const baseByFormat: Record<string, any> = {
      T10: { overs: 10, maxOversPerBowler: 2, powerplayOvers: 3, ballsPerOver: 6, playersPerSide: 11, maxInnings: 2 },
      T20: { overs: 20, maxOversPerBowler: 4, powerplayOvers: 6, ballsPerOver: 6, playersPerSide: 11, maxInnings: 2 },
      ODI: { overs: 50, maxOversPerBowler: 10, powerplayOvers: 10, ballsPerOver: 6, playersPerSide: 11, maxInnings: 2 },
      TEST: { overs: 90, maxOversPerBowler: null, powerplayOvers: 0, ballsPerOver: 6, playersPerSide: 11, maxInnings: 4 },
      CUSTOM: { overs: 12, maxOversPerBowler: 3, powerplayOvers: 3, ballsPerOver: 6, playersPerSide: 11, maxInnings: 2 },
    };
    const preset = baseByFormat[upper] || baseByFormat.T20;
    const playersPerSide = Number(overrides.playersPerSide ?? preset.playersPerSide);
    return {
      ...preset,
      profileType,
      isCustomFormat: isCustom,
      playersPerSide,
      wicketsLimit: Number(overrides.wicketsLimit ?? Math.max(1, playersPerSide - 1)),
      requireWicketkeeper: overrides.requireWicketkeeper ?? !isCustom,
      requireViceCaptain: overrides.requireViceCaptain ?? profileType === 'OFFICIAL',
      requireCaptain: overrides.requireCaptain ?? true,
      ...overrides,
    };
  }

  validateTeamRoster(roster: LineupPlayerInput[], rules: Record<string, any>): RuleValidationResult {
    return validateRosterCommon(roster, 'Team', {
      requireCaptain: Boolean(rules.requireCaptain),
      minStarting: Number(rules.playersPerSide) || 11,
    });
  }

  validateStartingLineup(
    lineup: LineupPlayerInput[],
    rules: Record<string, any>,
    teamName: string
  ): RuleValidationResult {
    const playersPerSide = Number(rules.playersPerSide) || 11;
    const base = validateRosterCommon(lineup, teamName, {
      requireCaptain: rules.requireCaptain !== false,
      requireViceCaptain: Boolean(rules.requireViceCaptain),
      minStarting: playersPerSide,
      maxStarting: playersPerSide,
    });
    if (!base.valid) return base;

    if (rules.requireWicketkeeper !== false) {
      const starters = lineup.filter((p) => p.lineupStatus !== 'SUBSTITUTE' && p.lineupStatus !== 'INELIGIBLE');
      const keepers = starters.filter(
        (p) => p.isWicketkeeper || String(p.role || '').toLowerCase().includes('keeper')
      );
      if (keepers.length === 0) {
        return fail(
          'WICKETKEEPER_REQUIRED',
          `Playing XI incomplete for ${teamName}. Select the required ${playersPerSide} eligible players and assign a designated Wicketkeeper.`
        );
      }
    }

    return ok();
  }

  validatePlayerEligibility(player: LineupPlayerInput): RuleValidationResult {
    if (player.eligibilityStatus && player.eligibilityStatus !== 'ELIGIBLE') {
      return fail('INELIGIBLE_PLAYER', `${player.playerName} is ${player.eligibilityStatus} and cannot play.`);
    }
    return ok();
  }

  validateMatchSetup(ctx: MatchEngineContext): RuleValidationResult {
    if (ctx.team1Name.trim().toLowerCase() === ctx.team2Name.trim().toLowerCase()) {
      return fail('SAME_TEAMS', 'Batting and bowling sides must be two different teams.');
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
    const setup = this.validateMatchSetup(ctx);
    if (!setup.valid) return setup;
    if (ctx.lineupConfirmed && !ctx.tossWinner && !ctx.rulesConfig?.tossWinner) {
      return fail('TOSS_REQUIRED', 'Record the toss winner and decision (bat or field) before starting the match.');
    }
    return ok();
  }

  private getLineupForTeam(ctx: MatchEngineContext, teamName: string): LineupPlayerInput[] {
    if (teamName === ctx.team1Name) return ctx.team1Lineup;
    if (teamName === ctx.team2Name) return ctx.team2Lineup;
    return [];
  }

  validateScoringAction(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    const computed = this.applyScoringAction(ctx, ctx.events, ctx.status);
    const inningsList: any[] = computed.state?.innings || [];
    const curInn = inningsList[inningsList.length - 1];
    const rules = Object.keys(ctx.ruleSnapshot || {}).length ? ctx.ruleSnapshot : this.getDefaultRules(ctx.format, ctx.ruleProfileType, ctx.rulesConfig);
    const ballsPerOver = Number(rules.ballsPerOver) || 6;
    const p = event.payload || {};

    if (event.eventType === 'START_INNINGS') {
      if (!curInn) return ok();
      if (inningsList.length >= (Number(rules.maxInnings) || 2)) {
        return fail('MAX_INNINGS_REACHED', 'Maximum configured innings already reached for this match.');
      }
      if (!curInn.isCompleted && curInn.legalBalls === 0 && !p.allowEmptyInnings) {
        return fail('FIRST_INNINGS_EMPTY', 'Cannot start 2nd innings before the 1st innings has started or been declared.');
      }
      return ok();
    }

    if (event.eventType === 'END_INNINGS' || event.eventType === 'RAIN_INTERRUPTION' || event.eventType === 'SET_DLS_TARGET' || event.eventType === 'PENALTY_RUNS' || event.eventType === 'DEAD_BALL' || event.eventType === 'SUPER_OVER_BALL') {
      return ok();
    }

    if (event.eventType === 'DRS_REVIEW') {
      const reviewsPerInn = Number(rules.drsReviewsPerInnings ?? (String(ctx.format).toUpperCase() === 'TEST' ? 3 : 2));
      if (reviewsPerInn <= 0) return fail('DRS_DISABLED', 'DRS is disabled for this match.');
      if (p.requestedByRole && String(p.requestedByRole).toUpperCase() !== 'CAPTAIN') {
        return fail('CAPTAIN_ONLY_REVIEW', 'Only the on-field captain may request a DRS review.');
      }
      const isT1 = event.teamName === ctx.team1Name;
      const left = isT1 ? (computed.state?.drsReviewsLeft?.team1 ?? reviewsPerInn) : (computed.state?.drsReviewsLeft?.team2 ?? reviewsPerInn);
      if (left <= 0) return fail('NO_REVIEWS_LEFT', `${event.teamName} has no DRS reviews remaining.`);
      return ok();
    }

    if (event.eventType === 'IMPACT_INTRODUCE') {
      if (!rules.impactPlayerEnabled) {
        return fail('IMPACT_DISABLED', 'Impact Player rule is disabled for this match.');
      }
      const isT1 = event.teamName === ctx.team1Name;
      const used = isT1 ? computed.state?.impact?.team1Used : computed.state?.impact?.team2Used;
      if (used) return fail('IMPACT_ALREADY_USED', `${event.teamName} has already used its Impact Player.`);
      const win = String(p.window || '').toUpperCase();
      if (!['INNINGS_START', 'OVER_END', 'WICKET_FALL', 'RETIREMENT'].includes(win)) {
        return fail('IMPACT_INVALID_WINDOW', 'Impact Player may only be introduced at innings start, over end, fall of wicket, or retirement.');
      }
      return ok();
    }

    if (!curInn) return fail('NO_ACTIVE_INNINGS', 'No active innings initialized.');

    const battingLineup = this.getLineupForTeam(ctx, curInn.battingTeam);
    const bowlingLineup = this.getLineupForTeam(ctx, curInn.bowlingTeam);
    const enforceLineup = battingLineup.length > 0 && bowlingLineup.length > 0;

    // Validate batting side players against lineup & dismissal history
    const checkBatterEligible = (playerName: string): RuleValidationResult => {
      if (!playerName || !playerName.trim()) {
        return fail('BATTER_REQUIRED', 'Batter name is required.');
      }
      const entry = curInn.battingCard?.find((b: any) => b.playerName === playerName);
      if (entry?.dismissalText === 'retired out') {
        return fail('RETIRED_OUT_RETURN', `Cannot select "${playerName}". A Retired Out batter cannot resume batting.`);
      }
      if (entry?.isOut) {
        return fail('DISMISSED_BATTER_RETURN', `Cannot select "${playerName}". This batter has already been dismissed (${entry.dismissalText || 'out'}).`);
      }
      if (enforceLineup) {
        const found = battingLineup.find((lp) => lp.playerName === playerName);
        if (!found) {
          return fail('PLAYER_NOT_IN_BATTING_XI', `Cannot select "${playerName}". Player is not a member of ${curInn.battingTeam}'s confirmed squad.`);
        }
        if (found.lineupStatus === 'SUBSTITUTE' && !p.isConcussionSub) {
          return fail('SUBSTITUTE_CANNOT_BAT', `"${playerName}" is a substitute and cannot bat unless approved as a concussion replacement.`);
        }
        if (found.eligibilityStatus && found.eligibilityStatus !== 'ELIGIBLE') {
          return fail('BATTER_INELIGIBLE', `"${playerName}" is ${found.eligibilityStatus} and ineligible to bat.`);
        }
      }
      return ok();
    };

    const checkBowlerEligible = (bowlerName: string, allowMidOverChange = false): RuleValidationResult => {
      if (!bowlerName || !bowlerName.trim()) {
        return fail('BOWLER_REQUIRED', 'Bowler name is required.');
      }
      if (enforceLineup) {
        const found = bowlingLineup.find((lp) => lp.playerName === bowlerName);
        if (!found) {
          return fail('PLAYER_NOT_IN_BOWLING_XI', `Cannot select "${bowlerName}". Bowler does not belong to fielding team ${curInn.bowlingTeam}.`);
        }
        if (found.eligibilityStatus && found.eligibilityStatus !== 'ELIGIBLE') {
          return fail('BOWLER_INELIGIBLE', `"${bowlerName}" is ${found.eligibilityStatus} and cannot bowl.`);
        }
        if (found.isWicketkeeper && !p.keeperReplaced) {
          return fail('WICKETKEEPER_BOWL_RESTRICTED', `"${bowlerName}" is designated as the Wicketkeeper and cannot bowl without keeper reassignment.`);
        }
      }

      // Check consecutive overs restriction
      const prevOverBowler = curInn.lastCompletedOverBowler;
      if (prevOverBowler && prevOverBowler === bowlerName && !allowMidOverChange) {
        return fail(
          'CONSECUTIVE_OVER_ILLEGAL',
          `This bowler ("${bowlerName}") cannot bowl this over because they bowled the previous over.`
        );
      }

      // Check mid-over bowler switch without injury reason
      const ballsIntoOver = curInn.legalBalls % ballsPerOver;
      if (ballsIntoOver > 0 && curInn.currentBowler && curInn.currentBowler !== bowlerName && !allowMidOverChange) {
        return fail(
          'MID_OVER_BOWLER_CHANGE_REQUIRES_REASON',
          `Over in progress (${ballsIntoOver}/${ballsPerOver} balls by ${curInn.currentBowler}). Use injured/interrupted bowler replacement with a reason to change mid-over.`
        );
      }

      // Check max overs limit
      const maxPerBowler = rules.maxOversPerBowler !== null && rules.maxOversPerBowler !== undefined
        ? Number(rules.maxOversPerBowler)
        : null;
      if (maxPerBowler !== null) {
        const bCard = curInn.bowlingCard?.find((b: any) => b.playerName === bowlerName);
        if (bCard && Number(bCard.balls || 0) >= maxPerBowler * ballsPerOver) {
          return fail(
            'BOWLER_MAX_OVERS_EXCEEDED',
            `Bowler "${bowlerName}" has reached the maximum quota of ${maxPerBowler} over(s).`
          );
        }
      }
      return ok();
    };

    if (event.eventType === 'SET_PLAYERS') {
      const nextStriker = p.striker ?? curInn.striker;
      const nextNonStriker = p.nonStriker ?? curInn.nonStriker;
      const nextBowler = p.bowler ?? curInn.currentBowler;

      if (nextStriker === nextNonStriker) {
        return fail('SAME_CREASES_BATTERS', 'Striker and Non-Striker must be two different batters.');
      }

      // Check whether replacing an active batter arbitrarily
      const isInitialSetup =
        curInn.legalBalls === 0 &&
        (curInn.extras?.wides || 0) === 0 &&
        (curInn.extras?.noBalls || 0) === 0 &&
        (curInn.battingCard?.length || 0) <= 2;

      const isStrikeSwapOnly =
        nextStriker === curInn.nonStriker && nextNonStriker === curInn.striker;

      if (!isInitialSetup && !isStrikeSwapOnly && !p.isConcussionSub) {
        const strikerCard = curInn.battingCard?.find((b: any) => b.playerName === curInn.striker);
        const nonStrikerCard = curInn.battingCard?.find((b: any) => b.playerName === curInn.nonStriker);
        const strikerVacated = !strikerCard || strikerCard.isOut || strikerCard.dismissalText === 'retired hurt' || strikerCard.dismissalText === 'retired out';
        const nonStrikerVacated = !nonStrikerCard || nonStrikerCard.isOut || nonStrikerCard.dismissalText === 'retired hurt' || nonStrikerCard.dismissalText === 'retired out';

        if (nextStriker !== curInn.striker && nextStriker !== curInn.nonStriker && !strikerVacated) {
          return fail(
            'ILLEGAL_BATTER_REPLACEMENT',
            `Cannot select batter "${nextStriker}". The current striker ("${curInn.striker}") has not been dismissed or legitimately retired.`
          );
        }
        if (nextNonStriker !== curInn.nonStriker && nextNonStriker !== curInn.striker && !nonStrikerVacated) {
          return fail(
            'ILLEGAL_BATTER_REPLACEMENT',
            `Cannot select non-striker "${nextNonStriker}". The current non-striker ("${curInn.nonStriker}") has not been dismissed or legitimately retired.`
          );
        }
      }

      const sCheck = checkBatterEligible(nextStriker);
      if (!sCheck.valid) return sCheck;
      const nsCheck = checkBatterEligible(nextNonStriker);
      if (!nsCheck.valid) return nsCheck;

      if (p.bowler && p.bowler !== curInn.currentBowler) {
        const bwCheck = checkBowlerEligible(nextBowler, Boolean(p.allowMidOverReplacement && event.reason));
        if (!bwCheck.valid) return bwCheck;
      }

      return ok();
    }

    if (event.eventType === 'CHANGE_BOWLER') {
      const replacement = p.bowler || event.secondaryActorName || event.actorName || '';
      if (!event.reason && curInn.legalBalls % ballsPerOver > 0) {
        return fail('REASON_REQUIRED', 'A valid reason (e.g. bowler injury/incapacity) is required for a mid-over bowler change.');
      }
      return checkBowlerEligible(replacement, curInn.legalBalls % ballsPerOver > 0 && Boolean(event.reason));
    }

    if (event.eventType === 'RETIRE_HURT' || event.eventType === 'RETIRE_OUT') {
      const hurtName = event.actorName || p.batter || curInn.striker;
      if (hurtName !== curInn.striker && hurtName !== curInn.nonStriker) {
        return fail('BATTER_NOT_AT_CREASE', `Cannot retire "${hurtName}": batter is not currently at the crease.`);
      }
      if (p.nextBatter) {
        if (p.nextBatter === curInn.striker || p.nextBatter === curInn.nonStriker) {
          return fail('BATTER_ALREADY_AT_CREASE', `"${p.nextBatter}" is already at the crease.`);
        }
        const nextCheck = checkBatterEligible(p.nextBatter);
        if (!nextCheck.valid) return nextCheck;
      }
      return ok();
    }

    if (event.eventType === 'RETURN_RETIRED_HURT') {
      const returningName = event.actorName || p.batter || '';
      const card = curInn.battingCard?.find((b: any) => b.playerName === returningName);
      if (!card || card.dismissalText !== 'retired hurt') {
        return fail('NOT_RETIRED_HURT', `"${returningName}" is not marked Retired Hurt in this innings.`);
      }
      const strikerCard = curInn.battingCard?.find((b: any) => b.playerName === curInn.striker);
      const nonStrikerCard = curInn.battingCard?.find((b: any) => b.playerName === curInn.nonStriker);
      const hasEmptySlot =
        strikerCard?.isOut ||
        strikerCard?.dismissalText === 'retired hurt' ||
        strikerCard?.dismissalText === 'retired out' ||
        nonStrikerCard?.isOut ||
        nonStrikerCard?.dismissalText === 'retired hurt' ||
        nonStrikerCard?.dismissalText === 'retired out';
      if (!hasEmptySlot && curInn.striker !== returningName && curInn.nonStriker !== returningName) {
        return fail('NO_VACANT_CREASE', 'A retired-hurt batter can only return after a wicket falls or another batter retires.');
      }
      return ok();
    }

    if (event.eventType === 'BALL') {
      if (curInn.isCompleted) {
        return fail('INNINGS_COMPLETED', 'Current innings is already complete. Start the next innings or complete the match.');
      }

      // Free Hit dismissal guard (only Run Out, Obstructing, Hit Twice allowed)
      if (computed.state?.freeHitActive && p.isWicket) {
        const wt = String(p.wicketType || 'Bowled');
        const allowedOnFreeHit = new Set(['Run Out', 'Obstructing the Field', 'Hit the Ball Twice']);
        if (!allowedOnFreeHit.has(wt)) {
          return fail('FREE_HIT_DISMISSAL_BLOCKED', `Cannot dismiss batter "${wt}" on a FREE HIT! Only Run Out, Obstructing the Field, or Hit the Ball Twice are allowed.`);
        }
      }

      const strikerName = event.actorName || p.striker || curInn.striker;
      const bowlerName = event.secondaryActorName || p.bowler || curInn.currentBowler;

      const sCheck = checkBatterEligible(strikerName);
      if (!sCheck.valid) return sCheck;
      if (strikerName === curInn.nonStriker) {
        return fail('SAME_CREASES_BATTERS', 'Striker and Non-Striker cannot be the same player.');
      }

      // If start of over (legalBalls % ballsPerOver === 0), enforce non-consecutive & quota
      const bwCheck = checkBowlerEligible(bowlerName, false);
      if (!bwCheck.valid) return bwCheck;

      if (p.isWicket) {
        const normWt = normalizeDismissalType(p.wicketType);
        const fName = String(p.fielder || p.fielderName || '').trim();
        if (p.requireFielder === true && (normWt === 'Caught' || normWt === 'Run Out') && !fName) {
          return fail(
            'FIELDER_REQUIRED',
            `Choose the fielder first for ${normWt} dismissal.`
          );
        }
      }

      if (p.isWicket && p.nextBatter) {
        const nextB = p.nextBatter;
        const outName = p.dismissedBatter || strikerName;
        if (nextB === outName || nextB === (outName === strikerName ? curInn.nonStriker : strikerName)) {
          return fail('INVALID_INCOMING_BATTER', `Incoming batter "${nextB}" cannot be the dismissed batter or current partner.`);
        }
        const inCheck = checkBatterEligible(nextB);
        if (!inCheck.valid) return inCheck;
      }

      return ok();
    }

    return ok();
  }

  validatePlayerReplacement(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    return this.validateScoringAction(ctx, event);
  }

  validatePeriodTransition(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    return this.validateScoringAction(ctx, event);
  }

  validateMatchCompletion(ctx: MatchEngineContext): RuleValidationResult {
    const out = this.applyScoringAction(ctx, ctx.events, ctx.status);
    const inns: any[] = out.state?.innings || [];
    if (inns.length === 0) {
      return fail('NO_PLAY_RECORDED', 'Cannot complete a Cricket match with zero innings.');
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

    const maxOvers = Number(rules.overs || ctx.rulesConfig?.overs) || 20;
    const ballsPerOver = Number(rules.ballsPerOver) || 6;
    const wicketsLimit = Number(rules.wicketsLimit) || Math.max(1, (Number(rules.playersPerSide) || 11) - 1);
    const activeEvents = events.filter((e) => !e.isReverted).sort((a, b) => a.sequenceNo - b.sequenceNo);

    let firstBatTeam = ctx.team1Name;
    let firstBowlTeam = ctx.team2Name;
    const tossWinner = String(ctx.tossWinner || ctx.rulesConfig?.tossWinner || '').trim();
    const tossDecision = String(ctx.tossDecision || ctx.rulesConfig?.tossDecision || '').trim().toLowerCase();
    if (tossWinner) {
      if (
        (tossWinner === ctx.team2Name && tossDecision.includes('bat')) ||
        (tossWinner === ctx.team1Name && (tossDecision.includes('bowl') || tossDecision.includes('field')))
      ) {
        firstBatTeam = ctx.team2Name;
        firstBowlTeam = ctx.team1Name;
      }
    }

    const createInnings = (num: number, battingTeam: string, bowlingTeam: string, target?: number | null): any => {
      const batLineup = this.getLineupForTeam(ctx, battingTeam);
      const bowlLineup = this.getLineupForTeam(ctx, bowlingTeam);
      return {
        inningsNumber: num,
        battingTeam,
        bowlingTeam,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        oversDisplay: '0.0',
        runRate: 0,
        dotBalls: 0,
        ballsSinceLastBoundary: 0,
        shotZones: {},
        extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0 },
        striker: batLineup[0]?.playerName || 'Batter 1',
        nonStriker: batLineup[1]?.playerName || 'Batter 2',
        currentBowler: bowlLineup.find((p) => !p.isWicketkeeper)?.playerName || bowlLineup[0]?.playerName || 'Bowler 1',
        lastCompletedOverBowler: null,
        battingCard: [],
        bowlingCard: [],
        fallOfWickets: [],
        partnerships: [],
        overSummaries: [],
        target: target ?? null,
        dlsTarget: null,
        isCompleted: false,
      };
    };

    const ensureBatter = (inn: any, name: string): CricketBattingEntry => {
      let entry = inn.battingCard.find((b: CricketBattingEntry) => b.playerName === name);
      if (!entry) {
        entry = {
          playerName: name,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          strikeRate: 0,
          isOut: false,
        };
        inn.battingCard.push(entry);
      }
      return entry;
    };

    const ensureBowler = (inn: any, name: string): CricketBowlingEntry & { wides?: number; noBalls?: number; dotBalls?: number } => {
      let entry = inn.bowlingCard.find((b: CricketBowlingEntry) => b.playerName === name);
      if (!entry) {
        entry = {
          playerName: name,
          overs: '0.0',
          balls: 0,
          maidens: 0,
          runsConceded: 0,
          wickets: 0,
          economy: 0,
          wides: 0,
          noBalls: 0,
          dotBalls: 0,
        };
        inn.bowlingCard.push(entry);
      }
      return entry;
    };

    const inningsList: any[] = [];
    let currentInnings = createInnings(1, firstBatTeam, firstBowlTeam, null);
    inningsList.push(currentInnings);

    let overLegalBalls = 0;
    let overBowlerRuns = 0;
    let overBowlerName = '';
    let overBallsNotation: string[] = [];
    let currentPartnershipRuns = 0;
    let currentPartnershipBalls = 0;
    const fieldingMap: Record<string, { catches: number; runOuts: number; stumpings: number }> = {};
    const ensureFielder = (name: string) => {
      if (!fieldingMap[name]) fieldingMap[name] = { catches: 0, runOuts: 0, stumpings: 0 };
      return fieldingMap[name];
    };

    for (const ev of activeEvents) {
      const p = parseEventPayload(ev.payloadJson);

      if (ev.eventType === 'START_INNINGS') {
        const innNum = Number(p.inningsNumber) || inningsList.length + 1;
        const batTeam = p.battingTeam || (currentInnings.battingTeam === ctx.team1Name ? ctx.team2Name : ctx.team1Name);
        const bowlTeam = batTeam === ctx.team1Name ? ctx.team2Name : ctx.team1Name;
        const target = innNum === 2 ? inningsList[0].runs + 1 : null;
        currentInnings.isCompleted = true;
        currentInnings = createInnings(innNum, batTeam, bowlTeam, target);
        if (p.striker) currentInnings.striker = p.striker;
        if (p.nonStriker) currentInnings.nonStriker = p.nonStriker;
        if (p.bowler) currentInnings.currentBowler = p.bowler;
        ensureBatter(currentInnings, currentInnings.striker);
        ensureBatter(currentInnings, currentInnings.nonStriker);
        ensureBowler(currentInnings, currentInnings.currentBowler);
        inningsList.push(currentInnings);
        overLegalBalls = 0;
        overBowlerRuns = 0;
        overBowlerName = '';
        overBallsNotation = [];
        currentPartnershipRuns = 0;
        currentPartnershipBalls = 0;
        continue;
      }

      if (ev.eventType === 'END_INNINGS') {
        currentInnings.isCompleted = true;
        continue;
      }

      if (ev.eventType === 'SET_DLS_TARGET' && p.revisedTarget) {
        currentInnings.dlsTarget = Number(p.revisedTarget);
        currentInnings.target = Number(p.revisedTarget);
        continue;
      }

      if (ev.eventType === 'DEAD_BALL') {
        continue;
      }

      if (ev.eventType === 'PENALTY_RUNS') {
        const pen = Number(p.runs ?? 5);
        currentInnings.runs += pen;
        currentInnings.extras.penalty = (currentInnings.extras.penalty || 0) + pen;
        continue;
      }

      if (ev.eventType === 'CHANGE_BOWLER') {
        const nextBw = p.bowler || ev.secondaryActorName || ev.actorName;
        if (nextBw) {
          currentInnings.currentBowler = nextBw;
          ensureBowler(currentInnings, nextBw);
        }
        continue;
      }

      if (ev.eventType === 'RETIRE_HURT' || ev.eventType === 'RETIRE_OUT') {
        const isOutRetirement = ev.eventType === 'RETIRE_OUT';
        const hurtName = ev.actorName || p.batter || currentInnings.striker;
        const hurtBatter = ensureBatter(currentInnings, hurtName);
        if (isOutRetirement) {
          hurtBatter.isOut = true;
          hurtBatter.dismissalText = 'retired out';
          currentInnings.wickets += 1;
          currentInnings.fallOfWickets.push({
            wicketNo: currentInnings.wickets,
            score: currentInnings.runs,
            over: currentInnings.oversDisplay,
            batter: hurtName,
          });
        } else {
          hurtBatter.dismissalText = 'retired hurt';
        }
        if (p.nextBatter) {
          if (hurtName === currentInnings.striker) currentInnings.striker = p.nextBatter;
          else currentInnings.nonStriker = p.nextBatter;
          ensureBatter(currentInnings, p.nextBatter);
        }
        continue;
      }

      if (ev.eventType === 'RETURN_RETIRED_HURT') {
        const retName = eventActor(ev, p);
        const card = ensureBatter(currentInnings, retName);
        card.isOut = false;
        card.dismissalText = undefined;
        const strikerCard = currentInnings.battingCard.find((b: any) => b.playerName === currentInnings.striker);
        if (strikerCard && (strikerCard.isOut || strikerCard.dismissalText)) {
          currentInnings.striker = retName;
        } else {
          currentInnings.nonStriker = retName;
        }
        continue;
      }

      if (ev.eventType === 'SET_PLAYERS') {
        if (p.striker) {
          currentInnings.striker = p.striker;
          ensureBatter(currentInnings, p.striker);
        }
        if (p.nonStriker) {
          currentInnings.nonStriker = p.nonStriker;
          ensureBatter(currentInnings, p.nonStriker);
        }
        if (p.bowler) {
          currentInnings.currentBowler = p.bowler;
          ensureBowler(currentInnings, p.bowler);
        }
        continue;
      }

      if (ev.eventType === 'BALL') {
        const strikerName = ev.actorName || p.striker || currentInnings.striker;
        const bowlerName = ev.secondaryActorName || p.bowler || currentInnings.currentBowler;
        if (strikerName === currentInnings.nonStriker && currentInnings.striker !== strikerName) {
          currentInnings.nonStriker = currentInnings.striker;
        }
        currentInnings.striker = strikerName;
        currentInnings.currentBowler = bowlerName;

        const batter = ensureBatter(currentInnings, strikerName);
        batter.isOut = false;
        if (batter.dismissalText === 'retired hurt') batter.dismissalText = undefined;
        ensureBatter(currentInnings, currentInnings.nonStriker);
        const bowler = ensureBowler(currentInnings, bowlerName);

        const runsOffBat = Number(p.runsOffBat ?? ev.value ?? 0);
        const isWide = Boolean(p.isWide);
        const isNoBall = Boolean(p.isNoBall);
        const isBye = Boolean(p.isBye);
        const isLegBye = Boolean(p.isLegBye);
        const isPenalty = Boolean(p.isPenalty);
        const isWicket = Boolean(p.isWicket);
        const extraRuns = Number(p.extraRuns ?? (isWide || isNoBall ? 1 : 0));

        const isLegalDelivery = !isWide && !isNoBall && !isPenalty;
        const totalBallRuns = runsOffBat + extraRuns;

        currentInnings.runs += totalBallRuns;
        currentPartnershipRuns += totalBallRuns;
        if (isLegalDelivery) currentPartnershipBalls += 1;

        if (isWide) {
          currentInnings.extras.wides += totalBallRuns;
          bowler.wides = (bowler.wides || 0) + 1;
        }
        if (isNoBall) {
          currentInnings.extras.noBalls += extraRuns;
          bowler.noBalls = (bowler.noBalls || 0) + 1;
        }
        if (isBye) currentInnings.extras.byes += runsOffBat;
        if (isLegBye) currentInnings.extras.legByes += runsOffBat;
        if (isPenalty) currentInnings.extras.penalty += totalBallRuns;

        if (!isWide && !isPenalty) {
          batter.balls += 1;
        }
        if (!isWide && !isBye && !isLegBye && !isPenalty) {
          batter.runs += runsOffBat;
          if (runsOffBat === 4) batter.fours += 1;
          if (runsOffBat === 6) batter.sixes += 1;
        }
        batter.strikeRate = batter.balls > 0 ? Number(((batter.runs / batter.balls) * 100).toFixed(1)) : 0;

        if (!isBye && !isLegBye && !isPenalty) {
          bowler.runsConceded += totalBallRuns;
          overBowlerRuns += totalBallRuns;
        }
        overBowlerName = bowlerName;

        const ballTag = isWicket
          ? 'W'
          : isWide
          ? `${totalBallRuns > 1 ? totalBallRuns : ''}Wd`
          : isNoBall
          ? `${runsOffBat > 0 ? runsOffBat : ''}Nb`
          : isBye
          ? `${runsOffBat}B`
          : isLegBye
          ? `${runsOffBat}Lb`
          : String(runsOffBat);
        overBallsNotation.push(ballTag);

        if (isLegalDelivery) {
          currentInnings.legalBalls += 1;
          currentInnings.oversDisplay = formatOversCustom(currentInnings.legalBalls, ballsPerOver);
          bowler.balls += 1;
          bowler.overs = formatOversCustom(bowler.balls, ballsPerOver);
          if (totalBallRuns === 0 && !isWicket) {
            bowler.dotBalls = (bowler.dotBalls || 0) + 1;
            currentInnings.dotBalls += 1;
          }
          if (runsOffBat === 4 || runsOffBat === 6) {
            currentInnings.ballsSinceLastBoundary = 0;
          } else {
            currentInnings.ballsSinceLastBoundary += 1;
          }
          overLegalBalls += 1;
          if (overLegalBalls === ballsPerOver) {
            if (overBowlerRuns === 0 && overBowlerName === bowlerName) {
              bowler.maidens += 1;
            }
            currentInnings.overSummaries.push({
              overNumber: Math.floor(currentInnings.legalBalls / ballsPerOver),
              bowler: bowlerName,
              runs: overBowlerRuns,
              balls: [...overBallsNotation],
            });
            currentInnings.lastCompletedOverBowler = bowlerName;
            overLegalBalls = 0;
            overBowlerRuns = 0;
            overBallsNotation = [];
          }
        }

        if (p.shotZone && runsOffBat > 0) {
          currentInnings.shotZones[p.shotZone] = (currentInnings.shotZones[p.shotZone] || 0) + runsOffBat;
          const bShot = batter as any;
          bShot.shotZones = bShot.shotZones || {};
          bShot.shotZones[p.shotZone] = (bShot.shotZones[p.shotZone] || 0) + runsOffBat;
        }

        currentInnings.runRate =
          currentInnings.legalBalls > 0
            ? Number(((currentInnings.runs / currentInnings.legalBalls) * ballsPerOver).toFixed(2))
            : 0;

        if (isWicket) {
          const normWt = normalizeDismissalType(p.wicketType);
          const fName = String(p.fielder || p.fielderName || '').trim();
          const outBatterName = p.dismissedBatter || strikerName;
          const outBatter = ensureBatter(currentInnings, outBatterName);
          outBatter.isOut = true;
          const bowlRoster = currentInnings.battingTeam === ctx.team1Name ? ctx.team2Lineup : ctx.team1Lineup;
          const autoKeeper =
            normWt === 'Stumped' && !fName
              ? bowlRoster.find((lp) => lp.isWicketkeeper)?.playerName || ''
              : '';
          const effectiveFielder =
            normWt === 'Caught & Bowled' ? bowlerName : normWt === 'Stumped' ? fName || autoKeeper : fName;

          outBatter.dismissalText = formatDismissalText({
            wicketType: normWt,
            fielder: effectiveFielder,
            bowler: bowlerName,
            directHit: Boolean(p.directHit),
          });

          if (!NON_BOWLER_WICKETS.has(normWt)) {
            bowler.wickets += 1;
          }

          if (normWt === 'Caught & Bowled') {
            ensureFielder(bowlerName).catches += 1;
          } else if (normWt === 'Caught') {
            const catcher = effectiveFielder || bowlerName;
            if (catcher) ensureFielder(catcher).catches += 1;
          } else if (normWt === 'Run Out') {
            if (effectiveFielder) ensureFielder(effectiveFielder).runOuts += 1;
          } else if (normWt === 'Stumped') {
            if (effectiveFielder) ensureFielder(effectiveFielder).stumpings += 1;
          }

          currentInnings.wickets += 1;
          currentInnings.fallOfWickets.push({
            wicketNo: currentInnings.wickets,
            score: currentInnings.runs,
            over: currentInnings.oversDisplay,
            batter: outBatterName,
          });
          currentInnings.partnerships.push({
            wicketNo: currentInnings.wickets,
            runs: currentPartnershipRuns,
            balls: currentPartnershipBalls,
            batters: [currentInnings.striker, currentInnings.nonStriker],
          });
          currentPartnershipRuns = 0;
          currentPartnershipBalls = 0;

          if (p.nextBatter) {
            if (outBatterName === currentInnings.striker) {
              currentInnings.striker = p.nextBatter;
            } else {
              currentInnings.nonStriker = p.nextBatter;
            }
            ensureBatter(currentInnings, p.nextBatter);
          }
        }

        const bowlerOversFloat = bowler.balls / ballsPerOver;
        bowler.economy = bowlerOversFloat > 0 ? Number((bowler.runsConceded / bowlerOversFloat).toFixed(2)) : 0;

        const physicalRuns = runsOffBat + (isWide ? Math.max(0, extraRuns - 1) : 0);
        if (physicalRuns % 2 === 1 && !isWicket) {
          const tmp = currentInnings.striker;
          currentInnings.striker = currentInnings.nonStriker;
          currentInnings.nonStriker = tmp;
        }
        if (isLegalDelivery && currentInnings.legalBalls % ballsPerOver === 0) {
          const tmp = currentInnings.striker;
          currentInnings.striker = currentInnings.nonStriker;
          currentInnings.nonStriker = tmp;
        }

        const targetChased = currentInnings.target != null && currentInnings.runs >= currentInnings.target;
        if (
          currentInnings.wickets >= wicketsLimit ||
          currentInnings.legalBalls >= maxOvers * ballsPerOver ||
          targetChased
        ) {
          currentInnings.isCompleted = true;
        }
      }
    }

    currentInnings.currentOverBalls = [...overBallsNotation];
    (currentInnings as any).currentPartnership = {
      runs: currentPartnershipRuns,
      balls: currentPartnershipBalls,
      batters: [currentInnings.striker, currentInnings.nonStriker].filter(Boolean),
    };

    const hasRainEvent = activeEvents.some(
      (ev) => ev.eventType === 'RAIN_INTERRUPTION' || ev.eventType === 'SET_DLS_TARGET'
    );

    const inn1 = inningsList.find((i) => i.battingTeam === ctx.team1Name);
    const inn2 = inningsList.find((i) => i.battingTeam === ctx.team2Name);
    const team1ScoreDisplay = inn1 ? `${inn1.runs}/${inn1.wickets} (${inn1.oversDisplay} ov)` : 'Yet to bat';
    const team2ScoreDisplay = inn2 ? `${inn2.runs}/${inn2.wickets} (${inn2.oversDisplay} ov)` : 'Yet to bat';

    let winnerName: string | null = null;
    let resultSummary: string | null = null;
    if (inningsList.length >= 2) {
      const firstInn = inningsList[0];
      const secondInn = inningsList[1];
      const targetScore = secondInn.target || firstInn.runs + 1;
      if (secondInn.runs >= targetScore) {
        winnerName = secondInn.battingTeam;
        resultSummary = `${secondInn.battingTeam} won by ${Math.max(1, wicketsLimit - secondInn.wickets)} wickets`;
      } else if (targetStatus === 'COMPLETED' || secondInn.isCompleted) {
        if (firstInn.runs > secondInn.runs) {
          winnerName = firstInn.battingTeam;
          resultSummary = `${firstInn.battingTeam} won by ${firstInn.runs - secondInn.runs} runs`;
        } else {
          resultSummary = 'Match Tied';
        }
      } else if (secondInn.target) {
        const needed = Math.max(0, secondInn.target - secondInn.runs);
        const ballsLeft = Math.max(0, maxOvers * ballsPerOver - secondInn.legalBalls);
        resultSummary = `${secondInn.battingTeam} need ${needed} runs from ${ballsLeft} balls`;
      }
    }

    const totalMatchBalls = maxOvers * ballsPerOver;
    const crr = currentInnings.legalBalls > 0 ? (currentInnings.runs / currentInnings.legalBalls) * ballsPerOver : 0;
    const projectedScore =
      inningsList.length === 1 && currentInnings.legalBalls >= ballsPerOver && !currentInnings.isCompleted
        ? Math.min(totalMatchBalls * 6, Math.round(crr * maxOvers))
        : null;

    // DLS Par Score is STRICTLY gated on an actual RAIN_INTERRUPTION or SET_DLS_TARGET event.
    // Never invent a fake DLS par score during a normal dry match.
    let dlsParScore: number | null = null;
    if (hasRainEvent && inningsList.length >= 2) {
      const firstInn = inningsList[0];
      const secondInn = inningsList[1];
      const ballFrac = Math.min(1, secondInn.legalBalls / Math.max(1, totalMatchBalls));
      const wicketPenalty = Math.min(0.65, secondInn.wickets * 0.065);
      const resourceUsed = Math.min(1, ballFrac * 0.68 + wicketPenalty * 0.32);
      dlsParScore = Math.round(firstInn.runs * resourceUsed);
    }

    // Win Probability is hidden by default unless rules.showWinPredictor === true AND sanity checks pass.
    let winProbability: { team1: number; team2: number; modelLabel: string } | null = null;
    if (rules.showWinPredictor === true) {
      let winProbTeam1 = 50;
      let sanityOk = true;
      if (winnerName) {
        winProbTeam1 = winnerName === ctx.team1Name ? 100 : 0;
      } else if (inningsList.length >= 2) {
        const firstInn = inningsList[0];
        const secondInn = inningsList[1];
        const ballsLeft = Math.max(0, totalMatchBalls - secondInn.legalBalls);
        const wicketsLeft = Math.max(0, wicketsLimit - secondInn.wickets);
        const needed = Math.max(0, (secondInn.target || firstInn.runs + 1) - secondInn.runs);
        const rrr = ballsLeft > 0 ? (needed / ballsLeft) * ballsPerOver : 99;
        // Sanity-based chase probability: depends on RRR and wickets in hand, NOT bogus dry-match DLS par.
        const raw = 50 + (8 - rrr) * 5 + (wicketsLeft - 5) * 4;
        if (!Number.isFinite(raw)) {
          sanityOk = false;
        } else {
          const chaseProb = Math.max(5, Math.min(95, Math.round(raw)));
          winProbTeam1 = secondInn.battingTeam === ctx.team1Name ? chaseProb : 100 - chaseProb;
        }
      } else if (currentInnings.legalBalls >= ballsPerOver) {
        const raw = 50 + (crr - 7.5) * 4 - currentInnings.wickets * 3;
        if (!Number.isFinite(raw)) {
          sanityOk = false;
        } else {
          const batAdvantage = Math.max(15, Math.min(85, Math.round(raw)));
          winProbTeam1 = currentInnings.battingTeam === ctx.team1Name ? batAdvantage : 100 - batAdvantage;
        }
      } else {
        sanityOk = false;
      }
      if (sanityOk) {
        winProbability = {
          team1: winProbTeam1,
          team2: 100 - winProbTeam1,
          modelLabel: 'Simple Run-Rate Model (Beta)',
        };
      }
    }

    const playerStats = this.buildCricketPlayerStats(inningsList, fieldingMap, [
      ...ctx.team1Lineup,
      ...ctx.team2Lineup,
    ]);

    return {
      team1ScoreDisplay,
      team2ScoreDisplay,
      winnerName,
      resultSummary,
      playerStats,
      teamStats: {
        team1: { runs: inn1?.runs || 0, wickets: inn1?.wickets || 0, runRate: inn1?.runRate || 0 },
        team2: { runs: inn2?.runs || 0, wickets: inn2?.wickets || 0, runRate: inn2?.runRate || 0 },
      },
      state: {
        maxOvers,
        ballsPerOver,
        wicketsLimit,
        currentInningsNumber: currentInnings.inningsNumber,
        innings: inningsList,
        projectedScore,
        dlsParScore,
        hasRainEvent,
        dlsEdition: hasRainEvent ? 'MANUAL_FALLBACK' : null,
        ...this.computeAdditiveV3State(ctx, activeEvents, rules, currentInnings, ballsPerOver),
        winProbability,
      },
    };
  }

  private buildCricketPlayerStats(
    inningsList: any[],
    fieldingMap: Record<string, { catches: number; runOuts: number; stumpings: number }>,
    allLineup: LineupPlayerInput[]
  ): Record<string, Record<string, any>> {
    const stats: Record<string, Record<string, any>> = {};
    const lineupByName = new Map(
      allLineup.map((lp) => [lp.playerName.trim().toLowerCase(), lp])
    );
    const attachMeta = (name: string) => {
      const lp = lineupByName.get(name.trim().toLowerCase());
      return lp?.athleteProfileId ? { athleteProfileId: lp.athleteProfileId } : {};
    };

    for (const inn of inningsList || []) {
      for (const b of inn.battingCard || []) {
        const prev = stats[b.playerName] || attachMeta(b.playerName);
        const mergedZones: Record<string, number> = { ...(prev.shotZones || {}) };
        for (const [zKey, zVal] of Object.entries((b as any).shotZones || {})) {
          mergedZones[zKey] = (mergedZones[zKey] || 0) + Number(zVal || 0);
        }
        const batted = (b.balls || 0) > 0 || (b.runs || 0) > 0 || Boolean(b.isOut);
        const batRuns = Number(b.runs || 0);
        stats[b.playerName] = {
          ...prev,
          runs: (prev.runs || 0) + batRuns,
          balls: (prev.balls || 0) + Number(b.balls || 0),
          fours: (prev.fours || 0) + Number(b.fours || 0),
          sixes: (prev.sixes || 0) + Number(b.sixes || 0),
          inningsBatted: (prev.inningsBatted || 0) + (batted ? 1 : 0),
          dismissals: (prev.dismissals || 0) + (b.isOut ? 1 : 0),
          notOuts: (prev.notOuts || 0) + (!b.isOut && batted ? 1 : 0),
          fifties: (prev.fifties || 0) + (batRuns >= 50 && batRuns < 100 ? 1 : 0),
          hundreds: (prev.hundreds || 0) + (batRuns >= 100 ? 1 : 0),
          highestScore: Math.max(prev.highestScore || 0, batRuns),
          ...(Object.keys(mergedZones).length > 0 ? { shotZones: mergedZones } : {}),
        };
      }
      for (const bw of inn.bowlingCard || []) {
        const prev = stats[bw.playerName] || attachMeta(bw.playerName);
        stats[bw.playerName] = {
          ...prev,
          wickets: (prev.wickets || 0) + Number(bw.wickets || 0),
          runsConceded: (prev.runsConceded || 0) + Number(bw.runsConceded || 0),
          ballsBowled: (prev.ballsBowled || 0) + Number(bw.balls || 0),
          maidens: (prev.maidens || 0) + Number(bw.maidens || 0),
          wides: (prev.wides || 0) + Number((bw as any).wides || 0),
          noBalls: (prev.noBalls || 0) + Number((bw as any).noBalls || 0),
          dotBalls: (prev.dotBalls || 0) + Number((bw as any).dotBalls || 0),
        };
      }
    }

    for (const [fName, fld] of Object.entries(fieldingMap)) {
      const prev = stats[fName] || attachMeta(fName);
      stats[fName] = {
        ...prev,
        catches: (prev.catches || 0) + fld.catches,
        runOuts: (prev.runOuts || 0) + fld.runOuts,
        stumpings: (prev.stumpings || 0) + fld.stumpings,
      };
    }

    return stats;
  }

  private computeAdditiveV3State(
    ctx: MatchEngineContext,
    activeEvents: MatchEngineContext['events'],
    rules: Record<string, any>,
    currentInnings: any,
    ballsPerOver: number
  ) {
    const reviewsPerInn = Number(rules.drsReviewsPerInnings ?? (String(ctx.format).toUpperCase() === 'TEST' ? 3 : 2));
    let freeHitActive = false;
    const drsReviewsLeft = { team1: reviewsPerInn, team2: reviewsPerInn };
    const drsHistory: Array<{ teamName: string; outcome: string; originalDecision: string }> = [];
    const impact = { team1Used: false, team2Used: false, replacedOut: [] as string[], introduced: [] as string[] };
    const superOver = {
      active: false,
      inn1Runs: 0,
      inn1Wickets: 0,
      inn1Balls: 0,
      inn2Runs: 0,
      inn2Wickets: 0,
      inn2Balls: 0,
      winner: null as string | null,
      tiedAgain: false,
    };

    for (const ev of activeEvents) {
      const p = parseEventPayload(ev.payloadJson);
      if (ev.eventType === 'BALL') {
        if (p.isNoBall && rules.freeHitOnNoBall !== false) freeHitActive = true;
        else if (freeHitActive && !p.isWide && !p.isNoBall) freeHitActive = false;
      } else if (ev.eventType === 'DRS_REVIEW') {
        const outcome = String(p.outcome || 'UPHELD').toUpperCase();
        drsHistory.push({ teamName: ev.teamName || ctx.team1Name, outcome, originalDecision: String(p.originalDecision || 'OUT') });
        if (outcome === 'UPHELD') {
          if (ev.teamName === ctx.team1Name) drsReviewsLeft.team1 = Math.max(0, drsReviewsLeft.team1 - 1);
          else drsReviewsLeft.team2 = Math.max(0, drsReviewsLeft.team2 - 1);
        }
      } else if (ev.eventType === 'IMPACT_INTRODUCE') {
        const isT1 = ev.teamName === ctx.team1Name;
        if (isT1) impact.team1Used = true;
        else impact.team2Used = true;
        if (ev.actorName) impact.introduced.push(ev.actorName);
        if (ev.secondaryActorName) impact.replacedOut.push(ev.secondaryActorName);
      } else if (ev.eventType === 'SUPER_OVER_BALL') {
        superOver.active = true;
        const inn = Number(p.soInnings || 1);
        const runs = Number(p.runs ?? ev.value ?? 0);
        const legal = !p.isWide && !p.isNoBall;
        const wkt = Boolean(p.isWicket);
        if (inn === 1) {
          superOver.inn1Runs += runs;
          if (legal) superOver.inn1Balls += 1;
          if (wkt) superOver.inn1Wickets += 1;
        } else {
          superOver.inn2Runs += runs;
          if (legal) superOver.inn2Balls += 1;
          if (wkt) superOver.inn2Wickets += 1;
          if (superOver.inn2Runs > superOver.inn1Runs) superOver.winner = ev.teamName || ctx.team1Name;
          else if ((superOver.inn2Balls >= 6 || superOver.inn2Wickets >= 2) && superOver.inn2Runs === superOver.inn1Runs) {
            superOver.tiedAgain = true;
          } else if (superOver.inn2Balls >= 6 || superOver.inn2Wickets >= 2) {
            superOver.winner = ev.teamName === ctx.team1Name ? ctx.team2Name : ctx.team1Name;
          }
        }
      }
    }

    const fmt = String(ctx.format || 'T20').toUpperCase();
    const ov = Math.floor(Number(currentInnings?.legalBalls || 0) / Math.max(1, ballsPerOver)) + 1;
    let powerplayPhase = 'NON_PP';
    let maxOutsideCircle = 5;
    if (fmt === 'T20') {
      if (ov <= Number(rules.powerplayOvers ?? 6)) {
        powerplayPhase = 'PP1';
        maxOutsideCircle = 2;
      }
    } else if (fmt === 'ODI') {
      if (ov <= 10) {
        powerplayPhase = 'PP1';
        maxOutsideCircle = 2;
      } else if (ov <= 40) {
        powerplayPhase = 'PP2';
        maxOutsideCircle = 4;
      } else {
        powerplayPhase = 'PP3';
        maxOutsideCircle = 5;
      }
    }

    return { freeHitActive, powerplayPhase, maxOutsideCircle, drsReviewsLeft, drsHistory, impact, superOver };
  }

  calculateScorecard(ctx: MatchEngineContext) {
    return this.applyScoringAction(ctx, ctx.events, ctx.status).state;
  }

  calculatePlayerStatistics(ctx: MatchEngineContext): Record<string, Record<string, any>> {
    return this.applyScoringAction(ctx, ctx.events, ctx.status).playerStats || {};
  }

  calculateTeamStatistics(ctx: MatchEngineContext) {
    const out = this.applyScoringAction(ctx, ctx.events, ctx.status);
    return out.teamStats || { team1: {}, team2: {} };
  }

  validateResult(ctx: MatchEngineContext): RuleValidationResult {
    return this.validateMatchCompletion(ctx);
  }

  generateMatchSummary(ctx: MatchEngineContext): string {
    const out = this.applyScoringAction(ctx, ctx.events, ctx.status);
    return out.resultSummary || `${ctx.team1Name}: ${out.team1ScoreDisplay} vs ${ctx.team2Name}: ${out.team2ScoreDisplay}`;
  }
}

function eventActor(ev: MatchEngineContext['events'][number], p: Record<string, any>): string {
  return ev.actorName || p.batter || '';
}

// ---------- Pack #12 Pure Helpers: NRR, MVP & Caps ----------

export function computeCricketNRR(params: {
  runsScored: number;
  oversFaced: number;
  allOutBatting: boolean;
  allocatedOversBatting: number;
  runsConceded: number;
  oversBowled: number;
  allOutBowling: boolean;
  allocatedOversBowling: number;
}): number {
  const denomBat = params.allOutBatting ? params.allocatedOversBatting : params.oversFaced;
  const denomBowl = params.allOutBowling ? params.allocatedOversBowling : params.oversBowled;
  if (denomBat <= 0 || denomBowl <= 0) return 0;
  return Number((params.runsScored / denomBat - params.runsConceded / denomBowl).toFixed(3));
}

export function computeCricketMVP(stats: {
  runs?: number;
  fours?: number;
  sixes?: number;
  wickets?: number;
  maidens?: number;
  catches?: number;
  runOuts?: number;
  stumpings?: number;
  isPotm?: boolean;
  fifties?: number;
  hundreds?: number;
  fiveFors?: number;
  hatTricks?: number;
  isOut?: boolean;
}) {
  // Unified owner-anchored formula mvp_formula_v1: 1 run = 1 pt, 1 wicket = 10 pts.
  const runs = Math.max(0, stats.runs || 0);
  const breakdown = {
    runs: runs * 1,
    fours: (stats.fours || 0) * 1,
    sixes: (stats.sixes || 0) * 2,
    wickets: (stats.wickets || 0) * 10,
    maidens: (stats.maidens || 0) * 5,
    catches: (stats.catches || 0) * 5,
    runOuts: (stats.runOuts || 0) * 8,
    stumpings: (stats.stumpings || 0) * 5,
    potm: stats.isPotm ? 10 : 0,
    fifties: (stats.fifties || 0) * 10,
    hundreds: (stats.hundreds || 0) * 25,
    fiveFors: (stats.fiveFors || 0) * 25,
    hatTricks: (stats.hatTricks || 0) * 20,
    duck: stats.isOut && runs === 0 ? -5 : 0,
  };
  const total = Object.values(breakdown).reduce((a, b) => a + b, 0);
  return { total, breakdown, formulaVersion: 'mvp_formula_v1' };
}

export function computeCricketCaps(
  players: Array<{ name: string; runs: number; balls: number; wickets: number; runsConceded: number; ballsBowled: number; matches: number }>
) {
  const orangeCap = [...players].sort((a, b) => {
    if (b.runs !== a.runs) return b.runs - a.runs;
    const srA = a.balls > 0 ? a.runs / a.balls : 0;
    const srB = b.balls > 0 ? b.runs / b.balls : 0;
    if (srB !== srA) return srB - srA;
    return a.matches - b.matches;
  })[0] || null;
  const purpleCap = [...players].sort((a, b) => {
    if (b.wickets !== a.wickets) return b.wickets - a.wickets;
    const ecA = a.ballsBowled > 0 ? a.runsConceded / (a.ballsBowled / 6) : 99;
    const ecB = b.ballsBowled > 0 ? b.runsConceded / (b.ballsBowled / 6) : 99;
    if (ecA !== ecB) return ecA - ecB;
    return a.matches - b.matches;
  })[0] || null;
  return { orangeCap, purpleCap };
}
