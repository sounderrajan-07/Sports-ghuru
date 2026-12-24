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

export type KabaddiPresetKey = 'PRO_7V7' | 'WOMEN_7V7' | 'JUNIOR_SCHOOL' | 'LOCAL_CUSTOM';

export const KABADDI_PRESETS: Record<KabaddiPresetKey, Record<string, any>> = {
  PRO_7V7: {
    presetKey: 'PRO_7V7',
    label: 'Pro Kabaddi 7v7',
    playersOnCourt: 7,
    minSquadSize: 10,
    maxSquadSize: 12,
    halfMinutes: 20,
    halfTimeMinutes: 5,
    raidSeconds: 30,
    timeoutSeconds: 90,
    subWindowSeconds: 10,
    maxSubstitutions: 5,
    maxTeamTimeouts: 1,
    reviewsPerHalf: 1,
    reviewEnabled: true,
    bonusEnabled: true,
    bonusMinDefenders: 6,
    superTackleMaxDefenders: 3,
    allOutBonusPoints: 2,
    doOrDieEnabled: true,
    doOrDieEmptyLimit: 2,
    tieBreakerEnabled: true,
    tieBreakerType: '5_RAID_SHOOTOUT',
    shootoutRaidsPerTeam: 5,
    leaguePointsMode: 'PKL12_2_0', // Win=2, Loss=0 | CLASSIC_5_3_1_0
    requireCaptain: true,
    requireViceCaptain: false,
  },
  WOMEN_7V7: {
    presetKey: 'WOMEN_7V7',
    label: 'Women 7v7 (15+15)',
    playersOnCourt: 7,
    minSquadSize: 10,
    maxSquadSize: 12,
    halfMinutes: 15,
    halfTimeMinutes: 5,
    raidSeconds: 30,
    timeoutSeconds: 90,
    subWindowSeconds: 10,
    maxSubstitutions: 5,
    maxTeamTimeouts: 1,
    reviewsPerHalf: 1,
    reviewEnabled: false,
    bonusEnabled: true,
    bonusMinDefenders: 6,
    superTackleMaxDefenders: 3,
    allOutBonusPoints: 2,
    doOrDieEnabled: true,
    doOrDieEmptyLimit: 2,
    tieBreakerEnabled: true,
    tieBreakerType: '5_RAID_SHOOTOUT',
    shootoutRaidsPerTeam: 5,
    leaguePointsMode: 'PKL12_2_0',
    requireCaptain: true,
    requireViceCaptain: false,
  },
  JUNIOR_SCHOOL: {
    presetKey: 'JUNIOR_SCHOOL',
    label: 'Junior / School',
    playersOnCourt: 7,
    minSquadSize: 9,
    maxSquadSize: 12,
    halfMinutes: 15,
    halfTimeMinutes: 5,
    raidSeconds: 30,
    timeoutSeconds: 60,
    subWindowSeconds: 10,
    maxSubstitutions: 5,
    maxTeamTimeouts: 1,
    reviewsPerHalf: 0,
    reviewEnabled: false,
    bonusEnabled: true,
    bonusMinDefenders: 6,
    superTackleMaxDefenders: 3,
    allOutBonusPoints: 2,
    doOrDieEnabled: true,
    doOrDieEmptyLimit: 2,
    tieBreakerEnabled: true,
    tieBreakerType: '5_RAID_SHOOTOUT',
    shootoutRaidsPerTeam: 5,
    leaguePointsMode: 'CLASSIC_5_3_1_0',
    requireCaptain: true,
    requireViceCaptain: false,
  },
  LOCAL_CUSTOM: {
    presetKey: 'LOCAL_CUSTOM',
    label: 'Local / Mat Custom',
    playersOnCourt: 7,
    minSquadSize: 7,
    maxSquadSize: 14,
    halfMinutes: 15,
    halfTimeMinutes: 5,
    raidSeconds: 30,
    timeoutSeconds: 60,
    subWindowSeconds: 10,
    maxSubstitutions: 5,
    maxTeamTimeouts: 1,
    reviewsPerHalf: 0,
    reviewEnabled: false,
    bonusEnabled: true,
    bonusMinDefenders: 6,
    superTackleMaxDefenders: 3,
    allOutBonusPoints: 2,
    doOrDieEnabled: true,
    doOrDieEmptyLimit: 2,
    tieBreakerEnabled: true,
    tieBreakerType: '5_RAID_SHOOTOUT',
    shootoutRaidsPerTeam: 5,
    leaguePointsMode: 'PKL12_2_0',
    requireCaptain: true,
    requireViceCaptain: false,
  },
};

export function resolveKabaddiPreset(format?: string): Record<string, any> {
  const f = String(format || '').toUpperCase();
  if (f.includes('WOMEN')) return { ...KABADDI_PRESETS.WOMEN_7V7 };
  if (f.includes('JUNIOR') || f.includes('SCHOOL')) return { ...KABADDI_PRESETS.JUNIOR_SCHOOL };
  if (f.includes('LOCAL') || f.includes('CUSTOM') || f.includes('MAT')) return { ...KABADDI_PRESETS.LOCAL_CUSTOM };
  return { ...KABADDI_PRESETS.PRO_7V7 };
}

export type KabaddiLeaguePointsMode = 'PKL12_2_0' | 'CLASSIC_5_3_1_0';

export function computeKabaddiLeaguePoints(
  team1Score: number,
  team2Score: number,
  mode: string = 'PKL12_2_0',
  winnerName?: string | null,
  team1Name?: string,
  team2Name?: string
): { mode: KabaddiLeaguePointsMode; team1: number; team2: number } {
  const normalizedMode: KabaddiLeaguePointsMode =
    String(mode || '').toUpperCase() === 'CLASSIC_5_3_1_0' ? 'CLASSIC_5_3_1_0' : 'PKL12_2_0';
  const t1Won = Boolean(winnerName && team1Name && winnerName === team1Name) || team1Score > team2Score;
  const t2Won = Boolean(winnerName && team2Name && winnerName === team2Name) || team2Score > team1Score;

  if (normalizedMode === 'CLASSIC_5_3_1_0') {
    if (t1Won && !t2Won) {
      return { mode: normalizedMode, team1: 5, team2: team1Score - team2Score <= 7 ? 1 : 0 };
    }
    if (t2Won && !t1Won) {
      return { mode: normalizedMode, team1: team2Score - team1Score <= 7 ? 1 : 0, team2: 5 };
    }
    return { mode: normalizedMode, team1: 3, team2: 3 };
  }

  // Default PKL Season 12: Win = 2, Loss = 0 (Tie before tie-breaker = 1 each)
  if (t1Won && !t2Won) return { mode: normalizedMode, team1: 2, team2: 0 };
  if (t2Won && !t1Won) return { mode: normalizedMode, team1: 0, team2: 2 };
  return { mode: normalizedMode, team1: 1, team2: 1 };
}

export class KabaddiRuleEngine implements SportRuleEngine {
  readonly sport = 'Kabaddi';
  readonly version = '3.0.0';

  getDefaultRules(
    format: string,
    profileType: RuleProfileType = 'OFFICIAL',
    overrides: Record<string, any> = {}
  ): Record<string, any> {
    const preset = resolveKabaddiPreset(format);
    return {
      ...preset,
      profileType,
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

  private getRules(ctx: MatchEngineContext): Record<string, any> {
    return Object.keys(ctx.ruleSnapshot || {}).length
      ? { ...KABADDI_PRESETS.PRO_7V7, ...ctx.ruleSnapshot }
      : this.getDefaultRules(ctx.format, ctx.ruleProfileType, ctx.rulesConfig);
  }

  validateScoringAction(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    const out = this.applyScoringAction(ctx, ctx.events, ctx.status);
    const st = out.state;
    const rules = this.getRules(ctx);
    const p = event.payload || {};

    if (event.eventType === 'HALF_TIME' || event.eventType === 'SECOND_HALF' || event.eventType === 'FULL_TIME') {
      return this.validatePeriodTransition(ctx, event);
    }

    if (event.eventType === 'RAID_START' && st.timeoutActive) {
      return fail('TIMEOUT_ACTIVE', 'Cannot start a raid while a time-out is active.');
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
      const raidRunning = Boolean(p.duringRaid || ctx.rulesConfig?.serverClocks?.raid?.running);
      if (raidRunning) {
        return fail('RAID_IN_PROGRESS', 'Substitutions are only allowed during a stoppage after the active raid ends.');
      }
      if (!off || !on) return fail('SUB_PLAYERS_REQUIRED', 'Exiting and entering players are required.');
      const maxSubs = Number(rules.maxSubstitutions ?? 5);
      const isInjuryException = Boolean(p.injuryException && p.officialApproval);
      if (side.subsUsed >= maxSubs && !isInjuryException) {
        return fail(
          'SUB_LIMIT_REACHED',
          `${event.teamName} has reached the maximum ${maxSubs} substitutions. Official injury-exception approval is required to exceed this limit.`
        );
      }
      if (side.disqualifiedPlayers.includes(off) || side.suspendedPlayers.includes(off)) {
        return fail('PLAYER_SUSPENDED', `"${off}" is suspended/disqualified and cannot be substituted.`);
      }
      if (!side.activePlayers.includes(off)) {
        return fail('INVALID_KABADDI_ENTRY', `Invalid player entry: "${off}" is not active on the mat and must be revived before substitution.`);
      }
      if (side.disqualifiedPlayers.includes(on) || side.suspendedPlayers.includes(on)) {
        return fail('PLAYER_SUSPENDED', `"${on}" is suspended/disqualified and cannot enter the mat.`);
      }
      if (!side.benchPlayers.includes(on)) {
        return fail('NOT_A_SUBSTITUTE', `"${on}" is not an eligible substitute on the bench.`);
      }
      return ok();
    }

    if (event.eventType === 'TIMEOUT') {
      const raidRunning = Boolean(p.duringRaid || ctx.rulesConfig?.serverClocks?.raid?.running);
      if (raidRunning) {
        return fail('TIMEOUT_BLOCKED_DURING_RAID', 'Cannot call a team time-out while a live raid is in progress.');
      }
      const maxTo = Number(rules.maxTeamTimeouts ?? 1);
      if (side.timeoutsUsed >= maxTo) {
        return fail('TIMEOUT_LIMIT_REACHED', `${event.teamName} has already used all ${maxTo} team time-out(s).`);
      }
      return ok();
    }

    if (event.eventType === 'CARD') {
      const color = String(p.cardColor || 'GREEN').toUpperCase();
      if (!['GREEN', 'YELLOW', 'RED'].includes(color)) {
        return fail('INVALID_CARD_COLOR', `Unsupported card color "${color}". Use GREEN, YELLOW, or RED.`);
      }
      return ok();
    }

    if (event.eventType === 'CARD_RELEASE') {
      const targetName = p.playerName || event.actorName;
      if (targetName && side.disqualifiedPlayers.includes(targetName)) {
        return fail('PLAYER_DISQUALIFIED_NO_RELEASE', `"${targetName}" received a RED card (disqualified) and cannot return to the match.`);
      }
      return ok();
    }

    if (event.eventType === 'REVIEW') {
      if (!rules.reviewEnabled) {
        return fail('REVIEW_DISABLED', 'Captain review/referral is disabled for this match preset.');
      }
      if (side.reviewsLeft <= 0) {
        return fail('NO_REVIEWS_LEFT', `${event.teamName} has no reviews remaining this half.`);
      }
      const outcome = String(p.outcome || '').toUpperCase();
      if (outcome && !['SUCCESSFUL', 'UNSUCCESSFUL', 'RETAINED'].includes(outcome)) {
        return fail('INVALID_REVIEW_OUTCOME', `Review outcome must be SUCCESSFUL, UNSUCCESSFUL, or RETAINED.`);
      }
      return ok();
    }

    if (event.eventType === 'SHOOTOUT_RAID' || event.eventType === 'GOLDEN_RAID') {
      if (rules.tieBreakerEnabled === false) {
        return fail('TIE_BREAKER_DISABLED', 'Tie-breaker shootout is disabled for this match preset.');
      }
      if (event.eventType === 'SHOOTOUT_RAID') {
        const shootoutLimit = Number(rules.shootoutRaidsPerTeam ?? 5);
        if (side.shootoutRaids >= shootoutLimit) {
          return fail('SHOOTOUT_LIMIT_REACHED', `${event.teamName} has already completed all ${shootoutLimit} shootout raids.`);
        }
        if (event.actorName && event.actorName !== event.teamName && side.shootoutRaiders.includes(event.actorName)) {
          return fail('SHOOTOUT_DUPLICATE_RAIDER', `"${event.actorName}" has already raided in the 5-raid shootout. Nominate 5 different raiders.`);
        }
      }
      return ok();
    }

    if (enforceLineup && event.actorName && event.actorName !== event.teamName) {
      if (side.disqualifiedPlayers.includes(event.actorName) || side.suspendedPlayers.includes(event.actorName)) {
        return fail('PLAYER_SUSPENDED', `"${event.actorName}" is currently suspended/disqualified.`);
      }
      if (side.outQueue.includes(event.actorName)) {
        return fail(
          'PLAYER_OUT_ON_MAT',
          `Invalid player entry: "${event.actorName}" is currently out and must be revived or replaced before participating.`
        );
      }
    }

    if (event.eventType === 'SUPER_TACKLE') {
      const maxDef = Number(rules.superTackleMaxDefenders ?? 3);
      if (side.onMat > maxDef || side.onMat < 1) {
        return fail(
          'SUPER_TACKLE_ILLEGAL',
          `Super Tackle is only legal when the defending team has 1-${maxDef} players on the mat (currently ${side.onMat}).`
        );
      }
    }

    if (event.eventType === 'BONUS_POINT') {
      if (rules.bonusEnabled === false) {
        return fail('BONUS_DISABLED', 'Bonus points are disabled for this match preset.');
      }
      const minDef = Number(rules.bonusMinDefenders ?? 6);
      if (opp.onMat < minDef) {
        return fail(
          'BONUS_POINT_ILLEGAL',
          `Bonus point requires at least ${minDef} opposing defenders on the mat (currently ${opp.onMat}).`
        );
      }
    }

    if (event.eventType === 'RAID_RESULT' && p.bonusTaken) {
      const minDef = Number(rules.bonusMinDefenders ?? 6);
      if (rules.bonusEnabled === false) {
        return fail('BONUS_DISABLED', 'Bonus points are disabled for this match preset.');
      }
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
    const order = ['1st Half', 'Half Time', '2nd Half', 'Full Time', 'Tie-Breaker', 'Golden Raid'];
    const map: Record<string, string> = {
      HALF_TIME: 'Half Time',
      SECOND_HALF: '2nd Half',
      FULL_TIME: 'Full Time',
    };
    const nextH = map[event.eventType];
    if (!nextH || order.indexOf(nextH) <= order.indexOf(st.half)) {
      return fail('INVALID_PERIOD_ORDER', `Cannot transition Kabaddi period from "${st.half}" via ${event.eventType}.`);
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
    const maxOnMat = Number(rules.playersOnCourt) || 7;
    const bonusMinDef = Number(rules.bonusMinDefenders ?? 6);
    const superTackleMaxDef = Number(rules.superTackleMaxDefenders ?? 3);
    const doOrDieLimit = Number(rules.doOrDieEmptyLimit ?? 2);
    const reviewsPerHalf = Number(rules.reviewsPerHalf ?? 1);
    const allOutPts = Number(rules.allOutBonusPoints ?? 2);

    const activeEvents = events.filter((e) => !e.isReverted).sort((a, b) => a.sequenceNo - b.sequenceNo);

    const makeTeam = (lineup: LineupPlayerInput[]) => {
      const starters = lineup
        .filter((p) => p.lineupStatus !== 'SUBSTITUTE' && p.lineupStatus !== 'INELIGIBLE')
        .map((p) => p.playerName);
      const bench = lineup.filter((p) => p.lineupStatus === 'SUBSTITUTE').map((p) => p.playerName);
      return {
        total: 0,
        raid: 0,
        tackle: 0,
        bonus: 0,
        allOut: 0,
        technical: 0,
        onMat: maxOnMat,
        activePlayers: [...starters],
        outQueue: [] as string[],
        outPlayers: [] as string[], // Alias for console compatibility
        benchPlayers: [...bench],
        suspendedPlayers: [] as string[],
        disqualifiedPlayers: [] as string[],
        subsUsed: 0,
        maxSubstitutions: Number(rules.maxSubstitutions ?? 5),
        subsRemaining: Number(rules.maxSubstitutions ?? 5),
        timeoutsUsed: 0,
        maxTeamTimeouts: Number(rules.maxTeamTimeouts ?? 1),
        timeoutsRemaining: Number(rules.maxTeamTimeouts ?? 1),
        reviewsLeft: rules.reviewEnabled ? reviewsPerHalf : 0,
        consecutiveEmptyRaids: 0,
        doOrDieActive: false,
        bonusActive: true,
        superTackleActive: false,
        shootoutScore: 0,
        shootoutRaids: 0,
        shootoutRaiders: [] as string[],
      };
    };

    const stats = {
      team1: makeTeam(ctx.team1Lineup),
      team2: makeTeam(ctx.team2Lineup),
    };

    let half = '1st Half';
    let timeoutActive = false;
    let tossWinner: string | null = null;
    let tossChoice: string | null = null;
    let firstHalfRaider: string | null = null;
    let secondHalfRaider: string | null = null;
    let shootoutWinner: string | null = null;
    let goldenRaidTossWinner: string | null = null;
    let allOutAutoAwarded = false;
    const cardHistory: Array<{
      playerName: string;
      teamName: string;
      cardColor: string;
      reason: string;
      durationSeconds: number;
      active: boolean;
      noReplacement: boolean;
    }> = [];
    const reviewHistory: Array<{
      teamName: string;
      outcome: string;
      reason: string;
      decision: string;
      retained: boolean;
    }> = [];

    const playerStats: Record<string, Record<string, any>> = {};
    const playerTeamMap: Record<string, string> = {};
    const ensureP = (name?: string | null, teamName?: string | null) => {
      if (!name || name === ctx.team1Name || name === ctx.team2Name) return null;
      if (teamName && !playerTeamMap[name]) playerTeamMap[name] = teamName;
      if (!playerStats[name]) {
        playerStats[name] = {
          teamName: playerTeamMap[name] || teamName || null,
          raids: 0,
          successfulRaids: 0,
          emptyRaids: 0,
          doOrDieRaids: 0,
          doOrDieSuccess: 0,
          doOrDieSuccessPct: 0,
          raidSuccessPct: 0,
          raidPoints: 0,
          touchPoints: 0,
          bonusPoints: 0,
          totalPoints: 0,
          superRaids: 0,
          perfectRaids: 0,
          tackles: 0,
          tacklePoints: 0,
          superTackles: 0,
          allOutsInflicted: 0,
          allOutsConceded: 0,
          outs: 0,
          revivals: 0,
          super10: false,
          high5: false,
          mvpScore: 0,
        };
      } else if (teamName && !playerStats[name].teamName) {
        playerStats[name].teamName = teamName;
      }
      return playerStats[name];
    };

    const momentumTimeline: Array<{
      seq: number;
      eventType: string;
      teamName: string | null;
      team1Score: number;
      team2Score: number;
      delta: number;
      label: string;
      isHighlight: boolean;
    }> = [];
    const teamExtra = {
      team1: { totalRaids: 0, emptyRaids: 0, doOrDieRaids: 0, doOrDieSuccess: 0, superRaids: 0, superTackles: 0 },
      team2: { totalRaids: 0, emptyRaids: 0, doOrDieRaids: 0, doOrDieSuccess: 0, superRaids: 0, superTackles: 0 },
    };

    const syncFlags = () => {
      const maxSubs = Number(rules.maxSubstitutions ?? 5);
      const maxTo = Number(rules.maxTeamTimeouts ?? 1);
      stats.team1.outPlayers = [...stats.team1.outQueue];
      stats.team2.outPlayers = [...stats.team2.outQueue];
      stats.team1.subsRemaining = Math.max(0, maxSubs - stats.team1.subsUsed);
      stats.team2.subsRemaining = Math.max(0, maxSubs - stats.team2.subsUsed);
      stats.team1.timeoutsRemaining = Math.max(0, maxTo - stats.team1.timeoutsUsed);
      stats.team2.timeoutsRemaining = Math.max(0, maxTo - stats.team2.timeoutsUsed);
      stats.team1.doOrDieActive = Boolean(rules.doOrDieEnabled && stats.team1.consecutiveEmptyRaids >= doOrDieLimit);
      stats.team2.doOrDieActive = Boolean(rules.doOrDieEnabled && stats.team2.consecutiveEmptyRaids >= doOrDieLimit);
      stats.team1.bonusActive = Boolean(rules.bonusEnabled !== false && stats.team2.onMat >= bonusMinDef);
      stats.team2.bonusActive = Boolean(rules.bonusEnabled !== false && stats.team1.onMat >= bonusMinDef);
      stats.team1.superTackleActive = stats.team1.onMat > 0 && stats.team1.onMat <= superTackleMaxDef;
      stats.team2.superTackleActive = stats.team2.onMat > 0 && stats.team2.onMat <= superTackleMaxDef;
    };

    const eliminatePlayers = (targetSide: typeof stats.team1, count: number, specificNames: string[] = []) => {
      targetSide.onMat = Math.max(0, targetSide.onMat - count);
      for (let i = 0; i < count; i++) {
        if (targetSide.activePlayers.length === 0) break;
        const preferred = specificNames[i];
        const nameToOut =
          preferred && targetSide.activePlayers.includes(preferred)
            ? preferred
            : targetSide.activePlayers[targetSide.activePlayers.length - 1];
        targetSide.activePlayers = targetSide.activePlayers.filter((n) => n !== nameToOut);
        targetSide.outQueue.push(nameToOut);
        const ps = ensureP(nameToOut);
        if (ps) ps.outs += 1;
      }
    };

    const revivePlayers = (targetSide: typeof stats.team1, count: number) => {
      const cap = Math.max(0, maxOnMat - targetSide.disqualifiedPlayers.length);
      targetSide.onMat = Math.min(cap, targetSide.onMat + count);
      for (let i = 0; i < count; i++) {
        const back = targetSide.outQueue.shift();
        if (back) {
          targetSide.activePlayers.push(back);
          const ps = ensureP(back);
          if (ps) ps.revivals += 1;
        }
      }
    };

    for (const ev of activeEvents) {
      const p = parseEventPayload(ev.payloadJson);
      if (ev.eventType === 'TOSS') {
        tossWinner = ev.teamName || p.winnerTeam || null;
        tossChoice = p.choice || null;
        if (tossWinner && tossChoice) {
          const other = tossWinner === ctx.team1Name ? ctx.team2Name : ctx.team1Name;
          firstHalfRaider = String(tossChoice).toUpperCase().includes('RAID') ? tossWinner : other;
          secondHalfRaider = firstHalfRaider === ctx.team1Name ? ctx.team2Name : ctx.team1Name;
        }
        continue;
      }
      if (ev.eventType === 'HALF_TIME') {
        half = 'Half Time';
        timeoutActive = false;
        continue;
      }
      if (ev.eventType === 'SECOND_HALF') {
        half = '2nd Half';
        timeoutActive = false;
        if (rules.reviewEnabled) {
          stats.team1.reviewsLeft = reviewsPerHalf;
          stats.team2.reviewsLeft = reviewsPerHalf;
        }
        continue;
      }
      if (ev.eventType === 'FULL_TIME') {
        half = 'Full Time';
        timeoutActive = false;
        continue;
      }
      if (ev.eventType === 'OFFICIAL_TIMEOUT') {
        timeoutActive = Boolean(p.active !== false);
        continue;
      }
      if (ev.eventType === 'TIMEOUT_END' || ev.eventType === 'RAID_START') {
        timeoutActive = false;
        continue;
      }

      const isT1 = ev.teamName === ctx.team1Name;
      const isT2 = ev.teamName === ctx.team2Name;
      if (!isT1 && !isT2) continue;

      const side = isT1 ? stats.team1 : stats.team2;
      const opp = isT1 ? stats.team2 : stats.team1;

      if (ev.eventType === 'TIMEOUT') {
        side.timeoutsUsed += 1;
        timeoutActive = p.active !== false;
        continue;
      }

      if (ev.eventType === 'REVIEW') {
        const outcome = String(p.outcome || 'RETAINED').toUpperCase();
        const retained = outcome !== 'UNSUCCESSFUL';
        if (!retained) {
          side.reviewsLeft = Math.max(0, side.reviewsLeft - 1);
        }
        reviewHistory.push({
          teamName: ev.teamName!,
          outcome,
          reason: String(p.reason || ev.commentary || 'Raid review'),
          decision: String(p.decision || (retained ? 'Upheld / Review Retained' : 'Rejected / Review Lost')),
          retained,
        });
        continue;
      }

      if (ev.eventType === 'CARD') {
        const targetName = p.playerName || ev.actorName;
        const color = String(p.cardColor || 'GREEN').toUpperCase();
        const reason = String(p.reason || ev.commentary || 'Rule infringement');
        const durationSeconds =
          color === 'YELLOW' ? Number(p.durationSeconds ?? 120) : color === 'RED' ? 0 : 0;
        if (targetName) {
          cardHistory.push({
            playerName: targetName,
            teamName: ev.teamName!,
            cardColor: color,
            reason,
            durationSeconds,
            active: color !== 'GREEN',
            noReplacement: color === 'RED' || color === 'YELLOW',
          });
          if (color === 'RED') {
            if (!side.disqualifiedPlayers.includes(targetName)) side.disqualifiedPlayers.push(targetName);
            side.suspendedPlayers = side.suspendedPlayers.filter((n) => n !== targetName);
            side.activePlayers = side.activePlayers.filter((n) => n !== targetName);
            side.onMat = Math.max(0, side.onMat - 1);
          } else if (color === 'YELLOW') {
            if (!side.suspendedPlayers.includes(targetName)) side.suspendedPlayers.push(targetName);
          }
        }
        continue;
      }

      if (ev.eventType === 'CARD_RELEASE') {
        const targetName = p.playerName || ev.actorName;
        if (targetName) {
          side.suspendedPlayers = side.suspendedPlayers.filter((n) => n !== targetName);
          for (let i = cardHistory.length - 1; i >= 0; i--) {
            if (
              cardHistory[i].teamName === ev.teamName &&
              cardHistory[i].playerName === targetName &&
              cardHistory[i].cardColor === 'YELLOW' &&
              cardHistory[i].active
            ) {
              cardHistory[i].active = false;
              break;
            }
          }
        }
        continue;
      }

      if (ev.eventType === 'SUBSTITUTION') {
        const off = p.playerOff || ev.actorName;
        const on = p.playerOn || event.secondaryActorNameSafe(ev);
        if (off && on && side.activePlayers.includes(off)) {
          side.activePlayers = side.activePlayers.filter((n) => n !== off);
          side.benchPlayers = side.benchPlayers.filter((n) => n !== on);
          side.activePlayers.push(on);
          side.benchPlayers.push(off);
          side.subsUsed += 1;
        }
        continue;
      }

      // Tie-breaker: 5-raid shootout & Golden Raid (no outs, no revivals, only raid points count)
      if (ev.eventType === 'SHOOTOUT_RAID' || ev.eventType === 'GOLDEN_RAID') {
        half = ev.eventType === 'GOLDEN_RAID' ? 'Golden Raid' : 'Tie-Breaker';
        const pts = Math.max(0, Number(p.points ?? ev.value ?? 0));
        side.shootoutScore += pts;
        side.shootoutRaids += 1;
        if (ev.eventType === 'SHOOTOUT_RAID' && ev.actorName && ev.actorName !== ev.teamName) {
          if (!side.shootoutRaiders.includes(ev.actorName)) {
            side.shootoutRaiders.push(ev.actorName);
          }
        }
        if (ev.eventType === 'GOLDEN_RAID') {
          if (p.tossWinner) {
            goldenRaidTossWinner = String(p.tossWinner);
          }
          if (pts > 0) {
            shootoutWinner = ev.teamName!;
          } else if (p.tossWinner) {
            shootoutWinner = String(p.tossWinner);
          }
        }
        continue;
      }

      const pts = ev.value > 0 ? ev.value : 1;
      const sideKey = isT1 ? 'team1' : 'team2';
      const oppKey = isT1 ? 'team2' : 'team1';
      const ps = ensureP(ev.actorName, ev.teamName);
      const prevT1 = stats.team1.total;
      const prevT2 = stats.team2.total;
      let isHighlightEv = false;

      // Unified PKL Raid State Resolution (separates touch vs bonus vs tackle revivals!)
      if (ev.eventType === 'RAID_RESULT') {
        const wasDoOrDie = Boolean(rules.doOrDieEnabled && side.consecutiveEmptyRaids >= doOrDieLimit);
        const touchPts = Math.max(0, Number(p.touchPoints || 0));
        const bonusPts = p.bonusTaken && rules.bonusEnabled !== false && opp.onMat >= bonusMinDef ? 1 : 0;
        const techPts = Math.max(0, Number(p.technicalPoints || 0));
        const raiderOut = Boolean(p.raiderOut);
        const defenderNames: string[] = Array.isArray(p.touchedDefenders)
          ? p.touchedDefenders
          : p.tackledDefender
          ? [p.tackledDefender]
          : [];

        teamExtra[sideKey].totalRaids += 1;
        if (wasDoOrDie) teamExtra[sideKey].doOrDieRaids += 1;
        if (ps) {
          ps.raids += 1;
          if (wasDoOrDie) ps.doOrDieRaids += 1;
        }

        const totalRaidAward = touchPts + bonusPts + techPts;
        if (touchPts > 0) {
          side.total += touchPts;
          side.raid += touchPts;
          if (ps) {
            ps.raidPoints += touchPts;
            ps.touchPoints += touchPts;
          }
          eliminatePlayers(opp, touchPts, defenderNames);
          revivePlayers(side, touchPts);
        }
        if (bonusPts > 0) {
          side.total += bonusPts;
          side.raid += bonusPts;
          side.bonus += bonusPts;
          if (ps) {
            ps.raidPoints += bonusPts;
            ps.bonusPoints += bonusPts;
          }
          // CRITICAL PKL RULE: Bonus NEVER revives a teammate or eliminates a defender!
        }
        if (techPts > 0) {
          side.total += techPts;
          side.technical += techPts;
        }

        if (totalRaidAward > 0) {
          side.consecutiveEmptyRaids = 0;
          if (wasDoOrDie) teamExtra[sideKey].doOrDieSuccess += 1;
          if (totalRaidAward >= 3) {
            teamExtra[sideKey].superRaids += 1;
            isHighlightEv = true;
          }
          if (ps) {
            ps.successfulRaids += 1;
            if (wasDoOrDie) ps.doOrDieSuccess += 1;
            if (totalRaidAward >= 3) ps.superRaids += 1;
            if (bonusPts > 0 && touchPts > 0) ps.perfectRaids += 1;
          }
        }

        if (raiderOut) {
          const isSuperTackle = opp.onMat > 0 && opp.onMat <= superTackleMaxDef;
          const defPts = isSuperTackle ? 2 : 1;
          opp.total += defPts;
          opp.tackle += defPts;
          if (isSuperTackle) {
            teamExtra[oppKey].superTackles += 1;
            isHighlightEv = true;
          }
          const defActor = ensureP(p.tackledBy || ev.secondaryActorName, isT1 ? ctx.team2Name : ctx.team1Name);
          if (defActor) {
            defActor.tackles += 1;
            defActor.tacklePoints += defPts;
            if (isSuperTackle) defActor.superTackles += 1;
          }
          eliminatePlayers(side, 1, ev.actorName ? [ev.actorName] : []);
          revivePlayers(opp, 1);
          side.consecutiveEmptyRaids = 0;
        } else if (totalRaidAward === 0) {
          // Empty raid
          if (wasDoOrDie) {
            // Failed Do-or-Die: raider OUT, defence gets 1 point (or 2 if super tackle)
            const isSuperTackle = opp.onMat > 0 && opp.onMat <= superTackleMaxDef;
            const defPts = isSuperTackle ? 2 : 1;
            opp.total += defPts;
            opp.tackle += defPts;
            if (isSuperTackle) teamExtra[oppKey].superTackles += 1;
            isHighlightEv = true;
            eliminatePlayers(side, 1, ev.actorName ? [ev.actorName] : []);
            revivePlayers(opp, 1);
            side.consecutiveEmptyRaids = 0;
          } else {
            side.consecutiveEmptyRaids += 1;
            teamExtra[sideKey].emptyRaids += 1;
            if (ps) ps.emptyRaids += 1;
          }
        }
      } else if (ev.eventType === 'RAID_EMPTY') {
        const wasDoOrDie = Boolean(rules.doOrDieEnabled && side.consecutiveEmptyRaids >= doOrDieLimit);
        teamExtra[sideKey].totalRaids += 1;
        if (wasDoOrDie) teamExtra[sideKey].doOrDieRaids += 1;
        if (ps) {
          ps.raids += 1;
          if (wasDoOrDie) ps.doOrDieRaids += 1;
        }
        if (wasDoOrDie) {
          const isSuperTackle = opp.onMat > 0 && opp.onMat <= superTackleMaxDef;
          const defPts = isSuperTackle ? 2 : 1;
          opp.total += defPts;
          opp.tackle += defPts;
          if (isSuperTackle) teamExtra[oppKey].superTackles += 1;
          isHighlightEv = true;
          eliminatePlayers(side, 1, ev.actorName ? [ev.actorName] : []);
          revivePlayers(opp, 1);
          side.consecutiveEmptyRaids = 0;
        } else {
          side.consecutiveEmptyRaids += 1;
          teamExtra[sideKey].emptyRaids += 1;
          if (ps) ps.emptyRaids += 1;
        }
      } else if (ev.eventType === 'RAID_POINT' || ev.eventType === 'SUPER_RAID' || ev.eventType === 'PURSUIT' || ev.eventType === 'DEFENDER_OOB') {
        const wasDoOrDie = Boolean(rules.doOrDieEnabled && side.consecutiveEmptyRaids >= doOrDieLimit);
        side.total += pts;
        side.raid += pts;
        side.consecutiveEmptyRaids = 0;
        teamExtra[sideKey].totalRaids += 1;
        if (wasDoOrDie) {
          teamExtra[sideKey].doOrDieRaids += 1;
          teamExtra[sideKey].doOrDieSuccess += 1;
        }
        if (ev.eventType === 'SUPER_RAID' || pts >= 3) {
          teamExtra[sideKey].superRaids += 1;
          isHighlightEv = true;
        }
        if (ps) {
          ps.raids += 1;
          ps.successfulRaids += 1;
          if (wasDoOrDie) { ps.doOrDieRaids += 1; ps.doOrDieSuccess += 1; }
          ps.raidPoints += pts;
          ps.touchPoints += pts;
          if (ev.eventType === 'SUPER_RAID' || pts >= 3) ps.superRaids += 1;
        }
        eliminatePlayers(opp, pts, p.tackledDefender ? [p.tackledDefender] : []);
        revivePlayers(side, pts);
      } else if (ev.eventType === 'TACKLE_POINT' || ev.eventType === 'SUPER_TACKLE') {
        const isSuper = ev.eventType === 'SUPER_TACKLE' || (side.onMat > 0 && side.onMat <= superTackleMaxDef && pts === 2);
        side.total += pts;
        side.tackle += pts;
        if (isSuper) {
          teamExtra[sideKey].superTackles += 1;
          isHighlightEv = true;
        }
        if (ps) {
          ps.tackles += 1;
          ps.tacklePoints += pts;
          if (isSuper) ps.superTackles += 1;
        }
        eliminatePlayers(opp, 1, p.raiderOutName ? [p.raiderOutName] : []);
        revivePlayers(side, 1);
      } else if (ev.eventType === 'CANT_LOSS' || ev.eventType === 'SELF_OUT' || ev.eventType === 'RAIDER_OOB' || ev.eventType === 'LOBBY_FOUL') {
        // Raider out -> defence gets 1 point
        opp.total += 1;
        opp.tackle += 1;
        side.consecutiveEmptyRaids = 0;
        eliminatePlayers(side, 1, ev.actorName ? [ev.actorName] : []);
        revivePlayers(opp, 1);
      } else if (ev.eventType === 'BONUS_POINT') {
        side.total += pts;
        side.bonus += pts;
        side.consecutiveEmptyRaids = 0;
        if (ps) {
          ps.bonusPoints += pts;
          ps.raidPoints += pts;
        }
        // PKL rule: bonus does NOT revive or eliminate anyone
      } else if (ev.eventType === 'ALL_OUT') {
        side.total += allOutPts;
        side.allOut += 1;
        isHighlightEv = true;
        for (const nm of side.activePlayers) {
          const ap = ensureP(nm, ev.teamName);
          if (ap) ap.allOutsInflicted += 1;
        }
        for (const nm of opp.outQueue) {
          const op = ensureP(nm, isT1 ? ctx.team2Name : ctx.team1Name);
          if (op) op.allOutsConceded += 1;
        }
        opp.outQueue = [];
        const starters = (isT2 ? ctx.team1Lineup : ctx.team2Lineup)
          .filter((lp) => lp.lineupStatus !== 'SUBSTITUTE' && lp.lineupStatus !== 'INELIGIBLE')
          .map((lp) => lp.playerName);
        if (starters.length > 0) {
          opp.activePlayers = starters.filter((n) => !opp.disqualifiedPlayers.includes(n));
        }
        opp.onMat = Math.max(0, maxOnMat - opp.disqualifiedPlayers.length);
        allOutAutoAwarded = true;
      } else if (ev.eventType === 'TECHNICAL_POINT') {
        side.total += pts;
        side.technical += pts;
      }
      if (stats.team1.total !== prevT1 || stats.team2.total !== prevT2 || ev.eventType === 'RAID_EMPTY') {
        momentumTimeline.push({
          seq: ev.sequenceNo,
          eventType: ev.eventType,
          teamName: ev.teamName || null,
          team1Score: stats.team1.total,
          team2Score: stats.team2.total,
          delta: stats.team1.total - stats.team2.total,
          label: `${ev.eventType.replace(/_/g, ' ')}${ev.actorName ? ` • ${ev.actorName}` : ''}`,
          isHighlight: isHighlightEv,
        });
      }
      void allOutAutoAwarded;
      syncFlags();
    }

    syncFlags();

    const attachTeamExtra = (t: typeof stats.team1, ex: typeof teamExtra.team1) => ({
      ...t,
      totalRaids: ex.totalRaids,
      emptyRaids: ex.emptyRaids,
      emptyRaidPct: ex.totalRaids > 0 ? Math.round((ex.emptyRaids / ex.totalRaids) * 1000) / 10 : 0,
      doOrDieRaids: ex.doOrDieRaids,
      doOrDieSuccess: ex.doOrDieSuccess,
      superRaids: ex.superRaids,
      superTackles: ex.superTackles,
    });
    const finalTeam1 = attachTeamExtra(stats.team1, teamExtra.team1);
    const finalTeam2 = attachTeamExtra(stats.team2, teamExtra.team2);

    // Compute live milestones (Super 10, High 5) & transparent MVP formula
    const mvpFormula = 'Raid Pt × 1 + Tackle Pt × 1.5 + Super Raid × 2 + Super Tackle × 2 + Bonus × 0.5';
    let mvpPlayer: { playerName: string; teamName: string | null; mvpScore: number } | null = null;
    let topRaider: { playerName: string; teamName: string | null; raidPoints: number; touchPoints: number; bonusPoints: number; superRaids: number; super10: boolean } | null = null;
    let topDefender: { playerName: string; teamName: string | null; tacklePoints: number; tackles: number; superTackles: number; high5: boolean } | null = null;
    const milestones: Array<{ type: 'SUPER_10' | 'HIGH_5' | 'PERFECT_RAID'; playerName: string; teamName: string | null; value: number }> = [];

    for (const [name, ps] of Object.entries(playerStats)) {
      ps.totalPoints = (ps.raidPoints || 0) + (ps.tacklePoints || 0);
      ps.raidSuccessPct = ps.raids > 0 ? Math.round((ps.successfulRaids / ps.raids) * 1000) / 10 : 0;
      ps.doOrDieSuccessPct = ps.doOrDieRaids > 0 ? Math.round((ps.doOrDieSuccess / ps.doOrDieRaids) * 1000) / 10 : 0;
      ps.super10 = ps.raidPoints >= 10;
      ps.high5 = ps.tacklePoints >= 5;
      ps.mvpScore = Math.round(
        (ps.raidPoints * 1 + ps.tacklePoints * 1.5 + ps.superRaids * 2 + ps.superTackles * 2 + ps.bonusPoints * 0.5) * 10
      ) / 10;
      if (ps.super10) milestones.push({ type: 'SUPER_10', playerName: name, teamName: ps.teamName || null, value: ps.raidPoints });
      if (ps.high5) milestones.push({ type: 'HIGH_5', playerName: name, teamName: ps.teamName || null, value: ps.tacklePoints });
      if (ps.perfectRaids > 0) milestones.push({ type: 'PERFECT_RAID', playerName: name, teamName: ps.teamName || null, value: ps.perfectRaids });
      if (!mvpPlayer || ps.mvpScore > mvpPlayer.mvpScore) {
        mvpPlayer = { playerName: name, teamName: ps.teamName || null, mvpScore: ps.mvpScore };
      }
      if (ps.raidPoints > 0 && (!topRaider || ps.raidPoints > topRaider.raidPoints)) {
        topRaider = {
          playerName: name,
          teamName: ps.teamName || null,
          raidPoints: ps.raidPoints,
          touchPoints: ps.touchPoints,
          bonusPoints: ps.bonusPoints,
          superRaids: ps.superRaids,
          super10: ps.super10,
        };
      }
      if (ps.tacklePoints > 0 && (!topDefender || ps.tacklePoints > topDefender.tacklePoints)) {
        topDefender = {
          playerName: name,
          teamName: ps.teamName || null,
          tacklePoints: ps.tacklePoints,
          tackles: ps.tackles,
          superTackles: ps.superTackles,
          high5: ps.high5,
        };
      }
    }

    // Transparent live win-probability estimate from score delta + on-mat advantage
    const scoreDiff = finalTeam1.total - finalTeam2.total;
    const matDiff = finalTeam1.onMat - finalTeam2.onMat;
    const rawLogit = scoreDiff * 0.22 + matDiff * 0.12;
    const t1Prob = Math.max(5, Math.min(95, Math.round((1 / (1 + Math.exp(-rawLogit))) * 100)));
    const winProbabilityEstimate = {
      team1Pct: t1Prob,
      team2Pct: 100 - t1Prob,
      label: 'Estimate (live score & on-mat state)',
      isEstimate: true,
    };

    let winnerName: string | null = null;
    let resultSummary = `${half} • On Mat: ${stats.team1.onMat}-${stats.team2.onMat} | Raid: ${stats.team1.raid}-${stats.team2.raid}`;
    const shootoutLimit = Number(rules.shootoutRaidsPerTeam || 5);
    if (shootoutWinner) {
      winnerName = shootoutWinner;
      resultSummary = goldenRaidTossWinner && stats.team1.shootoutScore === stats.team2.shootoutScore
        ? `${shootoutWinner} won via Golden Raid Toss`
        : `${shootoutWinner} won via Golden Raid`;
    } else if (stats.team1.shootoutRaids >= shootoutLimit && stats.team2.shootoutRaids >= shootoutLimit) {
      if (stats.team1.shootoutScore !== stats.team2.shootoutScore) {
        winnerName = stats.team1.shootoutScore > stats.team2.shootoutScore ? ctx.team1Name : ctx.team2Name;
        resultSummary = `${winnerName} won ${stats.team1.shootoutScore}-${stats.team2.shootoutScore} in 5-Raid Shootout`;
      } else {
        resultSummary = `Shootout Tied ${stats.team1.shootoutScore}-${stats.team2.shootoutScore} — Golden Raid required`;
      }
    } else if (targetStatus === 'COMPLETED' || half === 'Full Time') {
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

    const leaguePoints =
      targetStatus === 'COMPLETED' || half === 'Full Time' || Boolean(shootoutWinner)
        ? computeKabaddiLeaguePoints(
            stats.team1.total,
            stats.team2.total,
            rules.leaguePointsMode || 'PKL12_2_0',
            winnerName,
            ctx.team1Name,
            ctx.team2Name
          )
        : null;

    return {
      team1ScoreDisplay: String(stats.team1.total),
      team2ScoreDisplay: String(stats.team2.total),
      winnerName,
      resultSummary,
      playerStats,
      teamStats: { team1: finalTeam1, team2: finalTeam2 },
      state: {
        half,
        timeoutActive,
        tossWinner,
        tossChoice,
        firstHalfRaider,
        secondHalfRaider,
        goldenRaidTossWinner,
        mvpPlayer,
        mvpFormula,
        topRaider,
        topDefender,
        milestones,
        momentumTimeline,
        winProbabilityEstimate,
        cardHistory,
        reviewHistory,
        leaguePointsMode: rules.leaguePointsMode || 'PKL12_2_0',
        leaguePoints,
        team1: finalTeam1,
        team2: finalTeam2,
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

// Helper to avoid TS narrowing issue on secondaryActorName inside event loop
const event = {
  secondaryActorNameSafe: (ev: MatchEngineContext['events'][number]): string | null => ev.secondaryActorName || null,
};
