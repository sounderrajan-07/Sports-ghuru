import { MATCH_STATUS } from '@sports-ghuru/shared';
import { fail, LineupPlayerInput, ok, RuleProfileType, RuleValidationResult } from './types.js';

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  [MATCH_STATUS.DRAFT]: [
    MATCH_STATUS.SETUP,
    MATCH_STATUS.SCHEDULED,
    MATCH_STATUS.LINEUP_CONFIRMED,
    MATCH_STATUS.LIVE,
    MATCH_STATUS.CANCELLED,
  ],
  [MATCH_STATUS.SETUP]: [
    MATCH_STATUS.LINEUP_CONFIRMED,
    MATCH_STATUS.READY,
    MATCH_STATUS.SCHEDULED,
    MATCH_STATUS.LIVE,
    MATCH_STATUS.CANCELLED,
  ],
  [MATCH_STATUS.LINEUP_CONFIRMED]: [
    MATCH_STATUS.READY,
    MATCH_STATUS.SCHEDULED,
    MATCH_STATUS.LIVE,
    MATCH_STATUS.CANCELLED,
  ],
  [MATCH_STATUS.READY]: [MATCH_STATUS.LIVE, MATCH_STATUS.SCHEDULED, MATCH_STATUS.CANCELLED],
  [MATCH_STATUS.SCHEDULED]: [
    MATCH_STATUS.SETUP,
    MATCH_STATUS.LINEUP_CONFIRMED,
    MATCH_STATUS.READY,
    MATCH_STATUS.LIVE,
    MATCH_STATUS.CANCELLED,
    MATCH_STATUS.ABANDONED,
  ],
  [MATCH_STATUS.LIVE]: [
    MATCH_STATUS.PAUSED,
    MATCH_STATUS.INTERRUPTED,
    MATCH_STATUS.COMPLETED,
    MATCH_STATUS.RESULT_PENDING_APPROVAL,
    MATCH_STATUS.ABANDONED,
  ],
  [MATCH_STATUS.PAUSED]: [
    MATCH_STATUS.LIVE,
    MATCH_STATUS.INTERRUPTED,
    MATCH_STATUS.COMPLETED,
    MATCH_STATUS.ABANDONED,
  ],
  [MATCH_STATUS.INTERRUPTED]: [
    MATCH_STATUS.LIVE,
    MATCH_STATUS.PAUSED,
    MATCH_STATUS.COMPLETED,
    MATCH_STATUS.ABANDONED,
  ],
  [MATCH_STATUS.COMPLETED]: [MATCH_STATUS.RESULT_PENDING_APPROVAL, MATCH_STATUS.VERIFIED, MATCH_STATUS.ABANDONED],
  [MATCH_STATUS.RESULT_PENDING_APPROVAL]: [MATCH_STATUS.VERIFIED, MATCH_STATUS.COMPLETED, MATCH_STATUS.LIVE],
  [MATCH_STATUS.VERIFIED]: [MATCH_STATUS.COMPLETED],
  [MATCH_STATUS.ABANDONED]: [],
  [MATCH_STATUS.CANCELLED]: [],
};

export function validateMatchStatusTransition(fromStatus: string, toStatus: string): RuleValidationResult {
  if (fromStatus === toStatus) return ok();
  const allowed = ALLOWED_TRANSITIONS[fromStatus] || [];
  if (!allowed.includes(toStatus)) {
    return fail(
      'INVALID_STATUS_TRANSITION',
      `Cannot transition match status from ${fromStatus} to ${toStatus}. Allowed transitions: ${allowed.join(', ') || 'None (terminal state)'}.`
    );
  }
  return ok();
}

export function validateRosterCommon(
  players: LineupPlayerInput[],
  teamName: string,
  opts: {
    requireCaptain?: boolean;
    requireViceCaptain?: boolean;
    minStarting?: number;
    maxStarting?: number;
  }
): RuleValidationResult {
  const seenNames = new Set<string>();
  const seenAthletes = new Set<string>();

  for (const p of players) {
    const cleanName = p.playerName.trim().toLowerCase();
    if (seenNames.has(cleanName)) {
      return fail(
        'DUPLICATE_PLAYER',
        `Duplicate player "${p.playerName}" found in ${teamName}. Each player can appear only once.`
      );
    }
    seenNames.add(cleanName);

    if (p.athleteProfileId) {
      if (seenAthletes.has(p.athleteProfileId)) {
        return fail(
          'DUPLICATE_ATHLETE_IDENTITY',
          `Duplicate Sports Ghuru athlete identity for "${p.playerName}" in ${teamName}.`
        );
      }
      seenAthletes.add(p.athleteProfileId);
    }

    if (p.eligibilityStatus && p.eligibilityStatus !== 'ELIGIBLE') {
      return fail(
        'INELIGIBLE_PLAYER',
        `Player "${p.playerName}" in ${teamName} is marked ${p.eligibilityStatus} and cannot participate.`
      );
    }
  }

  const starters = players.filter((p) => p.lineupStatus !== 'SUBSTITUTE' && p.lineupStatus !== 'INELIGIBLE');
  if (opts.minStarting !== undefined && starters.length < opts.minStarting) {
    return fail(
      'INCOMPLETE_LINEUP',
      `Starting lineup incomplete for ${teamName}. Selected ${starters.length}, but ${opts.minStarting} starting players are required.`
    );
  }
  if (opts.maxStarting !== undefined && starters.length > opts.maxStarting) {
    return fail(
      'LINEUP_OVERFLOW',
      `Cannot exceed ${opts.maxStarting} starting players for ${teamName} (selected ${starters.length}).`
    );
  }

  const captains = players.filter((p) => p.isCaptain);
  const viceCaptains = players.filter((p) => p.isViceCaptain);

  if (captains.length > 1) {
    return fail('MULTIPLE_CAPTAINS', `${teamName} can only designate one Captain.`);
  }
  if (viceCaptains.length > 1) {
    return fail('MULTIPLE_VICE_CAPTAINS', `${teamName} can only designate one Vice-Captain.`);
  }
  if (opts.requireCaptain && captains.length === 0) {
    return fail('CAPTAIN_REQUIRED', `${teamName} must designate a Captain from the lineup.`);
  }
  if (opts.requireViceCaptain && viceCaptains.length === 0) {
    return fail('VICE_CAPTAIN_REQUIRED', `${teamName} must designate a Vice-Captain from the lineup.`);
  }
  if (
    captains[0] &&
    viceCaptains[0] &&
    (captains[0].playerName.trim().toLowerCase() === viceCaptains[0].playerName.trim().toLowerCase() ||
      (captains[0].athleteProfileId &&
        viceCaptains[0].athleteProfileId &&
        captains[0].athleteProfileId === viceCaptains[0].athleteProfileId))
  ) {
    return fail(
      'SAME_CAPTAIN_AND_VC',
      `Captain and Vice-Captain cannot be the same player ("${captains[0].playerName}") in ${teamName}.`
    );
  }

  return ok();
}

export function normalizeRuleProfileType(val?: string | null): RuleProfileType {
  if (val === 'COMPETITION' || val === 'LOCAL' || val === 'FRIENDLY') return val;
  return 'OFFICIAL';
}
