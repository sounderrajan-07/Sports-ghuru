/**
 * Pure server-reconciled clock math, rule validators & sourced-record guards (Phase 7).
 * Clocks are scoring tools first, animations second — accuracy beats decoration.
 */

export interface CricketChaseMetrics {
  runsNeeded: number | null;
  ballsRemaining: number | null;
  currentRunRate: number;
  requiredRunRate: number | null;
  projectedScore: number | null; // 1st innings only
  formulaLineEn: string;
  formulaLineTa: string;
  winPercent: null;
  winPercentNote: string;
}

export function computeCricketChaseMetrics(params: {
  inningsNumber: 1 | 2;
  targetRuns?: number | null;
  currentRuns: number;
  legalBalls: number;
  totalOvers: number;
  ballsPerOver?: number;
}): CricketChaseMetrics {
  const bpo = params.ballsPerOver ?? 6;
  const totalBalls = Math.max(bpo, Math.round(params.totalOvers * bpo));
  const curBalls = Math.max(0, Math.min(totalBalls, params.legalBalls));
  const curRuns = Math.max(0, params.currentRuns);
  const crr = curBalls > 0 ? Number(((curRuns / curBalls) * bpo).toFixed(2)) : 0;

  if (params.inningsNumber === 1 || !params.targetRuns) {
    const projected = curBalls > 0 ? Math.round((curRuns / curBalls) * totalBalls) : 0;
    return {
      runsNeeded: null,
      ballsRemaining: Math.max(0, totalBalls - curBalls),
      currentRunRate: crr,
      requiredRunRate: null,
      projectedScore: projected,
      formulaLineEn: `CRR ${crr.toFixed(2)} = ${curRuns} runs ÷ ${(curBalls / bpo).toFixed(1)} ov · Projected ${projected} at current pace`,
      formulaLineTa: `CRR ${crr.toFixed(2)} · தற்போதைய வேகத்தில் கணிக்கப்பட்ட ஸ்கோர் ${projected}`,
      winPercent: null,
      winPercentNote: 'Win % hidden until an approved probability model is enabled.',
    };
  }

  const runsNeeded = Math.max(0, params.targetRuns - curRuns);
  const ballsRemaining = Math.max(0, totalBalls - curBalls);
  const rrr = ballsRemaining > 0 ? Number(((runsNeeded / ballsRemaining) * bpo).toFixed(2)) : null;

  return {
    runsNeeded,
    ballsRemaining,
    currentRunRate: crr,
    requiredRunRate: rrr,
    projectedScore: null,
    formulaLineEn:
      rrr !== null
        ? `Need ${runsNeeded} off ${ballsRemaining} balls · RRR ${rrr.toFixed(2)} vs CRR ${crr.toFixed(2)}`
        : runsNeeded === 0
          ? 'Target reached'
          : `Short by ${runsNeeded} runs (overs completed)`,
    formulaLineTa:
      rrr !== null
        ? `${ballsRemaining} பந்துகளில் ${runsNeeded} ரன்கள் தேவை · RRR ${rrr.toFixed(2)}`
        : runsNeeded === 0
          ? 'இலக்கு எட்டப்பட்டது'
          : `${runsNeeded} ரன்கள் குறைவு`,
    winPercent: null,
    winPercentNote: 'Win % hidden until an approved probability model is enabled.',
  };
}

/** Chess increment & flag-fall math (no silent rounding drift). */
export function applyChessMove(params: {
  remainingMs: number;
  elapsedSinceTurnMs: number;
  incrementMs: number;
}): { nextRemainingMs: number; flagFallen: boolean } {
  const afterElapsed = params.remainingMs - Math.max(0, params.elapsedSinceTurnMs);
  if (afterElapsed <= 0) return { nextRemainingMs: 0, flagFallen: true };
  return { nextRemainingMs: afterElapsed + Math.max(0, params.incrementMs), flagFallen: false };
}

export function canPauseChessClock(role: string): boolean {
  const r = String(role || '').toUpperCase();
  return r === 'ARBITER' || r === 'OFFICIAL' || r === 'TOURNAMENT_ORGANISER' || r === 'SUPER_ADMIN' || r === 'SPORTS_ADMIN';
}

/** Kabaddi rule: bonus line is active only with >= 6 active defenders on mat. */
export function isKabaddiBonusValid(defendersOnMat: number): boolean {
  return Number.isInteger(defendersOnMat) && defendersOnMat >= 6 && defendersOnMat <= 7;
}

/** FIBA-style basketball shot clock reset validation (5v5: 24/14, 3x3: 12). */
export function validateBasketballShotClockReset(params: {
  is3x3?: boolean;
  reason: 'NEW_POSSESSION' | 'OFFENSIVE_REBOUND' | 'DEFENSIVE_FOUL_FRONTCOURT' | 'DEFENSIVE_FOUL_BACKCOURT' | 'RIM_HIT_CONTROL' | 'INVALID_NON_QUALIFYING';
}): { valid: boolean; resetSeconds: number | null; explanation: string } {
  if (params.is3x3) {
    if (params.reason === 'INVALID_NON_QUALIFYING') {
      return { valid: false, resetSeconds: null, explanation: 'Non-qualifying stoppage does not reset the 12s 3x3 shot clock.' };
    }
    return { valid: true, resetSeconds: 12, explanation: '3x3 shot clock reset to 12 seconds.' };
  }
  switch (params.reason) {
    case 'NEW_POSSESSION':
    case 'DEFENSIVE_FOUL_BACKCOURT':
      return { valid: true, resetSeconds: 24, explanation: 'Full shot clock reset to 24 seconds.' };
    case 'OFFENSIVE_REBOUND':
    case 'DEFENSIVE_FOUL_FRONTCOURT':
    case 'RIM_HIT_CONTROL':
      return { valid: true, resetSeconds: 14, explanation: 'Qualifying frontcourt reset to 14 seconds.' };
    default:
      return { valid: false, resetSeconds: null, explanation: 'Shot clock cannot be reset without a qualifying event.' };
  }
}

/** Corrects skewed client device clocks using serverNowMs (Phase 7 drift test). */
export function reconcileServerClock(params: {
  serverNowMs: number;
  clientNowMs: number;
  endsAtMs: number;
}): { driftMs: number; driftWarning: boolean; trueRemainingMs: number } {
  const driftMs = params.clientNowMs - params.serverNowMs;
  return {
    driftMs,
    driftWarning: Math.abs(driftMs) > 2500,
    trueRemainingMs: Math.max(0, params.endsAtMs - params.serverNowMs),
  };
}

export interface RecordTimingEntry {
  athlete: string;
  event: string;
  value: string;
  scope: 'WORLD' | 'INDIA' | 'SWIMMING';
  sourceUrl: string;
  verifiedDate: string; // YYYY-MM-DD
}

/** Blocks invented or unsourced records from being saved in admin. */
export function validateRecordTimingEntry(entry: Partial<RecordTimingEntry>): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!String(entry.athlete || '').trim()) errors.push('Athlete name is required.');
  if (!String(entry.event || '').trim()) errors.push('Event name is required.');
  if (!String(entry.value || '').trim()) errors.push('Record value/time is required.');
  const url = String(entry.sourceUrl || '').trim();
  if (!/^https?:\/\/\S+\.\S+/i.test(url)) {
    errors.push('A valid official sourceUrl (http/https) is required for every record.');
  }
  const dateStr = String(entry.verifiedDate || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    errors.push('verifiedDate must be in YYYY-MM-DD format.');
  }
  return { valid: errors.length === 0, errors };
}
