export type MatchOversLockState = 'draft' | 'toss' | 'live';

export function humanMatchStatus(status?: string | null): string {
  const s = String(status || '').trim().toUpperCase();
  if (!s) return 'Upcoming';
  const map: Record<string, string> = {
    LIVE: 'Live',
    PAUSED: 'Paused',
    INNINGS_BREAK: 'Innings break',
    COMPLETED: 'Completed',
    VERIFIED: 'Verified result',
    RESULT_PENDING_APPROVAL: 'Result awaiting approval',
    PENDING_VERIFICATION: 'Result awaiting approval',
    PENDING_APPROVAL: 'Result awaiting approval',
    ABANDONED: 'Abandoned',
    NO_RESULT: 'No result',
    CANCELLED: 'Cancelled',
    POSTPONED: 'Postponed',
    DRAFT: 'Draft',
    SCHEDULED: 'Upcoming',
    UPCOMING: 'Upcoming',
    READY: 'Ready to start',
    TOSS_DONE: 'Toss done',
  };
  if (map[s]) return map[s];
  // Never leak raw UPPER_SNAKE_CASE enums publicly.
  const cleaned = s.replace(/_/g, ' ').toLowerCase();
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function humanEventLabel(eventType?: string | null): string {
  const s = String(eventType || '').trim().toUpperCase();
  if (!s) return 'Update';
  const map: Record<string, string> = {
    BALL: 'Ball',
    START_INNINGS: 'Innings started',
    END_INNINGS: 'Innings ended',
    SET_PLAYERS: 'Players set',
    CHANGE_BOWLER: 'Bowler changed',
    RETIRE_HURT: 'Retired hurt',
    RETIRE_OUT: 'Retired out',
    RETURN_RETIRED_HURT: 'Batter returned',
    SET_DLS_TARGET: 'Rain target (DLS)',
    RAIN_INTERRUPTION: 'Rain delay',
    PENALTY_RUNS: 'Penalty runs',
    DEAD_BALL: 'Dead ball',
    DRS_REVIEW: 'Review (DRS)',
    IMPACT_INTRODUCE: 'Impact player',
    SUPER_OVER_BALL: 'Super over',
    WICKET: 'Wicket',
    GOAL: 'Goal',
    POINT: 'Point',
    RAID: 'Raid',
    CARD: 'Card',
    SUBSTITUTION: 'Sub',
    TIMEOUT: 'Timeout',
    STATUS_CHANGE: 'Status',
    CORRECTION: 'Correction',
    UNDO: 'Undo',
  };
  if (map[s]) return map[s];
  const cleaned = s.replace(/_/g, ' ').toLowerCase();
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function formatDateDMY(input?: string | Date | null): string {
  if (!input) return '';
  if (typeof input === 'string') {
    const isoMatch = input.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return String(input);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export type NormalizedDismissal =
  | 'Bowled'
  | 'Caught'
  | 'Caught & Bowled'
  | 'LBW'
  | 'Run Out'
  | 'Stumped'
  | 'Hit Wicket'
  | 'Retired Hurt'
  | 'Retired Out'
  | 'Timed Out'
  | 'Obstructing the Field'
  | 'Absent Hurt';

export function normalizeDismissalType(raw?: string | null): NormalizedDismissal {
  const s = String(raw || '').trim().toLowerCase();
  if (!s || s === 'b' || s === 'bowled') return 'Bowled';
  if (
    s === 'caught & bowled' ||
    s === 'caught and bowled' ||
    s === 'caught_and_bowled' ||
    s === 'c & b' ||
    s === 'c&b'
  ) {
    return 'Caught & Bowled';
  }
  if (s === 'caught' || s === 'c' || s === 'catch') return 'Caught';
  if (s === 'lbw' || s.includes('leg before')) return 'LBW';
  if (s === 'run out' || s === 'run_out' || s === 'runout') return 'Run Out';
  if (s === 'stumped' || s === 'st' || s === 'stump') return 'Stumped';
  if (s === 'hit wicket' || s === 'hit_wicket' || s === 'hitwicket') return 'Hit Wicket';
  if (s === 'retired hurt' || s === 'retired_hurt') return 'Retired Hurt';
  if (s === 'retired out' || s === 'retired_out') return 'Retired Out';
  if (s === 'timed out' || s === 'timed_out') return 'Timed Out';
  if (s.includes('obstruct')) return 'Obstructing the Field';
  if (s.includes('absent')) return 'Absent Hurt';
  return 'Bowled';
}

export function formatDismissalText(params: {
  wicketType?: string | null;
  fielder?: string | null;
  bowler?: string | null;
  directHit?: boolean;
}): string {
  const wt = normalizeDismissalType(params.wicketType);
  const f = String(params.fielder || '').trim();
  const b = String(params.bowler || '').trim();
  switch (wt) {
    case 'Caught & Bowled':
      return b ? `c & b ${b}` : 'c & b';
    case 'Caught':
      if (f && b && f.toLowerCase() === b.toLowerCase()) return `c & b ${b}`;
      if (f && b) return `c ${f} b ${b}`;
      return b ? `c & b ${b}` : f ? `c ${f}` : 'caught';
    case 'Bowled':
      return b ? `b ${b}` : 'bowled';
    case 'LBW':
      return b ? `lbw b ${b}` : 'lbw';
    case 'Run Out': {
      const tag = f ? (params.directHit ? `${f}, direct hit` : f) : params.directHit ? 'direct hit' : '';
      return tag ? `run out (${tag})` : 'run out';
    }
    case 'Stumped':
      if (f && b) return `st ${f} b ${b}`;
      return b ? `st b ${b}` : 'stumped';
    case 'Hit Wicket':
      return b ? `hit wicket b ${b}` : 'hit wicket';
    case 'Retired Hurt':
      return 'retired hurt';
    case 'Retired Out':
      return 'retired out';
    case 'Timed Out':
      return 'timed out';
    case 'Obstructing the Field':
      return 'obstructing the field';
    case 'Absent Hurt':
      return 'absent hurt';
    default:
      return b ? `b ${b}` : 'out';
  }
}

export interface PlainCricketLine {
  key: 'partnership' | 'crr' | 'rrr' | 'projected' | 'dls';
  en: string;
  ta: string;
  info?: string;
}

export function formatCricketSituation(params: {
  inningsIndex: number;
  totalInnings: number;
  runs: number;
  wickets: number;
  legalBalls: number;
  maxOvers: number;
  ballsPerOver?: number;
  target?: number | null;
  isDecidedOrDone?: boolean;
  partnershipRuns?: number;
  partnershipBalls?: number;
  striker?: string;
  nonStriker?: string;
  dlsParScore?: number | null;
  hasRainEvent?: boolean;
}): PlainCricketLine[] {
  const lines: PlainCricketLine[] = [];
  const bpo = Math.max(1, Number(params.ballsPerOver || 6));
  const legalBalls = Math.max(0, Number(params.legalBalls || 0));
  const runs = Math.max(0, Number(params.runs || 0));
  const maxOvers = Math.max(1, Number(params.maxOvers || 20));
  const totalBalls = maxOvers * bpo;

  // Partnership: hide before 1st ball
  const pBalls = Math.max(0, Number(params.partnershipBalls || 0));
  const pRuns = Math.max(0, Number(params.partnershipRuns || 0));
  if (pBalls > 0 || pRuns > 0) {
    const pair =
      params.striker && params.nonStriker ? ` (${params.striker} & ${params.nonStriker})` : '';
    lines.push({
      key: 'partnership',
      en: `Partnership: ${pRuns} runs from ${pBalls} ${pBalls === 1 ? 'ball' : 'balls'}${pair}`,
      ta: `Partnership: ${pBalls} ball-la ${pRuns} runs`,
    });
  }

  // CRR: show after 1 completed over
  const crrRaw = legalBalls > 0 ? (runs / legalBalls) * bpo : 0;
  const crrSafe = Number.isFinite(crrRaw) ? crrRaw : 0;
  if (legalBalls >= bpo) {
    lines.push({
      key: 'crr',
      en: `Scoring at ${crrSafe.toFixed(1)} runs per over`,
      ta: `Over-ku ${crrSafe.toFixed(1)} runs adikkiranga`,
    });
  }

  // RRR: chase only, hide when decided, target reached, or 1st innings
  const isChase = params.inningsIndex >= 1 && params.target != null && params.target > 0;
  if (isChase && !params.isDecidedOrDone) {
    const needed = params.target! - runs;
    const ballsLeft = Math.max(0, totalBalls - legalBalls);
    if (needed > 0 && ballsLeft > 0) {
      const rrrRaw = (needed / ballsLeft) * bpo;
      const rrrSafe = Number.isFinite(rrrRaw) ? rrrRaw : 0;
      lines.push({
        key: 'rrr',
        en: `Need ${needed} runs from ${ballsLeft} ${ballsLeft === 1 ? 'ball' : 'balls'} (${rrrSafe.toFixed(1)} runs per over needed)`,
        ta: `Jeyikka ${needed} runs venum, ${ballsLeft} ball-la (over-ku ${rrrSafe.toFixed(1)})`,
      });
    }
  }

  // Projected score: 1st innings only, after 1 completed over, not done
  if (!isChase && params.totalInnings === 1 && !params.isDecidedOrDone && legalBalls >= bpo) {
    const projectedRaw = Math.round(crrSafe * maxOvers);
    const maxSane = maxOvers * bpo * 6;
    if (Number.isFinite(projectedRaw) && projectedRaw > 0 && projectedRaw <= maxSane) {
      lines.push({
        key: 'projected',
        en: `At this rate: about ${projectedRaw} (estimate)`,
        ta: `Indha speed-la: kitta thatta ${projectedRaw} (kanippu)`,
        info: `Calculated as current rate (${crrSafe.toFixed(1)} runs/over) × ${maxOvers} overs.`,
      });
    }
  }

  // DLS par: strictly ONLY when rain rule / DLS event is actually recorded
  if (params.hasRainEvent && params.dlsParScore != null && Number.isFinite(Number(params.dlsParScore))) {
    const par = Math.round(Number(params.dlsParScore));
    const diff = runs - par;
    const statusEn =
      diff > 0 ? `ahead by ${diff}` : diff < 0 ? `behind by ${Math.abs(diff)}` : 'level';
    const statusTa =
      diff > 0 ? `${diff} runs munnadi` : diff < 0 ? `${Math.abs(diff)} runs pinnadi` : 'samam';
    lines.push({
      key: 'dls',
      en: `Rain rule (DLS): par score now ${par} — ${statusEn}`,
      ta: `Mazhai rule (DLS): ippo par ${par} — ${statusTa}`,
    });
  }

  return lines;
}

export function computeOversLockState(params: {
  status?: string | null;
  tossWinner?: string | null;
  legalBallsBowled?: number;
  hasBallEvents?: boolean;
}): MatchOversLockState {
  const s = String(params.status || '').toUpperCase();
  if (
    s === 'LIVE' ||
    s === 'PAUSED' ||
    s === 'INNINGS_BREAK' ||
    s === 'COMPLETED' ||
    s === 'VERIFIED' ||
    s === 'RESULT_PENDING_APPROVAL' ||
    Boolean(params.hasBallEvents) ||
    Number(params.legalBallsBowled || 0) > 0
  ) {
    return 'live';
  }
  if (s === 'TOSS_DONE' || Boolean(params.tossWinner)) {
    return 'toss';
  }
  return 'draft';
}

export function recommendMaxOversPerBowler(overs: number): number {
  const safe = Math.max(1, Math.floor(Number(overs) || 1));
  return Math.max(1, Math.ceil(safe / 5));
}

export function validateCustomOvers(params: {
  overs: number;
  ballsPerOver?: number;
  maxOversPerBowler?: number;
  powerplayOvers?: number;
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const overs = Number(params.overs);
  if (!Number.isFinite(overs) || !Number.isInteger(overs) || overs < 1 || overs > 50) {
    errors.push('Overs per side must be a whole number between 1 and 50.');
  }
  if (params.ballsPerOver !== undefined) {
    const bpo = Number(params.ballsPerOver);
    if (!Number.isFinite(bpo) || !Number.isInteger(bpo) || bpo < 4 || bpo > 10) {
      errors.push('Balls per over must be between 4 and 10.');
    }
  }
  if (params.maxOversPerBowler !== undefined && Number.isFinite(overs) && overs >= 1) {
    const maxBw = Number(params.maxOversPerBowler);
    if (!Number.isFinite(maxBw) || maxBw < 1 || maxBw > overs) {
      errors.push(`Max overs per bowler must be between 1 and ${overs}.`);
    }
  }
  if (params.powerplayOvers !== undefined && Number.isFinite(overs) && overs >= 1) {
    const pp = Number(params.powerplayOvers);
    if (!Number.isFinite(pp) || pp < 0 || pp > overs) {
      errors.push(`Powerplay overs must be between 0 and ${overs}.`);
    }
  }
  return { valid: errors.length === 0, errors };
}

export function formatOversLockLabel(overs: number, lockState: MatchOversLockState): string {
  if (lockState === 'live') return `Overs fixed: ${overs} per side (locked after 1st ball — rain changes only)`;
  if (lockState === 'toss') return `Overs fixed: ${overs} per side (locked after toss)`;
  return `${overs} overs per side (editable in draft)`;
}
