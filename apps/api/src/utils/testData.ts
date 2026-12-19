/**
 * Public-surface hygiene for matches (SG-UI-03 / SG-UI-04):
 * E2E/test fixtures must never appear on public pages (home, ticker, match
 * lists), and the same fixture must never render twice.
 *
 * Detection is deliberately conservative to avoid hiding legitimate cricket
 * "Test" matches: a record is test data when its title mentions E2E, a team
 * name starts with "Test ", or the title is the synthetic "Test 0/0" pattern.
 * Internal/QA callers can pass ?includeTest=1 to include them (staging).
 */
const TEST_TEAM_RE = /^test[\s_-]/i;
const E2E_RE = /\be2e\b/i;
const SYNTHETIC_TEST_TITLE_RE = /^tests?\s+\d+\s*\/\s*\d+/i;

export function isTestMatchRecord(rec: {
  title?: string | null;
  tournamentName?: string | null;
  team1Name?: string | null;
  team2Name?: string | null;
}): boolean {
  const title = String(rec.title || rec.tournamentName || '');
  if (E2E_RE.test(title)) return true;
  if (SYNTHETIC_TEST_TITLE_RE.test(title.trim())) return true;
  if (TEST_TEAM_RE.test(String(rec.team1Name || '').trim())) return true;
  if (TEST_TEAM_RE.test(String(rec.team2Name || '').trim())) return true;
  return false;
}

/** Normalised identity used to collapse duplicate fixtures in public lists. */
export function matchDedupeKey(m: {
  sport?: string | null;
  team1Name?: string | null;
  team2Name?: string | null;
  matchTime?: string | null;
  scheduledAt?: string | null;
  venue?: string | null;
}): string {
  const date = String(m.matchTime || m.scheduledAt || '').slice(0, 10);
  return [
    String(m.sport || '').toLowerCase(),
    String(m.team1Name || '').trim().toLowerCase(),
    String(m.team2Name || '').trim().toLowerCase(),
    date || String(m.venue || '').trim().toLowerCase(),
  ].join('|');
}

/**
 * Dedupe by key, preferring verified records, then the most recently updated.
 * Rows without a usable key (missing teams) are kept as-is.
 */
export function dedupeMatches<T extends Record<string, any>>(rows: T[]): T[] {
  const byKey = new Map<string, T>();
  const passthrough: T[] = [];
  for (const row of rows) {
    const key = matchDedupeKey(row);
    if (!row.team1Name || !row.team2Name) {
      passthrough.push(row);
      continue;
    }
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, row);
      continue;
    }
    const score = (r: T) =>
      (r.isVerified ? 2 : 0) + (r.status === 'COMPLETED' || r.status === 'VERIFIED' ? 1 : 0);
    const rowUpdated = row.updatedAt ? new Date(row.updatedAt).getTime() : 0;
    const exUpdated = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
    if (score(row) > score(existing) || (score(row) === score(existing) && rowUpdated > exUpdated)) {
      byKey.set(key, row);
    }
  }
  return [...byKey.values(), ...passthrough];
}

export function shouldIncludeTestData(reqQuery: Record<string, unknown>): boolean {
  return reqQuery.includeTest === '1' || reqQuery.includeTest === 'true';
}
