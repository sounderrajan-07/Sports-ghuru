import { prisma } from '../../utils/prisma.js';
import { recordAuditLog } from '../../utils/audit.js';

export type ClockKey = 'match' | 'raid' | 'timeout' | 'halftime' | 'subWindow';

export interface ClockEntry {
  key: ClockKey;
  mode: 'COUNTDOWN' | 'COUNTUP';
  durationMs: number;
  running: boolean;
  startedAtMs: number | null;
  endsAtMs: number | null;
  remainingMsAtPause: number;
  elapsedMsAtPause: number;
  lastUpdatedBy: string | null;
  lastReason: string | null;
}

export interface ServerClockBundle {
  serverNowMs: number;
  driftMs: number;
  driftWarning: boolean;
  lastRaidInProgress: boolean;
  stoppageMinutes: number;
  periodStartMinute: number;
  regulationEndMinute: number;
  displayMinute: string;
  breakLabel: string | null;
  clocks: Record<ClockKey, ClockEntry>;
}

export type ClockActionType =
  | 'START_MATCH_CLOCK'
  | 'PAUSE_MATCH_CLOCK'
  | 'RESUME_MATCH_CLOCK'
  | 'RESET_MATCH_CLOCK'
  | 'START_RAID_CLOCK'
  | 'STOP_RAID_CLOCK'
  | 'EXPIRE_RAID_CLOCK'
  | 'START_TIMEOUT_CLOCK'
  | 'STOP_TIMEOUT_CLOCK'
  | 'START_HALFTIME_CLOCK'
  | 'STOP_HALFTIME_CLOCK'
  | 'START_SUB_WINDOW'
  | 'STOP_SUB_WINDOW'
  | 'SET_STOPPAGE_TIME'
  | 'SET_FOOTBALL_PERIOD'
  | 'START_BREAK_CLOCK'
  | 'STOP_BREAK_CLOCK'
  | 'RESET_SHOT_CLOCK'
  | 'START_SHOT_CLOCK'
  | 'STOP_SHOT_CLOCK'
  | 'OFFICIAL_CORRECTION';

function makeDefaultClocks(rulesConfig: Record<string, any>): Record<ClockKey, ClockEntry> {
  const halfMs = Math.max(1, Number(rulesConfig.halfMinutes ?? 20)) * 60_000;
  const raidMs = Math.max(5, Number(rulesConfig.raidSeconds ?? 30)) * 1_000;
  const timeoutMs = Math.max(10, Number(rulesConfig.timeoutSeconds ?? 90)) * 1_000;
  const htMs = Math.max(1, Number(rulesConfig.halfTimeMinutes ?? 5)) * 60_000;
  const subMs = Math.max(3, Number(rulesConfig.subWindowSeconds ?? 10)) * 1_000;
  const countUp = String(rulesConfig.clockMode || '').toUpperCase() === 'COUNTUP';

  const mk = (key: ClockKey, durationMs: number, mode: 'COUNTDOWN' | 'COUNTUP' = 'COUNTDOWN'): ClockEntry => ({
    key,
    mode,
    durationMs,
    running: false,
    startedAtMs: null,
    endsAtMs: null,
    remainingMsAtPause: durationMs,
    elapsedMsAtPause: 0,
    lastUpdatedBy: null,
    lastReason: null,
  });

  return {
    match: mk('match', halfMs, countUp ? 'COUNTUP' : 'COUNTDOWN'),
    raid: mk('raid', raidMs, 'COUNTDOWN'),
    timeout: mk('timeout', timeoutMs, 'COUNTDOWN'),
    halftime: mk('halftime', htMs, 'COUNTDOWN'),
    subWindow: mk('subWindow', subMs, 'COUNTDOWN'),
  };
}

function hydrateClock(entry: ClockEntry, nowMs: number): ClockEntry & { currentRemainingMs: number; currentElapsedMs: number } {
  if (!entry.running || !entry.startedAtMs) {
    return {
      ...entry,
      currentRemainingMs: Math.max(0, entry.remainingMsAtPause),
      currentElapsedMs: Math.max(0, entry.elapsedMsAtPause),
    };
  }
  if (entry.mode === 'COUNTUP') {
    const elapsed = entry.elapsedMsAtPause + Math.max(0, nowMs - entry.startedAtMs);
    return { ...entry, currentRemainingMs: Math.max(0, entry.durationMs - elapsed), currentElapsedMs: elapsed };
  }
  const rem = entry.endsAtMs ? Math.max(0, entry.endsAtMs - nowMs) : Math.max(0, entry.remainingMsAtPause - (nowMs - entry.startedAtMs));
  return { ...entry, currentRemainingMs: rem, currentElapsedMs: Math.max(0, entry.durationMs - rem) };
}

function loadClockMap(rulesConfig: Record<string, any>): Record<ClockKey, ClockEntry> {
  const defaults = makeDefaultClocks(rulesConfig);
  const stored = rulesConfig?.serverClocks;
  if (!stored || typeof stored !== 'object') return defaults;
  return {
    match: { ...defaults.match, ...(stored.match || {}) },
    raid: { ...defaults.raid, ...(stored.raid || {}) },
    timeout: { ...defaults.timeout, ...(stored.timeout || {}) },
    halftime: { ...defaults.halftime, ...(stored.halftime || {}) },
    subWindow: { ...defaults.subWindow, ...(stored.subWindow || {}) },
  };
}

function formatFootballDisplayMinute(
  elapsedMs: number,
  periodStartMin: number,
  regulationEndMin: number
): string {
  const totalElapsedMin = Math.floor(Math.max(0, elapsedMs) / 60_000);
  const absMin = periodStartMin + totalElapsedMin + 1;
  if (absMin > regulationEndMin) {
    return `${regulationEndMin}+${absMin - regulationEndMin}'`;
  }
  return `${absMin}'`;
}

function buildBundle(
  clocks: Record<ClockKey, ClockEntry>,
  nowMs: number,
  clientNowMs?: number,
  meta?: Record<string, any>
): ServerClockBundle {
  const m = hydrateClock(clocks.match, nowMs);
  const r = hydrateClock(clocks.raid, nowMs);
  const driftMs = typeof clientNowMs === 'number' && Number.isFinite(clientNowMs) ? clientNowMs - nowMs : 0;
  const lastRaidInProgress = Boolean(r.running && m.mode === 'COUNTDOWN' && m.currentRemainingMs <= 0);
  const stoppageMinutes = Math.max(0, Number(meta?.stoppageMinutes ?? 0));
  const periodStartMinute = Math.max(0, Number(meta?.periodStartMinute ?? 0));
  const regulationEndMinute = Math.max(1, Number(meta?.regulationEndMinute ?? Math.round(m.durationMs / 60_000)));
  const breakLabel = meta?.breakLabel || null;
  const displayMinute =
    m.mode === 'COUNTUP'
      ? formatFootballDisplayMinute(m.currentElapsedMs, periodStartMinute, regulationEndMinute)
      : `${Math.ceil(m.currentRemainingMs / 60_000)}'`;

  return {
    serverNowMs: nowMs,
    driftMs,
    driftWarning: Math.abs(driftMs) > 2500,
    lastRaidInProgress,
    stoppageMinutes,
    periodStartMinute,
    regulationEndMinute,
    displayMinute,
    breakLabel,
    clocks: {
      match: m,
      raid: r,
      timeout: hydrateClock(clocks.timeout, nowMs),
      halftime: hydrateClock(clocks.halftime, nowMs),
      subWindow: hydrateClock(clocks.subWindow, nowMs),
    },
  };
}

export async function getMatchClocks(matchId: string, clientNowMs?: number): Promise<ServerClockBundle> {
  const match = await prisma.scoringMatch.findUnique({
    where: { id: matchId },
    select: { id: true, sport: true, rulesConfigJson: true },
  });
  if (!match) throw Object.assign(new Error('Match not found'), { statusCode: 404 });

  let rulesConfig: Record<string, any> = {};
  try { rulesConfig = JSON.parse(match.rulesConfigJson || '{}'); } catch { rulesConfig = {}; }
  if (match.sport.toLowerCase() === 'football') {
    if (!rulesConfig.clockMode) rulesConfig.clockMode = 'COUNTUP';
    if (!rulesConfig.halfMinutes) rulesConfig.halfMinutes = 45;
    if (!rulesConfig.halfTimeMinutes) rulesConfig.halfTimeMinutes = 15;
  } else if (match.sport.toLowerCase() === 'basketball') {
    const is3x3 = String(rulesConfig.presetKey || '').includes('3X3') || Boolean(rulesConfig.is3x3);
    if (!rulesConfig.halfMinutes) rulesConfig.halfMinutes = Number(rulesConfig.periodMinutes ?? 10);
    if (!rulesConfig.raidSeconds) rulesConfig.raidSeconds = Number(rulesConfig.shotClockSeconds ?? (is3x3 ? 12 : 24));
    if (!rulesConfig.timeoutSeconds) rulesConfig.timeoutSeconds = is3x3 ? 30 : 60;
    if (!rulesConfig.halfTimeMinutes) rulesConfig.halfTimeMinutes = is3x3 ? 1 : 15;
  } else if (match.sport.toLowerCase() === 'badminton') {
    if (!rulesConfig.clockMode) rulesConfig.clockMode = 'COUNTUP';
    if (!rulesConfig.halfMinutes) rulesConfig.halfMinutes = 60;
    if (!rulesConfig.timeoutSeconds) rulesConfig.timeoutSeconds = 120;
    if (!rulesConfig.halfTimeMinutes) rulesConfig.halfTimeMinutes = 2;
  } else if (match.sport.toLowerCase() === 'tennis') {
    if (!rulesConfig.clockMode) rulesConfig.clockMode = 'COUNTUP';
    if (!rulesConfig.halfMinutes) rulesConfig.halfMinutes = 120;
    if (!rulesConfig.raidSeconds) rulesConfig.raidSeconds = 25;
    if (!rulesConfig.timeoutSeconds) rulesConfig.timeoutSeconds = 120;
    if (!rulesConfig.halfTimeMinutes) rulesConfig.halfTimeMinutes = 2;
  } else if (match.sport.toLowerCase() === 'table tennis') {
    if (!rulesConfig.clockMode) rulesConfig.clockMode = 'COUNTUP';
    if (!rulesConfig.halfMinutes) rulesConfig.halfMinutes = 10; // expedite game clock
    if (!rulesConfig.timeoutSeconds) rulesConfig.timeoutSeconds = 60;
    if (!rulesConfig.halfTimeMinutes) rulesConfig.halfTimeMinutes = 1;
  } else if (match.sport.toLowerCase() === 'hockey') {
    if (!rulesConfig.halfMinutes) rulesConfig.halfMinutes = Number(rulesConfig.periodMinutes ?? 15);
    if (!rulesConfig.raidSeconds) rulesConfig.raidSeconds = Number(rulesConfig.shootoutSeconds ?? 8);
    if (!rulesConfig.timeoutSeconds) rulesConfig.timeoutSeconds = 120;
    if (!rulesConfig.halfTimeMinutes) rulesConfig.halfTimeMinutes = Number(rulesConfig.halfTimeMinutes ?? 10);
  } else if (match.sport.toLowerCase() === 'athletics') {
    if (!rulesConfig.clockMode) rulesConfig.clockMode = 'COUNTUP';
    if (!rulesConfig.halfMinutes) rulesConfig.halfMinutes = 60;
    if (!rulesConfig.raidSeconds) rulesConfig.raidSeconds = Number(rulesConfig.attemptClockSeconds ?? 60);
    if (!rulesConfig.timeoutSeconds) rulesConfig.timeoutSeconds = 60;
    if (!rulesConfig.halfTimeMinutes) rulesConfig.halfTimeMinutes = 5;
  } else if (match.sport.toLowerCase() === 'swimming') {
    if (!rulesConfig.clockMode) rulesConfig.clockMode = 'COUNTUP';
    if (!rulesConfig.halfMinutes) rulesConfig.halfMinutes = 60;
    if (!rulesConfig.timeoutSeconds) rulesConfig.timeoutSeconds = 60;
    if (!rulesConfig.halfTimeMinutes) rulesConfig.halfTimeMinutes = 5;
  }
  const clocks = loadClockMap(rulesConfig);
  return buildBundle(clocks, Date.now(), clientNowMs, rulesConfig.clockMeta);
}

export async function applyClockAction(
  matchId: string,
  actor: { userId: string; role: string },
  input: {
    action: ClockActionType;
    targetClock?: ClockKey;
    newRemainingSeconds?: number;
    newElapsedSeconds?: number;
    durationSeconds?: number;
    stoppageMinutes?: number;
    periodStartMinute?: number;
    regulationEndMinute?: number;
    breakType?: 'DRINKS' | 'COOLING';
    reason?: string;
    clientNowMs?: number;
  }
): Promise<ServerClockBundle> {
  const match = await prisma.scoringMatch.findUnique({ where: { id: matchId } });
  if (!match) throw Object.assign(new Error('Match not found'), { statusCode: 404 });

  const isAdmin = ['SUPER_ADMIN', 'SPORTS_ADMIN'].includes(actor.role);
  const isCreator = match.createdByUserId === actor.userId;
  const isScorer = match.scorerUserId === actor.userId;
  if (!isAdmin && !isCreator && !isScorer) {
    throw Object.assign(new Error('Only the active scorer, creator, or admin can control match clocks.'), {
      statusCode: 403,
      code: 'CLOCK_FORBIDDEN',
    });
  }

  let rulesConfig: Record<string, any> = {};
  try { rulesConfig = JSON.parse(match.rulesConfigJson || '{}'); } catch { rulesConfig = {}; }
  if (match.sport.toLowerCase() === 'football') {
    if (!rulesConfig.clockMode) rulesConfig.clockMode = 'COUNTUP';
    if (!rulesConfig.halfMinutes) rulesConfig.halfMinutes = 45;
    if (!rulesConfig.halfTimeMinutes) rulesConfig.halfTimeMinutes = 15;
  } else if (match.sport.toLowerCase() === 'basketball') {
    const is3x3 = String(rulesConfig.presetKey || '').includes('3X3') || Boolean(rulesConfig.is3x3);
    if (!rulesConfig.halfMinutes) rulesConfig.halfMinutes = Number(rulesConfig.periodMinutes ?? 10);
    if (!rulesConfig.raidSeconds) rulesConfig.raidSeconds = Number(rulesConfig.shotClockSeconds ?? (is3x3 ? 12 : 24));
    if (!rulesConfig.timeoutSeconds) rulesConfig.timeoutSeconds = is3x3 ? 30 : 60;
    if (!rulesConfig.halfTimeMinutes) rulesConfig.halfTimeMinutes = is3x3 ? 1 : 15;
  } else if (match.sport.toLowerCase() === 'badminton') {
    if (!rulesConfig.clockMode) rulesConfig.clockMode = 'COUNTUP';
    if (!rulesConfig.halfMinutes) rulesConfig.halfMinutes = 60;
    if (!rulesConfig.timeoutSeconds) rulesConfig.timeoutSeconds = 120;
    if (!rulesConfig.halfTimeMinutes) rulesConfig.halfTimeMinutes = 2;
  } else if (match.sport.toLowerCase() === 'tennis') {
    if (!rulesConfig.clockMode) rulesConfig.clockMode = 'COUNTUP';
    if (!rulesConfig.halfMinutes) rulesConfig.halfMinutes = 120;
    if (!rulesConfig.raidSeconds) rulesConfig.raidSeconds = 25;
    if (!rulesConfig.timeoutSeconds) rulesConfig.timeoutSeconds = 120;
    if (!rulesConfig.halfTimeMinutes) rulesConfig.halfTimeMinutes = 2;
  } else if (match.sport.toLowerCase() === 'table tennis') {
    if (!rulesConfig.clockMode) rulesConfig.clockMode = 'COUNTUP';
    if (!rulesConfig.halfMinutes) rulesConfig.halfMinutes = 10;
    if (!rulesConfig.timeoutSeconds) rulesConfig.timeoutSeconds = 60;
    if (!rulesConfig.halfTimeMinutes) rulesConfig.halfTimeMinutes = 1;
  } else if (match.sport.toLowerCase() === 'hockey') {
    if (!rulesConfig.halfMinutes) rulesConfig.halfMinutes = Number(rulesConfig.periodMinutes ?? 15);
    if (!rulesConfig.raidSeconds) rulesConfig.raidSeconds = Number(rulesConfig.shootoutSeconds ?? 8);
    if (!rulesConfig.timeoutSeconds) rulesConfig.timeoutSeconds = 120;
    if (!rulesConfig.halfTimeMinutes) rulesConfig.halfTimeMinutes = Number(rulesConfig.halfTimeMinutes ?? 10);
  } else if (match.sport.toLowerCase() === 'athletics') {
    if (!rulesConfig.clockMode) rulesConfig.clockMode = 'COUNTUP';
    if (!rulesConfig.halfMinutes) rulesConfig.halfMinutes = 60;
    if (!rulesConfig.raidSeconds) rulesConfig.raidSeconds = Number(rulesConfig.attemptClockSeconds ?? 60);
    if (!rulesConfig.timeoutSeconds) rulesConfig.timeoutSeconds = 60;
    if (!rulesConfig.halfTimeMinutes) rulesConfig.halfTimeMinutes = 5;
  } else if (match.sport.toLowerCase() === 'swimming') {
    if (!rulesConfig.clockMode) rulesConfig.clockMode = 'COUNTUP';
    if (!rulesConfig.halfMinutes) rulesConfig.halfMinutes = 60;
    if (!rulesConfig.timeoutSeconds) rulesConfig.timeoutSeconds = 60;
    if (!rulesConfig.halfTimeMinutes) rulesConfig.halfTimeMinutes = 5;
  }

  const nowMs = Date.now();
  const clocks = loadClockMap(rulesConfig);
  const pauseEntry = (c: ClockEntry) => {
    const h = hydrateClock(c, nowMs);
    c.running = false;
    c.startedAtMs = null;
    c.endsAtMs = null;
    c.remainingMsAtPause = h.currentRemainingMs;
    c.elapsedMsAtPause = h.currentElapsedMs;
    c.lastUpdatedBy = actor.userId;
  };
  const startEntry = (c: ClockEntry, durationOverrideMs?: number) => {
    const dur = durationOverrideMs ?? c.remainingMsAtPause;
    c.running = true;
    c.startedAtMs = nowMs;
    c.endsAtMs = c.mode === 'COUNTDOWN' ? nowMs + Math.max(0, dur) : null;
    c.lastUpdatedBy = actor.userId;
  };

  switch (input.action) {
    case 'START_MATCH_CLOCK':
    case 'RESUME_MATCH_CLOCK': {
      if (clocks.timeout.running) {
        throw Object.assign(new Error('Cannot resume match clock while a time-out is active.'), { statusCode: 400, code: 'TIMEOUT_ACTIVE' });
      }
      if (clocks.halftime.running) {
        throw Object.assign(new Error('Cannot resume match clock during half-time break.'), { statusCode: 400, code: 'HALFTIME_ACTIVE' });
      }
      startEntry(clocks.match);
      break;
    }
    case 'PAUSE_MATCH_CLOCK': {
      pauseEntry(clocks.match);
      break;
    }
    case 'RESET_MATCH_CLOCK': {
      const halfMs = Math.max(1, Number(rulesConfig.halfMinutes ?? 20)) * 60_000;
      clocks.match.running = false;
      clocks.match.startedAtMs = null;
      clocks.match.endsAtMs = null;
      clocks.match.durationMs = halfMs;
      clocks.match.remainingMsAtPause = halfMs;
      clocks.match.elapsedMsAtPause = 0;
      clocks.match.lastUpdatedBy = actor.userId;
      break;
    }
    case 'START_RAID_CLOCK': {
      if (clocks.timeout.running || clocks.halftime.running || clocks.subWindow.running) {
        throw Object.assign(new Error('Raid clock cannot run during time-out, half-time, or substitution window.'), {
          statusCode: 400,
          code: 'RAID_BLOCKED_DURING_STOPPAGE',
        });
      }
      if (clocks.raid.running) {
        throw Object.assign(new Error('Raid clock is already running (double-tap ignored).'), {
          statusCode: 409,
          code: 'RAID_ALREADY_RUNNING',
        });
      }
      const maxRaidSec = Math.max(5, Number(rulesConfig.raidSeconds ?? 30));
      const reqSec = input.durationSeconds ? Math.min(maxRaidSec, Math.max(5, Number(input.durationSeconds))) : maxRaidSec;
      clocks.raid.durationMs = reqSec * 1_000;
      clocks.raid.remainingMsAtPause = reqSec * 1_000;
      clocks.raid.elapsedMsAtPause = 0;
      startEntry(clocks.raid, reqSec * 1_000);
      break;
    }
    case 'STOP_RAID_CLOCK': {
      pauseEntry(clocks.raid);
      break;
    }
    case 'EXPIRE_RAID_CLOCK': {
      clocks.raid.running = false;
      clocks.raid.startedAtMs = null;
      clocks.raid.endsAtMs = null;
      clocks.raid.remainingMsAtPause = 0;
      clocks.raid.elapsedMsAtPause = clocks.raid.durationMs;
      clocks.raid.lastUpdatedBy = actor.userId;
      clocks.raid.lastReason = 'Raid clock expired at 0.0s';
      break;
    }
    case 'START_TIMEOUT_CLOCK': {
      if (clocks.raid.running) {
        throw Object.assign(new Error('Cannot call a time-out while a live raid is in progress.'), {
          statusCode: 400,
          code: 'TIMEOUT_BLOCKED_DURING_RAID',
        });
      }
      const maxToSec = Math.max(10, Number(rulesConfig.timeoutSeconds ?? 90));
      const reqSec = input.durationSeconds ? Number(input.durationSeconds) : maxToSec;
      if (reqSec > maxToSec) {
        throw Object.assign(new Error(`Time-out cannot exceed ${maxToSec}s for this preset.`), {
          statusCode: 400,
          code: 'DURATION_EXCEEDS_MAX',
        });
      }
      pauseEntry(clocks.match);
      clocks.timeout.durationMs = reqSec * 1_000;
      clocks.timeout.remainingMsAtPause = reqSec * 1_000;
      clocks.timeout.elapsedMsAtPause = 0;
      startEntry(clocks.timeout, reqSec * 1_000);
      break;
    }
    case 'STOP_TIMEOUT_CLOCK': {
      pauseEntry(clocks.timeout);
      break;
    }
    case 'START_HALFTIME_CLOCK': {
      if (clocks.raid.running) {
        throw Object.assign(new Error('Half cannot end mid-raid — complete the active last raid first.'), {
          statusCode: 400,
          code: 'HALF_BLOCKED_MID_RAID',
        });
      }
      pauseEntry(clocks.match);
      const htMs = Math.max(1, Number(rulesConfig.halfTimeMinutes ?? 5)) * 60_000;
      clocks.halftime.durationMs = htMs;
      clocks.halftime.remainingMsAtPause = htMs;
      clocks.halftime.elapsedMsAtPause = 0;
      startEntry(clocks.halftime, htMs);
      break;
    }
    case 'STOP_HALFTIME_CLOCK': {
      pauseEntry(clocks.halftime);
      break;
    }
    case 'START_SUB_WINDOW': {
      if (clocks.raid.running) {
        throw Object.assign(new Error('Cannot open substitution window during an active raid.'), {
          statusCode: 400,
          code: 'SUB_WINDOW_BLOCKED_DURING_RAID',
        });
      }
      pauseEntry(clocks.match);
      const subMs = Math.max(3, Number(rulesConfig.subWindowSeconds ?? 10)) * 1_000;
      clocks.subWindow.durationMs = subMs;
      clocks.subWindow.remainingMsAtPause = subMs;
      clocks.subWindow.elapsedMsAtPause = 0;
      startEntry(clocks.subWindow, subMs);
      break;
    }
    case 'STOP_SUB_WINDOW': {
      pauseEntry(clocks.subWindow);
      break;
    }
    case 'SET_STOPPAGE_TIME': {
      const mins = Math.max(0, Math.min(30, Math.floor(Number(input.stoppageMinutes ?? 0))));
      rulesConfig.clockMeta = { ...(rulesConfig.clockMeta || {}), stoppageMinutes: mins };
      break;
    }
    case 'SET_FOOTBALL_PERIOD': {
      const halfMin = Math.max(1, Number(rulesConfig.halfMinutes ?? 45));
      const pStart = Math.max(0, Math.floor(Number(input.periodStartMinute ?? 0)));
      const regEnd = Math.max(pStart + 1, Math.floor(Number(input.regulationEndMinute ?? pStart + halfMin)));
      clocks.match.running = false;
      clocks.match.startedAtMs = null;
      clocks.match.endsAtMs = null;
      clocks.match.elapsedMsAtPause = 0;
      clocks.match.durationMs = (regEnd - pStart) * 60_000;
      clocks.match.remainingMsAtPause = clocks.match.durationMs;
      rulesConfig.clockMeta = {
        ...(rulesConfig.clockMeta || {}),
        periodStartMinute: pStart,
        regulationEndMinute: regEnd,
        stoppageMinutes: 0,
      };
      break;
    }
    case 'START_BREAK_CLOCK': {
      const isCooling = String(input.breakType || 'DRINKS').toUpperCase() === 'COOLING';
      const durSec = input.durationSeconds ? Math.max(15, Number(input.durationSeconds)) : isCooling ? 180 : 60;
      clocks.timeout.durationMs = durSec * 1_000;
      clocks.timeout.remainingMsAtPause = durSec * 1_000;
      clocks.timeout.elapsedMsAtPause = 0;
      startEntry(clocks.timeout, durSec * 1_000);
      rulesConfig.clockMeta = {
        ...(rulesConfig.clockMeta || {}),
        breakLabel: isCooling ? 'Cooling Break (3m)' : 'Drinks Break (1m)',
      };
      break;
    }
    case 'STOP_BREAK_CLOCK': {
      pauseEntry(clocks.timeout);
      rulesConfig.clockMeta = { ...(rulesConfig.clockMeta || {}), breakLabel: null };
      break;
    }
    case 'RESET_SHOT_CLOCK': {
      const maxShotSec = Math.max(5, Number(rulesConfig.shotClockSeconds ?? rulesConfig.raidSeconds ?? 24));
      const reqSec = input.durationSeconds ? Math.min(maxShotSec, Math.max(1, Number(input.durationSeconds))) : maxShotSec;
      const gameRemSec = Math.ceil(hydrateClock(clocks.match, nowMs).currentRemainingMs / 1000);
      const effectiveSec = gameRemSec > 0 ? Math.min(reqSec, gameRemSec) : reqSec;
      clocks.raid.durationMs = effectiveSec * 1_000;
      clocks.raid.remainingMsAtPause = effectiveSec * 1_000;
      clocks.raid.elapsedMsAtPause = 0;
      clocks.raid.running = clocks.match.running;
      clocks.raid.startedAtMs = clocks.match.running ? nowMs : null;
      clocks.raid.endsAtMs = clocks.match.running ? nowMs + effectiveSec * 1_000 : null;
      clocks.raid.lastUpdatedBy = actor.userId;
      break;
    }
    case 'START_SHOT_CLOCK': {
      startEntry(clocks.raid);
      break;
    }
    case 'STOP_SHOT_CLOCK': {
      pauseEntry(clocks.raid);
      break;
    }
    case 'OFFICIAL_CORRECTION': {
      const reason = String(input.reason || '').trim();
      if (!reason) {
        throw Object.assign(new Error('Official clock correction requires a written reason.'), {
          statusCode: 400,
          code: 'REASON_REQUIRED',
        });
      }
      const targetKey = input.targetClock || 'match';
      const c = clocks[targetKey];
      c.running = false;
      c.startedAtMs = null;
      c.endsAtMs = null;
      if (c.mode === 'COUNTUP' && typeof input.newElapsedSeconds === 'number') {
        const elMs = Math.max(0, input.newElapsedSeconds * 1_000);
        c.elapsedMsAtPause = elMs;
        c.remainingMsAtPause = Math.max(0, c.durationMs - elMs);
      } else {
        const sec = Math.max(0, Number(input.newRemainingSeconds ?? 0));
        c.remainingMsAtPause = sec * 1_000;
        c.elapsedMsAtPause = Math.max(0, c.durationMs - sec * 1_000);
      }
      c.lastUpdatedBy = actor.userId;
      c.lastReason = reason;
      break;
    }
    default:
      throw Object.assign(new Error(`Unsupported clock action: ${String(input.action)}`), { statusCode: 400 });
  }

  rulesConfig.serverClocks = clocks;
  await prisma.scoringMatch.update({
    where: { id: matchId },
    data: { rulesConfigJson: JSON.stringify(rulesConfig) },
  });

  await recordAuditLog({
    userId: actor.userId,
    action: 'MATCH_CLOCK_EVENT',
    resourceType: 'ScoringMatch',
    resourceId: matchId,
    details: {
      clockAction: input.action,
      targetClock: input.targetClock || null,
      stoppageMinutes: input.stoppageMinutes ?? null,
      reason: input.reason || null,
      serverNowMs: nowMs,
    },
  }).catch(() => undefined);

  return buildBundle(clocks, nowMs, input.clientNowMs, rulesConfig.clockMeta);
}
