import type { User } from '../context/AuthContext.js';

export interface MatchAccessInfo {
  createdByUserId?: string | null;
  scorerUserId?: string | null;
  rulesConfig?: { additionalScorerUserIds?: string[] } | null;
  [key: string]: any;
}

/**
 * Who may score a match: its creator, the assigned scorer, anyone the
 * creator has additionally granted scorer access, or a platform admin.
 * Mirrors the backend assertCanScoreMatch (which also tolerates organiser /
 * official roles for direct API callers).
 */
export function canScoreMatch(match: MatchAccessInfo | null | undefined, user: User | null | undefined): boolean {
  if (!match || !user) return false;
  if (user.role === 'SUPER_ADMIN' || user.role === 'SPORTS_ADMIN') return true;
  if (match.createdByUserId === user.id || match.scorerUserId === user.id) return true;
  const additional = match.rulesConfig?.additionalScorerUserIds;
  return Array.isArray(additional) && additional.includes(user.id);
}

export function isMatchCreator(match: MatchAccessInfo | null | undefined, user: User | null | undefined): boolean {
  return Boolean(match && user && match.createdByUserId === user.id);
}
