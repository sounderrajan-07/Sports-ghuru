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

export type AthleticsPresetKey =
  | 'WA_SENIOR'
  | 'YOUTH_U20_U18_U16'
  | 'SCHOOL_MEET'
  | 'CHENNAI_LOCAL'
  | 'COMBINED_EVENTS'
  | 'CUSTOM';

export type AthleticsEventDiscipline =
  | 'TRACK'
  | 'RELAY'
  | 'HORIZONTAL_FIELD'
  | 'VERTICAL_FIELD'
  | 'COMBINED';

export interface AthleticsPresetConfig {
  key: Exclude<AthleticsPresetKey, 'CUSTOM'>;
  label: string;
  description: string;
  trialsInitial: number;
  trialsFinalCut: number;
  trialsFinalBonus: number;
  attemptClockSeconds: number;
  windMaxLegal: number;
  handTimingAllowed: boolean;
  teamPointsTable: number[];
  relayMultiplier: number;
  tieQualifyMode: 'BOTH_ADVANCE' | 'RUN_OFF';
  verticalTieMode: 'JUMP_OFF' | 'SHARED_TITLE';
  twoOfficialConfirm: boolean;
}

export const ATHLETICS_PRESETS: Record<Exclude<AthleticsPresetKey, 'CUSTOM'>, AthleticsPresetConfig> = {
  WA_SENIOR: {
    key: 'WA_SENIOR',
    label: 'World Athletics Senior',
    description: 'Electronic timing 0.01s, wind limit +2.0 m/s, 3+3 trials (top-8 cut), 60s clock, 8-7-6-5-4-3-2-1 pts.',
    trialsInitial: 3,
    trialsFinalCut: 8,
    trialsFinalBonus: 3,
    attemptClockSeconds: 60,
    windMaxLegal: 2.0,
    handTimingAllowed: false,
    teamPointsTable: [8, 7, 6, 5, 4, 3, 2, 1],
    relayMultiplier: 2,
    tieQualifyMode: 'BOTH_ADVANCE',
    verticalTieMode: 'JUMP_OFF',
    twoOfficialConfirm: false,
  },
  YOUTH_U20_U18_U16: {
    key: 'YOUTH_U20_U18_U16',
    label: 'Youth U20/U18/U16',
    description: 'Youth implements & hurdle heights, 3+3 trials, wind legal +2.0 m/s.',
    trialsInitial: 3,
    trialsFinalCut: 8,
    trialsFinalBonus: 3,
    attemptClockSeconds: 60,
    windMaxLegal: 2.0,
    handTimingAllowed: false,
    teamPointsTable: [8, 7, 6, 5, 4, 3, 2, 1],
    relayMultiplier: 2,
    tieQualifyMode: 'BOTH_ADVANCE',
    verticalTieMode: 'SHARED_TITLE',
    twoOfficialConfirm: false,
  },
  SCHOOL_MEET: {
    key: 'SCHOOL_MEET',
    label: 'School Meet',
    description: '3 trials total, hand timing ("h") allowed, simple 5-3-1 points.',
    trialsInitial: 3,
    trialsFinalCut: 8,
    trialsFinalBonus: 0,
    attemptClockSeconds: 60,
    windMaxLegal: 2.0,
    handTimingAllowed: true,
    teamPointsTable: [5, 3, 1],
    relayMultiplier: 2,
    tieQualifyMode: 'BOTH_ADVANCE',
    verticalTieMode: 'SHARED_TITLE',
    twoOfficialConfirm: false,
  },
  CHENNAI_LOCAL: {
    key: 'CHENNAI_LOCAL',
    label: 'Chennai Local Meet',
    description: 'Custom local meet, 4 trials, hand timing allowed, optional wind.',
    trialsInitial: 4,
    trialsFinalCut: 8,
    trialsFinalBonus: 0,
    attemptClockSeconds: 60,
    windMaxLegal: 2.0,
    handTimingAllowed: true,
    teamPointsTable: [8, 7, 6, 5, 4, 3, 2, 1],
    relayMultiplier: 2,
    tieQualifyMode: 'BOTH_ADVANCE',
    verticalTieMode: 'SHARED_TITLE',
    twoOfficialConfirm: false,
  },
  COMBINED_EVENTS: {
    key: 'COMBINED_EVENTS',
    label: 'Combined Events (Dec/Hep)',
    description: 'Official World Athletics scoring tables; 1st false start = field warning, 2nd = DQ.',
    trialsInitial: 3,
    trialsFinalCut: 0,
    trialsFinalBonus: 0,
    attemptClockSeconds: 60,
    windMaxLegal: 2.0,
    handTimingAllowed: false,
    teamPointsTable: [8, 7, 6, 5, 4, 3, 2, 1],
    relayMultiplier: 1,
    tieQualifyMode: 'BOTH_ADVANCE',
    verticalTieMode: 'SHARED_TITLE',
    twoOfficialConfirm: false,
  },
};

export const SEEDED_LANE_ORDER_8 = [4, 5, 3, 6, 2, 7, 1, 8];

export function allocateSeededLanes(
  entries: Array<{ athleteName: string; entryMark?: number | null; bib?: string }>,
  laneCount = 8
): Array<{ athleteName: string; bib?: string; lane: number; seed: number | null }> {
  const order = laneCount === 8 ? SEEDED_LANE_ORDER_8 : Array.from({ length: laneCount }, (_, i) => i + 1);
  // Seeded (valid entryMark) sorted fastest first; unseeded placed at the end (never silently top-seeded!)
  const seeded = entries.filter((e) => typeof e.entryMark === 'number' && Number.isFinite(e.entryMark)).sort((a, b) => (a.entryMark as number) - (b.entryMark as number));
  const unseeded = entries.filter((e) => typeof e.entryMark !== 'number' || !Number.isFinite(e.entryMark));
  const combined = [...seeded, ...unseeded];
  return combined.map((e, i) => ({
    athleteName: e.athleteName,
    bib: e.bib,
    lane: order[i % order.length],
    seed: i < seeded.length ? i + 1 : null,
  }));
}

export interface TrackHeatResult {
  heatNo: number;
  athleteName: string;
  club?: string;
  timeSeconds: number | null;
  status: 'OK' | 'DNF' | 'DNS' | 'DQ';
  reason?: string;
  windMs?: number | null;
  isHandTime?: boolean;
  reactionSeconds?: number | null;
}

export function computeTrackProgression(
  results: TrackHeatResult[],
  autoQPerHeat: number,
  fastestQ: number,
  options: { tieMode?: 'BOTH_ADVANCE' | 'RUN_OFF'; windMaxLegal?: number } = {}
) {
  const windMax = options.windMaxLegal ?? 2.0;
  const byHeat = new Map<number, TrackHeatResult[]>();
  for (const r of results) {
    const list = byHeat.get(r.heatNo) || [];
    list.push(r);
    byHeat.set(r.heatNo, list);
  }

  const autoQualifiers: Array<TrackHeatResult & { place: number; qType: 'Q'; windAssisted: boolean }> = [];
  const candidates: Array<TrackHeatResult & { place: number; windAssisted: boolean }> = [];

  for (const [, heat] of Array.from(byHeat.entries()).sort((a, b) => a[0] - b[0])) {
    const finishers = heat
      .filter((r) => r.status === 'OK' && typeof r.timeSeconds === 'number')
      .sort((a, b) => (a.timeSeconds as number) - (b.timeSeconds as number));
    finishers.forEach((f, idx) => {
      const place = idx + 1;
      const windAssisted = typeof f.windMs === 'number' && f.windMs > windMax;
      if (place <= autoQPerHeat) {
        autoQualifiers.push({ ...f, place, qType: 'Q', windAssisted });
      } else {
        candidates.push({ ...f, place, windAssisted });
      }
    });
  }

  candidates.sort((a, b) => (a.timeSeconds as number) - (b.timeSeconds as number));
  const fastestQualifiers: Array<TrackHeatResult & { place: number; qType: 'q'; windAssisted: boolean }> = [];
  const runOffTies: TrackHeatResult[] = [];

  if (fastestQ > 0 && candidates.length > 0) {
    const cutoffIdx = Math.min(fastestQ, candidates.length) - 1;
    const cutoffTime = candidates[cutoffIdx].timeSeconds as number;
    for (let i = 0; i < candidates.length; i += 1) {
      const c = candidates[i];
      if (i < fastestQ) {
        fastestQualifiers.push({ ...c, qType: 'q' });
      } else if (c.timeSeconds === cutoffTime) {
        if ((options.tieMode || 'BOTH_ADVANCE') === 'BOTH_ADVANCE') {
          fastestQualifiers.push({ ...c, qType: 'q' });
        } else {
          runOffTies.push(c);
        }
      }
    }
  }

  return {
    autoQualifiers,
    fastestQualifiers,
    runOffTies,
    allAdvancing: [...autoQualifiers, ...fastestQualifiers],
  };
}

export interface HorizontalAthleteTrials {
  athleteName: string;
  trials: Array<{ mark: number | null; code: 'MARK' | 'X' | '-'; windMs?: number | null; foulReason?: string }>;
}

export function computeHorizontalPlacing(
  athletes: HorizontalAthleteTrials[],
  options: { windMaxLegal?: number; topCut?: number; trialsInitial?: number } = {}
) {
  const windMax = options.windMaxLegal ?? 2.0;
  const topCut = options.topCut ?? 8;

  const ranked = athletes.map((a) => {
    const valid = a.trials
      .filter((t) => t.code === 'MARK' && typeof t.mark === 'number')
      .map((t) => ({ mark: t.mark as number, legal: typeof t.windMs !== 'number' || t.windMs <= windMax }));
    const sortedMarks = valid.map((v) => v.mark).sort((x, y) => y - x);
    const legalMarks = valid.filter((v) => v.legal).map((v) => v.mark).sort((x, y) => y - x);
    return {
      athleteName: a.athleteName,
      bestMark: sortedMarks[0] ?? null,
      bestLegalMark: legalMarks[0] ?? null,
      windAssistedBest: sortedMarks[0] != null && sortedMarks[0] !== legalMarks[0],
      sortedMarks,
      trialsCount: a.trials.length,
    };
  });

  ranked.sort((a, b) => {
    const len = Math.max(a.sortedMarks.length, b.sortedMarks.length);
    for (let i = 0; i < len; i += 1) {
      const ma = a.sortedMarks[i] ?? -1;
      const mb = b.sortedMarks[i] ?? -1;
      if (mb !== ma) return mb - ma;
    }
    return a.athleteName.localeCompare(b.athleteName);
  });

  return ranked.map((r, i) => ({
    ...r,
    place: r.bestMark != null ? i + 1 : null,
    madeFinalCut: r.bestMark != null && i < topCut,
  }));
}

export interface VerticalAthleteRecord {
  athleteName: string;
  attempts: Array<{ height: number; marks: Array<'O' | 'X' | '-'> }>;
}

export function computeVerticalCountback(
  athletes: VerticalAthleteRecord[],
  options: { tieMode?: 'JUMP_OFF' | 'SHARED_TITLE' } = {}
) {
  const rows = athletes.map((a) => {
    let highestCleared: number | null = null;
    let attemptsAtHighest = 0;
    let totalFailures = 0;
    let consecutiveFails = 0;
    let eliminated = false;

    for (const h of a.attempts) {
      for (const m of h.marks) {
        if (m === 'O') {
          consecutiveFails = 0;
          highestCleared = h.height;
          attemptsAtHighest = h.marks.filter((x) => x === 'X').length + 1;
        } else if (m === 'X') {
          totalFailures += 1;
          consecutiveFails += 1;
          if (consecutiveFails >= 3) eliminated = true;
        }
      }
    }

    return { athleteName: a.athleteName, highestCleared, attemptsAtHighest, totalFailures, eliminated };
  });

  rows.sort((a, b) => {
    if ((b.highestCleared ?? -1) !== (a.highestCleared ?? -1)) return (b.highestCleared ?? -1) - (a.highestCleared ?? -1);
    if (a.attemptsAtHighest !== b.attemptsAtHighest) return a.attemptsAtHighest - b.attemptsAtHighest;
    if (a.totalFailures !== b.totalFailures) return a.totalFailures - b.totalFailures;
    return a.athleteName.localeCompare(b.athleteName);
  });

  let jumpOffRequired = false;
  if (
    rows.length >= 2 &&
    rows[0].highestCleared != null &&
    rows[0].highestCleared === rows[1].highestCleared &&
    rows[0].attemptsAtHighest === rows[1].attemptsAtHighest &&
    rows[0].totalFailures === rows[1].totalFailures
  ) {
    jumpOffRequired = (options.tieMode || 'JUMP_OFF') === 'JUMP_OFF';
  }

  return {
    standings: rows.map((r, i) => ({
      ...r,
      place: r.highestCleared != null ? (i > 0 && rows[i - 1].highestCleared === r.highestCleared && rows[i - 1].attemptsAtHighest === r.attemptsAtHighest && rows[i - 1].totalFailures === r.totalFailures ? i : i + 1) : null,
    })),
    jumpOffRequired,
    sharedTitle: !jumpOffRequired && rows.length >= 2 && rows[0].highestCleared != null && rows[0].highestCleared === rows[1].highestCleared && rows[0].attemptsAtHighest === rows[1].attemptsAtHighest && rows[0].totalFailures === rows[1].totalFailures,
  };
}

// Official World Athletics Men's Decathlon Scoring Table coefficients: A, B, C
const WA_DECATHLON_TABLES: Record<string, { type: 'TRACK' | 'FIELD'; A: number; B: number; C: number }> = {
  '100M': { type: 'TRACK', A: 25.4347, B: 18, C: 1.81 },
  'LONG_JUMP': { type: 'FIELD', A: 0.14354, B: 220, C: 1.4 }, // cm
  'SHOT_PUT': { type: 'FIELD', A: 51.39, B: 1.5, C: 1.05 }, // m
  'HIGH_JUMP': { type: 'FIELD', A: 0.8465, B: 75, C: 1.42 }, // cm
  '400M': { type: 'TRACK', A: 1.53775, B: 82, C: 1.81 },
  '110MH': { type: 'TRACK', A: 5.74352, B: 28.5, C: 1.92 },
  'DISCUS': { type: 'FIELD', A: 12.91, B: 4, C: 1.1 }, // m
  'POLE_VAULT': { type: 'FIELD', A: 0.2797, B: 100, C: 1.35 }, // cm
  'JAVELIN': { type: 'FIELD', A: 10.14, B: 7, C: 1.08 }, // m
  '1500M': { type: 'TRACK', A: 0.03768, B: 480, C: 1.85 },
};

export function computeCombinedEventPoints(eventCode: string, mark: number): number {
  const row = WA_DECATHLON_TABLES[eventCode.toUpperCase()];
  if (!row || !Number.isFinite(mark) || mark <= 0) return 0;
  if (row.type === 'TRACK') {
    if (mark >= row.B) return 0;
    return Math.floor(row.A * Math.pow(row.B - mark, row.C));
  }
  if (mark <= row.B) return 0;
  return Math.floor(row.A * Math.pow(mark - row.B, row.C));
}

export function computeAthleticsTeamPointsAndMedals(
  events: Array<{ isRelay?: boolean; standings: Array<{ club: string; place: number }> }>,
  pointsTable: number[] = [8, 7, 6, 5, 4, 3, 2, 1],
  relayMultiplier = 2
) {
  const clubs = new Map<string, { club: string; points: number; gold: number; silver: number; bronze: number }>();
  for (const ev of events) {
    const mult = ev.isRelay ? relayMultiplier : 1;
    for (const s of ev.standings) {
      const row = clubs.get(s.club) || { club: s.club, points: 0, gold: 0, silver: 0, bronze: 0 };
      const base = pointsTable[s.place - 1] ?? 0;
      row.points += base * mult;
      if (s.place === 1) row.gold += 1;
      else if (s.place === 2) row.silver += 1;
      else if (s.place === 3) row.bronze += 1;
      clubs.set(s.club, row);
    }
  }
  return Array.from(clubs.values()).sort(
    (a, b) => b.points - a.points || b.gold - a.gold || b.silver - a.silver || b.bronze - a.bronze || a.club.localeCompare(b.club)
  );
}

export class AthleticsRuleEngine implements SportRuleEngine {
  readonly sport = 'Athletics';
  readonly version = '3.0.0';

  getDefaultRules(
    format: string,
    profileType: RuleProfileType = 'OFFICIAL',
    overrides: Record<string, any> = {}
  ): Record<string, any> {
    const requestedKey = String(overrides.presetKey || '').toUpperCase() as AthleticsPresetKey;
    const presetKey: Exclude<AthleticsPresetKey, 'CUSTOM'> =
      requestedKey && requestedKey !== 'CUSTOM' && requestedKey in ATHLETICS_PRESETS
        ? requestedKey
        : 'WA_SENIOR';
    const p = ATHLETICS_PRESETS[presetKey];
    const discipline: AthleticsEventDiscipline =
      overrides.discipline ||
      (String(format || '').toLowerCase().includes('relay')
        ? 'RELAY'
        : String(format || '').toLowerCase().includes('high') || String(format || '').toLowerCase().includes('vault')
        ? 'VERTICAL_FIELD'
        : String(format || '').toLowerCase().includes('jump') || String(format || '').toLowerCase().includes('throw') || String(format || '').toLowerCase().includes('shot')
        ? 'HORIZONTAL_FIELD'
        : 'TRACK');

    return {
      profileType,
      presetKey,
      discipline,
      trialsInitial: p.trialsInitial,
      trialsFinalCut: p.trialsFinalCut,
      trialsFinalBonus: p.trialsFinalBonus,
      attemptClockSeconds: p.attemptClockSeconds,
      windMaxLegal: p.windMaxLegal,
      handTimingAllowed: p.handTimingAllowed,
      teamPointsTable: p.teamPointsTable,
      relayMultiplier: p.relayMultiplier,
      tieQualifyMode: p.tieQualifyMode,
      verticalTieMode: p.verticalTieMode,
      meetRecord: overrides.meetRecord ?? null,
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
    const bibs = new Set<string>();
    for (const p of [...ctx.team1Lineup, ...ctx.team2Lineup]) {
      if (p.jerseyNumber) {
        if (bibs.has(String(p.jerseyNumber))) {
          return fail('DUPLICATE_BIB', `Duplicate bib number #${p.jerseyNumber} detected.`);
        }
        bibs.add(String(p.jerseyNumber));
      }
    }
    return ok();
  }

  validateMatchStart(ctx: MatchEngineContext): RuleValidationResult {
    return this.validateMatchSetup(ctx);
  }

  validateScoringAction(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    const rules = this.getRules(ctx);
    const p = event.payload || {};
    if (event.eventType === 'TRACK_RESULT' && p.isHandTime && !rules.handTimingAllowed) {
      return fail('HAND_TIME_DISALLOWED', 'Hand timing ("h") is disabled for this preset.');
    }
    if (event.eventType === 'CLAIM_RECORD') {
      const wind = typeof p.windMs === 'number' ? p.windMs : null;
      if (wind != null && wind > Number(rules.windMaxLegal ?? 2.0)) {
        return fail('ILLEGAL_WIND_RECORD', `Wind +${wind} m/s exceeds +${rules.windMaxLegal ?? 2.0} m/s — mark is wind-assisted ("w"), cannot set PB/Record.`);
      }
      if (p.isHandTime) {
        return fail('HAND_TIME_RECORD_BLOCKED', 'Hand-timed mark ("h") cannot set an electronic record.');
      }
    }
    if (event.eventType === 'FIELD_TRIAL') {
      const st = this.applyScoringAction(ctx, ctx.events, ctx.status).state;
      const athlete = event.actorName || '';
      const existing = (st.fieldTrials?.[athlete] || []).length;
      const initial = Number(rules.trialsInitial ?? 3);
      if (existing >= initial && !p.madeFinalCut && Number(rules.trialsFinalBonus ?? 0) > 0) {
        return fail('TRIAL_OUTSIDE_TOP_CUT', `${athlete} did not make the top-${rules.trialsFinalCut ?? 8} cut for bonus trials.`);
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
    const windMax = Number(rules.windMaxLegal ?? 2.0);
    const isCombined = rules.presetKey === 'COMBINED_EVENTS' || rules.discipline === 'COMBINED';
    const activeEvents = events.filter((e) => !e.isReverted).sort((a, b) => a.sequenceNo - b.sequenceNo);

    const trackResults: Array<{
      athleteName: string;
      club: string;
      timeSeconds: number | null;
      windMs: number | null;
      windAssisted: boolean;
      isHandTime: boolean;
      reactionWarning: boolean;
      status: string;
      reason?: string;
    }> = [];
    const fieldTrials: Record<string, Array<{ mark: number | null; code: 'MARK' | 'X' | '-'; windMs?: number | null; foulReason?: string }>> = {};
    const verticalRecords: Record<string, Array<{ height: number; marks: Array<'O' | 'X' | '-'> }>> = {};
    const falseStarts: Array<{ athleteName: string; action: 'FIELD_WARNING' | 'DQ'; reactionSeconds?: number | null }> = [];
    let fieldWarningIssued = false;
    const records: Array<{ athleteName: string; type: 'MEET_RECORD' | 'PB'; mark: string; windMs?: number | null }> = [];
    const playerStats: Record<string, Record<string, any>> = {};
    const ensureP = (name?: string | null) => {
      if (!name) return null;
      if (!playerStats[name]) playerStats[name] = { bestMark: null, place: null, status: 'OK', falseStarts: 0 };
      return playerStats[name];
    };

    for (const ev of activeEvents) {
      const p = parseEventPayload(ev.payloadJson);
      const actor = ev.actorName || ev.teamName || 'Athlete';

      if (ev.eventType === 'FALSE_START') {
        const ps = ensureP(actor);
        if (ps) ps.falseStarts += 1;
        const rx = typeof p.reactionSeconds === 'number' ? p.reactionSeconds : null;
        if (isCombined && !fieldWarningIssued) {
          fieldWarningIssued = true;
          falseStarts.push({ athleteName: actor, action: 'FIELD_WARNING', reactionSeconds: rx });
        } else {
          falseStarts.push({ athleteName: actor, action: 'DQ', reactionSeconds: rx });
          trackResults.push({
            athleteName: actor,
            club: ev.teamName || '',
            timeSeconds: null,
            windMs: null,
            windAssisted: false,
            isHandTime: false,
            reactionWarning: rx != null && rx < 0.1,
            status: 'DQ',
            reason: 'FALSE_START',
          });
          if (ps) ps.status = 'DQ';
        }
        continue;
      }

      if (ev.eventType === 'TRACK_RESULT') {
        const t = typeof p.timeSeconds === 'number' ? p.timeSeconds : null;
        const wind = typeof p.windMs === 'number' ? p.windMs : null;
        const windAssisted = wind != null && wind > windMax;
        const rx = typeof p.reactionSeconds === 'number' ? p.reactionSeconds : null;
        const status = String(p.status || 'OK').toUpperCase();
        trackResults.push({
          athleteName: actor,
          club: ev.teamName || '',
          timeSeconds: t,
          windMs: wind,
          windAssisted,
          isHandTime: Boolean(p.isHandTime),
          reactionWarning: rx != null && rx < 0.1,
          status,
          reason: p.reason,
        });
        const ps = ensureP(actor);
        if (ps) {
          ps.bestMark = t;
          ps.status = status;
          ps.windAssisted = windAssisted;
        }
        if (
          status === 'OK' &&
          t != null &&
          !windAssisted &&
          !p.isHandTime &&
          typeof rules.meetRecord === 'number' &&
          t < rules.meetRecord
        ) {
          records.push({ athleteName: actor, type: 'MEET_RECORD', mark: `${t.toFixed(2)}s`, windMs: wind });
        }
        continue;
      }

      if (ev.eventType === 'FIELD_TRIAL') {
        const code = (String(p.code || 'MARK').toUpperCase() as 'MARK' | 'X' | '-');
        const mark = code === 'MARK' && typeof p.mark === 'number' ? p.mark : null;
        const list = fieldTrials[actor] || [];
        list.push({ mark, code, windMs: typeof p.windMs === 'number' ? p.windMs : null, foulReason: p.foulReason });
        fieldTrials[actor] = list;
        const ps = ensureP(actor);
        if (ps && mark != null) {
          ps.bestMark = ps.bestMark == null ? mark : Math.max(Number(ps.bestMark), mark);
        }
        continue;
      }

      if (ev.eventType === 'VERTICAL_ATTEMPT') {
        const height = Number(p.height || 0);
        const mark = (String(p.mark || 'O').toUpperCase() as 'O' | 'X' | '-');
        const rec = verticalRecords[actor] || [];
        let row = rec.find((r) => r.height === height);
        if (!row) {
          row = { height, marks: [] };
          rec.push(row);
          rec.sort((a, b) => a.height - b.height);
        }
        row.marks.push(mark);
        verticalRecords[actor] = rec;
        continue;
      }

      if (ev.eventType === 'STATUS' || ev.eventType === 'DQ' || ev.eventType === 'DNF' || ev.eventType === 'DNS') {
        const st = ev.eventType === 'STATUS' ? String(p.status || 'DQ').toUpperCase() : ev.eventType;
        trackResults.push({
          athleteName: actor,
          club: ev.teamName || '',
          timeSeconds: null,
          windMs: null,
          windAssisted: false,
          isHandTime: false,
          reactionWarning: false,
          status: st,
          reason: p.reason || st,
        });
        const ps = ensureP(actor);
        if (ps) ps.status = st;
      }
    }

    const sortedTrack = [...trackResults]
      .filter((r) => r.status === 'OK' && r.timeSeconds != null)
      .sort((a, b) => (a.timeSeconds as number) - (b.timeSeconds as number));
    const fieldPlacings = Object.keys(fieldTrials).length > 0
      ? computeHorizontalPlacing(
          Object.entries(fieldTrials).map(([athleteName, trials]) => ({ athleteName, trials })),
          { windMaxLegal: windMax, topCut: Number(rules.trialsFinalCut ?? 8) }
        )
      : [];
    const verticalPlacings = Object.keys(verticalRecords).length > 0
      ? computeVerticalCountback(
          Object.entries(verticalRecords).map(([athleteName, attempts]) => ({ athleteName, attempts })),
          { tieMode: rules.verticalTieMode }
        )
      : null;

    const leader =
      sortedTrack[0]?.athleteName ||
      fieldPlacings[0]?.athleteName ||
      verticalPlacings?.standings[0]?.athleteName ||
      null;

    return {
      team1ScoreDisplay: sortedTrack[0]
        ? `${sortedTrack[0].timeSeconds!.toFixed(2)}s${sortedTrack[0].windAssisted ? 'w' : ''}`
        : fieldPlacings[0]?.bestMark != null
        ? `${fieldPlacings[0].bestMark.toFixed(2)}m`
        : `${trackResults.length} entries`,
      team2ScoreDisplay: verticalPlacings?.standings[0]?.highestCleared != null
        ? `${verticalPlacings.standings[0].highestCleared.toFixed(2)}m`
        : `${records.length} MR`,
      winnerName: targetStatus === 'COMPLETED' ? leader : null,
      resultSummary: leader ? `Leader: ${leader} (${rules.presetKey})` : `Athletics Meet (${rules.discipline})`,
      playerStats,
      teamStats: {
        team1: { entries: trackResults.length + fieldPlacings.length, records: records.length },
        team2: { falseStarts: falseStarts.length },
      },
      state: {
        sport: 'Athletics',
        presetKey: rules.presetKey,
        discipline: rules.discipline,
        windMaxLegal: windMax,
        trackResults,
        sortedTrack,
        fieldTrials,
        fieldPlacings,
        verticalRecords,
        verticalPlacings,
        falseStarts,
        fieldWarningIssued,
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
    return this.applyScoringAction(ctx, ctx.events, ctx.status).resultSummary || `${ctx.team1Name} Meet`;
  }
}
