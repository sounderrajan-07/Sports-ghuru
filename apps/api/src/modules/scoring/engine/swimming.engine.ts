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

export type SwimmingPresetKey =
  | 'WA_SENIOR_LC'
  | 'AGE_GROUP'
  | 'SHORT_COURSE_SC'
  | 'SCHOOL_MEET'
  | 'CHENNAI_LOCAL_25M'
  | 'CUSTOM';

export type SwimmingCourse = 'LC_50M' | 'SC_25M';
export type SwimmingTimingType = 'AUTO' | 'SEMI_AUTO' | 'MANUAL';

export const SWIMMING_DQ_CODES = [
  'FALSE_START',
  '15M_UNDERWATER',
  'LANE_ROPE_PULL',
  'STANDING_ON_BOTTOM',
  'WRONG_LANE_FINISH',
  'FREE_MISSED_WALL',
  'BACK_ROTATION_PAST_VERTICAL',
  'BACK_FINISH_NOT_ON_BACK',
  'BREAST_ONE_HAND_TOUCH',
  'BREAST_NON_SIMULTANEOUS',
  'BREAST_EXTRA_DOLPHIN_KICK',
  'FLY_ALTERNATING_KICK',
  'FLY_ONE_HAND_TOUCH',
  'FLY_UNDERWATER_RECOVERY',
  'IM_WRONG_ORDER',
  'RELAY_EARLY_TAKEOFF',
  'RELAY_WRONG_ORDER',
] as const;

export interface SwimmingPresetConfig {
  key: Exclude<SwimmingPresetKey, 'CUSTOM'>;
  label: string;
  description: string;
  course: SwimmingCourse;
  lanes: number;
  requireAutoTimingForRecords: boolean;
  timedFinals: boolean;
  circleSeeding: boolean;
  teamPointsTable: number[];
  relayMultiplier: number;
}

export const SWIMMING_PRESETS: Record<Exclude<SwimmingPresetKey, 'CUSTOM'>, SwimmingPresetConfig> = {
  WA_SENIOR_LC: {
    key: 'WA_SENIOR_LC',
    label: 'World Aquatics Senior (LC)',
    description: '50m Long Course, 8 lanes, centre seeding, automatic touchpad required for records, 9-7-6-5-4-3-2-1 pts.',
    course: 'LC_50M',
    lanes: 8,
    requireAutoTimingForRecords: true,
    timedFinals: false,
    circleSeeding: true,
    teamPointsTable: [9, 7, 6, 5, 4, 3, 2, 1],
    relayMultiplier: 2,
  },
  AGE_GROUP: {
    key: 'AGE_GROUP',
    label: 'Age-Group Championship',
    description: '50m LC, 8 lanes, U10–U18 categories, 9-7-6-5-4-3-2-1 pts.',
    course: 'LC_50M',
    lanes: 8,
    requireAutoTimingForRecords: true,
    timedFinals: false,
    circleSeeding: false,
    teamPointsTable: [9, 7, 6, 5, 4, 3, 2, 1],
    relayMultiplier: 2,
  },
  SHORT_COURSE_SC: {
    key: 'SHORT_COURSE_SC',
    label: 'Short Course (SC 25m)',
    description: '25m Short Course, 8 lanes, separate SC record book.',
    course: 'SC_25M',
    lanes: 8,
    requireAutoTimingForRecords: true,
    timedFinals: false,
    circleSeeding: true,
    teamPointsTable: [9, 7, 6, 5, 4, 3, 2, 1],
    relayMultiplier: 2,
  },
  SCHOOL_MEET: {
    key: 'SCHOOL_MEET',
    label: 'School Meet (Timed Finals)',
    description: 'Timed finals across heats, manual stopwatch timing allowed, simple 5-3-1 points.',
    course: 'SC_25M',
    lanes: 8,
    requireAutoTimingForRecords: false,
    timedFinals: true,
    circleSeeding: false,
    teamPointsTable: [5, 3, 1],
    relayMultiplier: 2,
  },
  CHENNAI_LOCAL_25M: {
    key: 'CHENNAI_LOCAL_25M',
    label: 'Chennai Local 25m',
    description: '25m local meet, NT entries seeded slowest, manual timing accepted.',
    course: 'SC_25M',
    lanes: 8,
    requireAutoTimingForRecords: false,
    timedFinals: true,
    circleSeeding: false,
    teamPointsTable: [9, 7, 6, 5, 4, 3, 2, 1],
    relayMultiplier: 2,
  },
};

export const LANE_ORDER_8 = [4, 5, 3, 6, 2, 7, 1, 8];
export const LANE_ORDER_10 = [5, 6, 4, 7, 3, 8, 2, 9, 1, 10];

export function seedSwimmingHeats(
  entries: Array<{ swimmerName: string; club?: string; entryTimeSeconds: number | null }>,
  laneCount = 8,
  options: { circleSeeding?: boolean } = {}
) {
  const laneOrder = laneCount === 10 ? LANE_ORDER_10 : LANE_ORDER_8;
  // Valid times sorted fastest -> slowest; NT (null) ALWAYS slowest!
  const timed = entries
    .filter((e) => typeof e.entryTimeSeconds === 'number' && Number.isFinite(e.entryTimeSeconds))
    .sort((a, b) => (a.entryTimeSeconds as number) - (b.entryTimeSeconds as number));
  const nt = entries.filter((e) => typeof e.entryTimeSeconds !== 'number' || !Number.isFinite(e.entryTimeSeconds));
  const sorted = [...timed, ...nt]; // index 0 = fastest, last = NT

  const heatCount = Math.max(1, Math.ceil(sorted.length / laneCount));
  const heats: Array<Array<{ swimmerName: string; club?: string; entryTimeSeconds: number | null; heatNo: number; lane: number }>> =
    Array.from({ length: heatCount }, () => []);

  if (options.circleSeeding && heatCount >= 3) {
    // Spread top 3 heats (circle seeding) fastest-last
    const topHeats = Math.min(3, heatCount);
    const circleIdx = [heatCount - 1, heatCount - 2, heatCount - 3].slice(0, topHeats);
    const circleCount = Math.min(sorted.length, topHeats * laneCount);
    for (let i = 0; i < circleCount; i += 1) {
      const targetHeat = circleIdx[i % topHeats];
      const laneIdx = Math.floor(i / topHeats);
      heats[targetHeat].push({ ...sorted[i], heatNo: targetHeat + 1, lane: laneOrder[laneIdx] });
    }
    for (let i = circleCount; i < sorted.length; i += 1) {
      const rem = i - circleCount;
      const heatIdx = Math.max(0, heatCount - topHeats - 1 - Math.floor(rem / laneCount));
      heats[heatIdx].push({ ...sorted[i], heatNo: heatIdx + 1, lane: laneOrder[rem % laneCount] });
    }
  } else {
    // Standard slowest heat first -> fastest heat last
    for (let i = 0; i < sorted.length; i += 1) {
      const heatIdx = heatCount - 1 - Math.floor(i / laneCount);
      const laneIdx = i % laneCount;
      heats[heatIdx].push({ ...sorted[i], heatNo: heatIdx + 1, lane: laneOrder[laneIdx] });
    }
  }

  return heats.map((h) => h.sort((a, b) => a.lane - b.lane));
}

export interface SwimResultInput {
  swimmerName: string;
  club?: string;
  heatNo?: number;
  lane?: number;
  timeSeconds: number | null;
  status: 'OK' | 'DQ' | 'DNS' | 'DNF' | 'SCRATCH';
  dqCode?: string;
  timingType?: SwimmingTimingType;
  reactionSeconds?: number | null;
  splits?: number[];
}

export function rankSwimmingResults(results: SwimResultInput[]) {
  const valid = results
    .filter((r) => r.status === 'OK' && typeof r.timeSeconds === 'number')
    .sort((a, b) => (a.timeSeconds as number) - (b.timeSeconds as number));

  const ranked: Array<SwimResultInput & { place: number | null }> = [];
  let currentPlace = 0;
  for (let i = 0; i < valid.length; i += 1) {
    if (i === 0 || valid[i].timeSeconds !== valid[i - 1].timeSeconds) {
      currentPlace = i + 1; // skips tied places (e.g. 1, 1, 3)
    }
    ranked.push({ ...valid[i], place: currentPlace });
  }
  const nonFinishers = results
    .filter((r) => r.status !== 'OK' || typeof r.timeSeconds !== 'number')
    .map((r) => ({ ...r, place: null }));
  return [...ranked, ...nonFinishers];
}

export function computeSwimmingProgression(results: SwimResultInput[], advanceCount = 8, reserveCount = 2) {
  const ranked = rankSwimmingResults(results).filter((r) => r.place != null);
  if (ranked.length <= advanceCount) {
    return { qualifiers: ranked, reserves: [], swimOffRequired: false, swimOffCandidates: [] };
  }
  const cutoffTime = ranked[advanceCount - 1].timeSeconds;
  const tiedAtCutoff = ranked.filter((r) => r.timeSeconds === cutoffTime);
  const aboveCutoff = ranked.filter((r) => (r.timeSeconds as number) < (cutoffTime as number));
  if (aboveCutoff.length + tiedAtCutoff.length > advanceCount) {
    return {
      qualifiers: aboveCutoff,
      reserves: ranked.slice(aboveCutoff.length + tiedAtCutoff.length, aboveCutoff.length + tiedAtCutoff.length + reserveCount),
      swimOffRequired: true,
      swimOffCandidates: tiedAtCutoff,
    };
  }
  return {
    qualifiers: ranked.slice(0, advanceCount),
    reserves: ranked.slice(advanceCount, advanceCount + reserveCount),
    swimOffRequired: false,
    swimOffCandidates: [],
  };
}

export function validateRelayDeclaration(teams: Array<{ teamName: string; swimmers: string[] }>): RuleValidationResult {
  const seen = new Map<string, string>();
  for (const t of teams) {
    if (t.swimmers.length !== 4) {
      return fail('INVALID_RELAY_COUNT', `${t.teamName} must declare exactly 4 swimmers.`);
    }
    for (const s of t.swimmers) {
      const prevTeam = seen.get(s);
      if (prevTeam && prevTeam !== t.teamName) {
        return fail('SWIMMER_ALREADY_IN_RELAY', `${s} is already declared for ${prevTeam} and cannot swim for ${t.teamName}.`);
      }
      if (prevTeam === t.teamName) {
        return fail('DUPLICATE_RELAY_SWIMMER', `${s} is listed twice in ${t.teamName}.`);
      }
      seen.set(s, t.teamName);
    }
  }
  return ok();
}

// Official World Aquatics (FINA) Points formula: floor(1000 * (baseTime / swimTime)^3)
export function computeFinaPoints(swimTimeSeconds: number, baseTimeSeconds: number): number {
  if (!Number.isFinite(swimTimeSeconds) || !Number.isFinite(baseTimeSeconds) || swimTimeSeconds <= 0 || baseTimeSeconds <= 0) {
    return 0;
  }
  return Math.floor(1000 * Math.pow(baseTimeSeconds / swimTimeSeconds, 3));
}

export function computeSwimmingTeamPointsAndMedals(
  events: Array<{ isRelay?: boolean; results: SwimResultInput[] }>,
  pointsTable: number[] = [9, 7, 6, 5, 4, 3, 2, 1],
  relayMultiplier = 2
) {
  const clubs = new Map<string, { club: string; points: number; gold: number; silver: number; bronze: number }>();
  for (const ev of events) {
    const ranked = rankSwimmingResults(ev.results);
    const mult = ev.isRelay ? relayMultiplier : 1;
    for (const r of ranked) {
      if (r.place == null || !r.club) continue;
      const row = clubs.get(r.club) || { club: r.club, points: 0, gold: 0, silver: 0, bronze: 0 };
      row.points += (pointsTable[r.place - 1] ?? 0) * mult;
      if (r.place === 1) row.gold += 1;
      else if (r.place === 2) row.silver += 1;
      else if (r.place === 3) row.bronze += 1;
      clubs.set(r.club, row);
    }
  }
  return Array.from(clubs.values()).sort(
    (a, b) => b.points - a.points || b.gold - a.gold || b.silver - a.silver || b.bronze - a.bronze || a.club.localeCompare(b.club)
  );
}

export class SwimmingRuleEngine implements SportRuleEngine {
  readonly sport = 'Swimming';
  readonly version = '3.0.0';

  getDefaultRules(
    _format: string,
    profileType: RuleProfileType = 'OFFICIAL',
    overrides: Record<string, any> = {}
  ): Record<string, any> {
    const requestedKey = String(overrides.presetKey || '').toUpperCase() as SwimmingPresetKey;
    const presetKey: Exclude<SwimmingPresetKey, 'CUSTOM'> =
      requestedKey && requestedKey !== 'CUSTOM' && requestedKey in SWIMMING_PRESETS
        ? requestedKey
        : 'WA_SENIOR_LC';
    const p = SWIMMING_PRESETS[presetKey];
    return {
      profileType,
      presetKey,
      course: p.course,
      lanes: p.lanes,
      requireAutoTimingForRecords: p.requireAutoTimingForRecords,
      timedFinals: p.timedFinals,
      circleSeeding: p.circleSeeding,
      teamPointsTable: p.teamPointsTable,
      relayMultiplier: p.relayMultiplier,
      meetRecord: overrides.meetRecord ?? null,
      finaBaseTimeSeconds: overrides.finaBaseTimeSeconds ?? null,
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

  validateTeamRoster(roster: LineupPlayerInput[], _rules: Record<string, any>): RuleValidationResult {
    return validateRosterCommon(roster, 'Entries', { minStarting: 1 });
  }

  validateStartingLineup(lineup: LineupPlayerInput[], _rules: Record<string, any>, teamName: string): RuleValidationResult {
    return validateRosterCommon(lineup, teamName, { minStarting: 1, requireCaptain: false });
  }

  validatePlayerEligibility(player: LineupPlayerInput): RuleValidationResult {
    if (player.eligibilityStatus && player.eligibilityStatus !== 'ELIGIBLE') {
      return fail('INELIGIBLE_PLAYER', `${player.playerName} is ${player.eligibilityStatus}.`);
    }
    return ok();
  }

  validateMatchSetup(ctx: MatchEngineContext): RuleValidationResult {
    return ctx.team1Lineup.length > 0 ? this.validateStartingLineup(ctx.team1Lineup, this.getRules(ctx), ctx.team1Name) : ok();
  }

  validateMatchStart(ctx: MatchEngineContext): RuleValidationResult {
    return this.validateMatchSetup(ctx);
  }

  validateScoringAction(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    const rules = this.getRules(ctx);
    const p = event.payload || {};
    if (event.eventType === 'DQ' && !p.dqCode) {
      return fail('DQ_CODE_REQUIRED', 'Swimming DQ must include an official stroke/turn/start DQ code.');
    }
    if (event.eventType === 'CLAIM_RECORD') {
      if (p.status === 'DQ') {
        return fail('DQ_NO_RECORD', 'Disqualified swims cannot claim PB or meet records.');
      }
      if (p.course && p.course !== rules.course) {
        return fail('COURSE_MISMATCH', `Cannot apply ${p.course} record to a ${rules.course} meet (LC and SC are separate).`);
      }
      if (rules.requireAutoTimingForRecords && String(p.timingType || 'AUTO').toUpperCase() === 'MANUAL') {
        return fail('MANUAL_TIME_RECORD_BLOCKED', 'Manual stopwatch times cannot set records when automatic timing is required.');
      }
    }
    return ok();
  }

  validatePlayerReplacement(_ctx: MatchEngineContext, _event: ScoringEventInput): RuleValidationResult {
    return ok();
  }

  validatePeriodTransition(_ctx: MatchEngineContext, _event: ScoringEventInput): RuleValidationResult {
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
    const course = String(rules.course || 'LC_50M') as SwimmingCourse;
    const baseTime = typeof rules.finaBaseTimeSeconds === 'number' ? rules.finaBaseTimeSeconds : null;
    const meetRecord = typeof rules.meetRecord === 'number' ? rules.meetRecord : null;
    const activeEvents = events.filter((e) => !e.isReverted).sort((a, b) => a.sequenceNo - b.sequenceNo);

    const results: SwimResultInput[] = [];
    const records: Array<{ swimmerName: string; course: SwimmingCourse; timeSeconds: number; timingType: string }> = [];
    const playerStats: Record<string, Record<string, any>> = {};

    for (const ev of activeEvents) {
      const p = parseEventPayload(ev.payloadJson);
      const swimmerName = ev.actorName || ev.teamName || 'Swimmer';

      if (ev.eventType === 'SWIM_RESULT' || ev.eventType === 'FALSE_START' || ev.eventType === 'DQ' || ev.eventType === 'DNS' || ev.eventType === 'DNF') {
        const status: SwimResultInput['status'] =
          ev.eventType === 'FALSE_START' || ev.eventType === 'DQ'
            ? 'DQ'
            : ev.eventType === 'DNS'
            ? 'DNS'
            : ev.eventType === 'DNF'
            ? 'DNF'
            : (String(p.status || 'OK').toUpperCase() as SwimResultInput['status']);
        const timingType = (String(p.timingType || 'AUTO').toUpperCase() as SwimmingTimingType);
        const timeSeconds = status === 'OK' && typeof p.timeSeconds === 'number' ? p.timeSeconds : null;
        const dqCode = ev.eventType === 'FALSE_START' ? 'FALSE_START' : p.dqCode;

        results.push({
          swimmerName,
          club: ev.teamName || '',
          heatNo: Number(p.heatNo || 1),
          lane: Number(p.lane || 4),
          timeSeconds,
          status,
          dqCode,
          timingType,
          reactionSeconds: typeof p.reactionSeconds === 'number' ? p.reactionSeconds : null,
          splits: Array.isArray(p.splits) ? p.splits : [],
        });

        const finaPoints = status === 'OK' && timeSeconds && baseTime ? computeFinaPoints(timeSeconds, baseTime) : 0;
        playerStats[swimmerName] = { timeSeconds, status, dqCode, timingType, finaPoints, course };

        if (
          status === 'OK' &&
          timeSeconds != null &&
          meetRecord != null &&
          timeSeconds < meetRecord &&
          (!rules.requireAutoTimingForRecords || timingType === 'AUTO')
        ) {
          records.push({ swimmerName, course, timeSeconds, timingType });
        }
      }
    }

    const ranked = rankSwimmingResults(results);
    const progression = computeSwimmingProgression(results, 8, 2);
    const winner = ranked.find((r) => r.place === 1) || null;

    return {
      team1ScoreDisplay: winner?.timeSeconds != null ? `${winner.timeSeconds.toFixed(2)}s` : `${ranked.length} swims`,
      team2ScoreDisplay: `${course} • ${records.length} MR`,
      winnerName: targetStatus === 'COMPLETED' ? winner?.swimmerName || null : null,
      resultSummary: winner?.timeSeconds != null
        ? `Leader: ${winner.swimmerName} (${winner.timeSeconds.toFixed(2)}s, ${course})`
        : `Swimming Meet (${course})`,
      playerStats,
      teamStats: {
        team1: { swims: results.length, records: records.length },
        team2: { dqs: results.filter((r) => r.status === 'DQ').length },
      },
      state: {
        sport: 'Swimming',
        presetKey: rules.presetKey,
        course,
        lanes: rules.lanes,
        results: ranked,
        progression,
        records,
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
    return this.applyScoringAction(ctx, ctx.events, ctx.status).resultSummary || `${ctx.team1Name} Swim Meet`;
  }
}
