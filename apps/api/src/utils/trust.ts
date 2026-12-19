import { prisma } from './prisma.js';

/**
 * Verified Stats trust levels (product headline: "Stats parents, coaches and
 * scouts can trust").
 *
 * Every recorded match gets exactly one level, derived deterministically from
 * who ran it and whether it was verified — never from the athlete's own claim:
 *
 *   TOURNAMENT_VERIFIED  verified match played in a tournament (independent organiser)
 *   ACADEMY_VERIFIED     verified match run by an academy
 *   OFFICIAL_SCORED      verified by a platform official, or scored by an assigned
 *                        independent scorer/official (not the match creator)
 *   SELF_SCORED          recorded by the participants themselves, unverified
 *
 * An athlete's headline level is the highest level among their completed
 * matches, with counts per level so the raw evidence is always visible.
 */
export type TrustLevel = 'TOURNAMENT_VERIFIED' | 'ACADEMY_VERIFIED' | 'OFFICIAL_SCORED' | 'SELF_SCORED';

export interface TrustLevelMeta {
  level: TrustLevel;
  rank: number;
  label: string;
  labelTa: string;
  description: string;
}

export const TRUST_META: Record<TrustLevel, TrustLevelMeta> = {
  TOURNAMENT_VERIFIED: {
    level: 'TOURNAMENT_VERIFIED',
    rank: 4,
    label: 'Tournament Verified',
    labelTa: 'போட்டி உறுதி',
    description: 'Verified result from an organised tournament fixture.',
  },
  ACADEMY_VERIFIED: {
    level: 'ACADEMY_VERIFIED',
    rank: 3,
    label: 'Academy Verified',
    labelTa: 'அகாடமி உறுதி',
    description: 'Verified result from an academy-run match.',
  },
  OFFICIAL_SCORED: {
    level: 'OFFICIAL_SCORED',
    rank: 2,
    label: 'Official Scored',
    labelTa: 'அதிகாரி பதிவு',
    description: 'Scored or verified by an assigned scorer/official.',
  },
  SELF_SCORED: {
    level: 'SELF_SCORED',
    rank: 1,
    label: 'Self-Scored',
    labelTa: 'சுய பதிவு',
    description: 'Recorded by participants; not independently verified.',
  },
};

export interface MatchTrustInputs {
  status?: string | null;
  isVerified?: boolean | null;
  tournamentId?: string | null;
  tournamentFixtureId?: string | null;
  academyId?: string | null;
  scorerUserId?: string | null;
  createdByUserId?: string | null;
  umpire1Name?: string | null;
  umpire2Name?: string | null;
  refereeName?: string | null;
  scorerName?: string | null;
  verifiedByUserId?: string | null;
}

const COMPLETED_STATUSES = new Set(['COMPLETED', 'VERIFIED', 'RESULT_PENDING_APPROVAL']);

export function isCompletedMatch(m: MatchTrustInputs): boolean {
  return Boolean(m.isVerified) || COMPLETED_STATUSES.has(String(m.status || '').toUpperCase());
}

export function matchTrustLevel(m: MatchTrustInputs): TrustLevel {
  const verified = Boolean(m.isVerified) || String(m.status || '').toUpperCase() === 'VERIFIED';
  if (verified && (m.tournamentId || m.tournamentFixtureId)) return 'TOURNAMENT_VERIFIED';
  if (verified && m.academyId) return 'ACADEMY_VERIFIED';

  const hasAssignedOfficial = Boolean(m.umpire1Name || m.umpire2Name || m.refereeName);
  const independentScorer = Boolean(
    m.scorerUserId && m.createdByUserId && m.scorerUserId !== m.createdByUserId
  );
  if (verified || hasAssignedOfficial || independentScorer || m.verifiedByUserId) {
    return 'OFFICIAL_SCORED';
  }
  return 'SELF_SCORED';
}

export interface AthleteTrustSummary {
  /** Highest trust level among the athlete's completed matches (null = none recorded). */
  highestLevel: TrustLevel | null;
  highestLabel: string | null;
  highestLabelTa: string | null;
  counts: Record<TrustLevel, number>;
  verifiedMatches: number;
  totalMatches: number;
  /** Share of completed matches at OFFICIAL_SCORED or above, 0–100. */
  verifiedShare: number;
}

function emptySummary(): AthleteTrustSummary {
  return {
    highestLevel: null,
    highestLabel: null,
    highestLabelTa: null,
    counts: { TOURNAMENT_VERIFIED: 0, ACADEMY_VERIFIED: 0, OFFICIAL_SCORED: 0, SELF_SCORED: 0 },
    verifiedMatches: 0,
    totalMatches: 0,
    verifiedShare: 0,
  };
}

export function summarizeTrust(levels: TrustLevel[]): AthleteTrustSummary {
  const summary = emptySummary();
  for (const level of levels) {
    summary.counts[level] += 1;
    summary.totalMatches += 1;
    if (level !== 'SELF_SCORED') summary.verifiedMatches += 1;
    if (!summary.highestLevel || TRUST_META[level].rank > TRUST_META[summary.highestLevel].rank) {
      summary.highestLevel = level;
    }
  }
  if (summary.highestLevel) {
    summary.highestLabel = TRUST_META[summary.highestLevel].label;
    summary.highestLabelTa = TRUST_META[summary.highestLevel].labelTa;
  }
  summary.verifiedShare = summary.totalMatches
    ? Math.round((summary.verifiedMatches / summary.totalMatches) * 100)
    : 0;
  return summary;
}

const MATCH_SELECT = {
  status: true,
  isVerified: true,
  tournamentId: true,
  tournamentFixtureId: true,
  academyId: true,
  scorerUserId: true,
  createdByUserId: true,
  umpire1Name: true,
  umpire2Name: true,
  refereeName: true,
  scorerName: true,
  verifiedByUserId: true,
} as const;

/**
 * Batch trust summaries for many athletes in two queries. Participation is
 * taken from confirmed lineups and from synced per-match stat rows, deduped
 * per match, so either data path alone produces correct levels.
 */
export async function trustByAthleteIds(ids: string[]): Promise<Map<string, AthleteTrustSummary>> {
  const unique = [...new Set(ids.filter(Boolean))];
  const result = new Map<string, AthleteTrustSummary>();
  if (!unique.length) return result;

  const [lineupRows, statRows] = await Promise.all([
    prisma.matchLineupPlayer.findMany({
      where: { athleteProfileId: { in: unique } },
      select: {
        athleteProfileId: true,
        matchId: true,
        match: { select: MATCH_SELECT },
      },
    }),
    prisma.playerMatchStat.findMany({
      where: { athleteProfileId: { in: unique } },
      select: { athleteProfileId: true, matchId: true },
    }),
  ]);

  const levelByAthleteMatch = new Map<string, Map<string, TrustLevel>>();
  const record = (athleteId: string | null, matchId: string, level: TrustLevel) => {
    if (!athleteId) return;
    let byMatch = levelByAthleteMatch.get(athleteId);
    if (!byMatch) {
      byMatch = new Map();
      levelByAthleteMatch.set(athleteId, byMatch);
    }
    const existing = byMatch.get(matchId);
    if (!existing || TRUST_META[level].rank > TRUST_META[existing].rank) byMatch.set(matchId, level);
  };

  for (const row of lineupRows) {
    if (!row.match || !isCompletedMatch(row.match)) continue;
    record(row.athleteProfileId, row.matchId, matchTrustLevel(row.match));
  }

  if (statRows.length) {
    const matchIds = [...new Set(statRows.map((r) => r.matchId))];
    const matches = await prisma.scoringMatch.findMany({
      where: { id: { in: matchIds } },
      select: { id: true, ...MATCH_SELECT },
    });
    const levelByMatch = new Map(matches.map((m) => [m.id, matchTrustLevel(m)]));
    for (const row of statRows) {
      const level = levelByMatch.get(row.matchId);
      if (level) record(row.athleteProfileId, row.matchId, level);
    }
  }

  for (const id of unique) {
    const byMatch = levelByAthleteMatch.get(id);
    result.set(id, summarizeTrust(byMatch ? [...byMatch.values()] : []));
  }
  return result;
}

export async function trustForAthlete(athleteId: string): Promise<AthleteTrustSummary> {
  const map = await trustByAthleteIds([athleteId]);
  return map.get(athleteId) || emptySummary();
}

/**
 * Academy trust score: the same Verified Stats summary, scoped to matches
 * run by one academy. Shown on the public academy profile so parents can
 * see how much of its scorecard data is independently verified.
 */
export async function academyTrustSummary(academyId: string): Promise<AthleteTrustSummary> {
  const matches = await prisma.scoringMatch.findMany({
    where: { academyId },
    select: { id: true, ...MATCH_SELECT },
  });
  const levels = matches.filter(isCompletedMatch).map(matchTrustLevel);
  return summarizeTrust(levels);
}
