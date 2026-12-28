import {
  CELEBRATION_EVENT_PRIORITY,
  type CelebrationIntensity,
  type CelebrationVariant,
  type DeviceMotionTier,
} from '../lib/motionTokens.js';

export type CelebrationEventType =
  | 'FOUR'
  | 'SIX'
  | 'WICKET'
  | 'FIFTY'
  | 'HUNDRED'
  | 'FIVE_WICKET'
  | 'HAT_TRICK'
  | 'MAIDEN'
  | 'MATCH_WIN'
  | 'SERIES_WIN'
  | 'MVP_ANNOUNCED'
  // Kabaddi
  | 'SUPER_RAID'
  | 'SUPER_TACKLE'
  | 'ALL_OUT'
  // Football / Hockey
  | 'GOAL'
  | 'SAVED'
  | 'HOCKEY_GOAL'
  | 'HOCKEY_HAT_TRICK'
  | 'HOCKEY_SAVED'
  // Badminton / Volleyball / Tennis / Table Tennis
  | 'SMASH'
  | 'MATCH_POINT'
  | 'COMEBACK'
  | 'SUPER_SPIKE'
  | 'ACE'
  | 'BLOCK'
  | 'TENNIS_ACE'
  | 'BREAK_POINT'
  | 'TENNIS_MATCH_POINT'
  | 'TT_SMASH'
  | 'DEUCE'
  | 'TT_MATCH_POINT'
  // Basketball
  | 'SLAM_DUNK'
  | 'THREE_POINTER'
  | 'BUZZER_BEATER'
  // Athletics / Swimming
  | 'GOLD'
  | 'NEW_RECORD'
  | 'PHOTO_FINISH'
  | 'SWIM_GOLD'
  | 'SWIM_RECORD'
  | 'FINAL_TOUCH'
  // Chess
  | 'CHECKMATE'
  | 'CHECK'
  | 'BRILLIANT_MOVE';

export interface CelebrationEventPayload {
  eventId: string;
  matchId: string;
  sport?: string;
  ballRef?: string;
  eventType: CelebrationEventType;
  playerName: string;
  teamName: string;
  teamShort?: string;
  teamColor?: string;
  photoUrl?: string | null;
  playerScore?: string;
  dismissalText?: string;
  dismissalTextTa?: string;
  bowlerName?: string;
  bowlerFigures?: string;
  teamScoreBefore?: number;
  teamScoreAfter?: number;
  wicketsAfter?: number;
  oversDisplay?: string;
  runRateAfter?: string;
  // Phase 3 Milestone / Win / MVP fields
  secondaryNote?: string;
  milestoneCountTarget?: number; // e.g., 50 or 100
  foursCount?: number;
  sixesCount?: number;
  ballsFaced?: number;
  hatTrickVictims?: string[];
  mvpPointsDelta?: number;
  mvpTotalPoints?: number;
  mvpTopLines?: Array<{ label: string; points: number }>;
  resultSummary?: string;
  loserTeamName?: string;
  seriesScoreDisplay?: string;
  isWhitewash?: boolean;
  timestamp: string;
  variant?: CelebrationVariant;
  language?: 'en' | 'ta';
}

export interface CelebrationMomentRecord extends CelebrationEventPayload {
  recordedAt: string;
}

export interface CelebrationSettings {
  intensity: CelebrationIntensity;
  soundEnabled: boolean; // default OFF
  hapticsEnabled: boolean; // default ON (mobile only)
  reducedMotionMode: 'follow-system' | 'always' | 'never';
  tierOverride: DeviceMotionTier | 'auto';
}

export const DEFAULT_CELEBRATION_SETTINGS: CelebrationSettings = {
  intensity: 'Full',
  soundEnabled: false,
  hapticsEnabled: true,
  reducedMotionMode: 'follow-system',
  tierOverride: 'auto',
};

const SETTINGS_KEY = 'sg_celebration_settings_v2';
const MOMENTS_KEY_PREFIX = 'sg_celebration_moments_v2_';

export function loadCelebrationSettings(): CelebrationSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_CELEBRATION_SETTINGS;
    const p = JSON.parse(raw);
    return {
      intensity: p.intensity === 'Subtle' || p.intensity === 'Off' ? p.intensity : 'Full',
      soundEnabled: Boolean(p.soundEnabled),
      hapticsEnabled: p.hapticsEnabled !== false,
      reducedMotionMode:
        p.reducedMotionMode === 'always' || p.reducedMotionMode === 'never'
          ? p.reducedMotionMode
          : 'follow-system',
      tierOverride:
        p.tierOverride === 'high' || p.tierOverride === 'mid' || p.tierOverride === 'low'
          ? p.tierOverride
          : 'auto',
    };
  } catch {
    return DEFAULT_CELEBRATION_SETTINGS;
  }
}

export function saveCelebrationSettings(next: CelebrationSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {}
}

export function getCelebrationPriority(eventType: string): number {
  return (
    CELEBRATION_EVENT_PRIORITY[eventType as keyof typeof CELEBRATION_EVENT_PRIORITY] ?? 0
  );
}

/**
 * Pure queue controller (max 2 queued items, deduplicated by eventId,
 * priority-ordered; drops lowest priority if full). Never writes score data.
 */
export class CelebrationQueue {
  private seenIds = new Set<string>();
  private queue: CelebrationEventPayload[] = [];
  private active: CelebrationEventPayload | null = null;
  private maxQueue: number;

  constructor(maxQueue = 2) {
    this.maxQueue = maxQueue;
  }

  enqueue(raw: CelebrationEventPayload): {
    accepted: boolean;
    reason?: 'UNKNOWN_EVENT' | 'DUPLICATE' | 'DROPPED_LOW_PRIORITY';
    startNow: CelebrationEventPayload | null;
  } {
    const prio = getCelebrationPriority(raw?.eventType);
    if (!raw?.eventId || prio <= 0) {
      return { accepted: false, reason: 'UNKNOWN_EVENT', startNow: null };
    }
    if (this.seenIds.has(raw.eventId)) {
      return { accepted: false, reason: 'DUPLICATE', startNow: null };
    }
    this.seenIds.add(raw.eventId);

    if (!this.active) {
      this.active = raw;
      return { accepted: true, startNow: raw };
    }

    this.queue.push(raw);
    this.queue.sort((a, b) => getCelebrationPriority(b.eventType) - getCelebrationPriority(a.eventType));

    if (this.queue.length > this.maxQueue) {
      const dropped = this.queue.pop();
      if (dropped?.eventId === raw.eventId) {
        return { accepted: false, reason: 'DROPPED_LOW_PRIORITY', startNow: null };
      }
    }
    return { accepted: true, startNow: null };
  }

  /** Advance after current finishes or is skipped. */
  next(): CelebrationEventPayload | null {
    this.active = this.queue.shift() || null;
    return this.active;
  }

  removeByEventId(eventId: string) {
    this.queue = this.queue.filter((e) => e.eventId !== eventId);
    if (this.active?.eventId === eventId) {
      this.active = null;
    }
  }

  /** Mark an eventId as already seen without playing (used on SSE reconnect). */
  markSeen(eventId: string) {
    if (eventId) this.seenIds.add(eventId);
  }

  getActive(): CelebrationEventPayload | null {
    return this.active;
  }

  getPendingCount(): number {
    return this.queue.length;
  }

  clear() {
    this.queue = [];
    this.active = null;
  }
}

export function formatWicketDismissalPlain(params: {
  wicketType?: string | null;
  fielder?: string | null;
  bowler?: string | null;
}): { en: string; ta: string } {
  const wt = String(params.wicketType || 'Bowled').trim().toLowerCase();
  const f = String(params.fielder || '').trim();
  const b = String(params.bowler || 'Bowler').trim();

  if (wt.includes('caught') && wt.includes('bowled')) {
    return { en: `c & b ${b}`, ta: `c & b ${b}` };
  }
  if (wt.includes('caught')) {
    return f
      ? { en: `c ${f} b ${b}`, ta: `Caught ${f} · b ${b}` }
      : { en: `c & b ${b}`, ta: `c & b ${b}` };
  }
  if (wt.includes('lbw')) {
    return { en: `lbw b ${b}`, ta: `LBW · b ${b}` };
  }
  if (wt.includes('run out')) {
    return f
      ? { en: `run out (${f})`, ta: `Run out (${f})` }
      : { en: 'run out', ta: 'Run out' };
  }
  if (wt.includes('stump')) {
    return f
      ? { en: `st ${f} b ${b}`, ta: `Stumped ${f} · b ${b}` }
      : { en: `st b ${b}`, ta: `Stumped · b ${b}` };
  }
  if (wt.includes('hit wicket')) {
    return { en: `hit wicket b ${b}`, ta: `Hit wicket · b ${b}` };
  }
  return { en: `b ${b}`, ta: `Bowled by ${b}` };
}

export function saveMomentRecord(matchId: string, event: CelebrationEventPayload) {
  try {
    const key = `${MOMENTS_KEY_PREFIX}${matchId}`;
    const existing: CelebrationMomentRecord[] = JSON.parse(localStorage.getItem(key) || '[]');
    const filtered = existing.filter((m) => m.eventId !== event.eventId);
    const next = [{ ...event, recordedAt: new Date().toISOString() }, ...filtered].slice(0, 20);
    localStorage.setItem(key, JSON.stringify(next));
  } catch {}
}

export function removeMomentRecord(matchId: string, eventId: string) {
  try {
    const key = `${MOMENTS_KEY_PREFIX}${matchId}`;
    const existing: CelebrationMomentRecord[] = JSON.parse(localStorage.getItem(key) || '[]');
    localStorage.setItem(key, JSON.stringify(existing.filter((m) => m.eventId !== eventId)));
  } catch {}
}

export function getMomentRecords(matchId: string): CelebrationMomentRecord[] {
  try {
    return JSON.parse(localStorage.getItem(`${MOMENTS_KEY_PREFIX}${matchId}`) || '[]');
  } catch {
    return [];
  }
}

/** Converts a live Cricket scoring event into a typed CelebrationEventPayload (Phase 2 + Phase 3 Milestones/Win). */
export function buildCelebrationPayloadFromMatchEvent(
  match: any,
  latest: any,
  activeEvents: any[] = []
): CelebrationEventPayload | null {
  if (!match || !latest) return null;

  // Match win celebration strictly waits for COMPLETED / VERIFIED (never RESULT_PENDING_APPROVAL!).
  const statusUpper = String(match.status || '').toUpperCase();
  if (
    latest.eventType === 'MATCH_WIN' ||
    ((statusUpper === 'COMPLETED' || statusUpper === 'VERIFIED') && match.winnerName && latest.eventType === 'STATUS_CHANGE')
  ) {
    if (statusUpper !== 'COMPLETED' && statusUpper !== 'VERIFIED') return null;
    const loser = match.winnerName === match.team1Name ? match.team2Name : match.team1Name;
    return {
      eventId: String(latest.id || `win-${match.id}`),
      matchId: match.id,
      eventType: 'MATCH_WIN',
      playerName: match.winnerName || match.team1Name,
      teamName: match.winnerName || match.team1Name,
      teamShort: (match.winnerName || match.team1Name).slice(0, 3).toUpperCase(),
      teamColor: match.winnerName === match.team1Name ? match.team1Color : match.team2Color,
      loserTeamName: loser,
      resultSummary: match.resultSummary || `${match.winnerName} won`,
      timestamp: new Date().toISOString(),
    };
  }

  // All non-cricket sports (11 sports wired directly to real engine events!)
  if (match.sport !== 'Cricket') {
    const evType = String(latest.eventType || '').toUpperCase();
    const sportName = String(match.sport || '');
    const sp = sportName.toLowerCase();
    const actor = String(latest.actorName || latest.teamName || match.team1Name || 'Player');
    const team = String(latest.teamName || match.team1Name || 'Team');
    const short = team === match.team1Name ? match.team1Short || team.slice(0, 3).toUpperCase() : match.team2Short || team.slice(0, 3).toUpperCase();
    const teamColor = team === match.team1Name ? match.team1Color : match.team2Color;
    const pl =
      latest.payload && typeof latest.payload === 'object'
        ? latest.payload
        : typeof latest.payloadJson === 'string'
          ? (() => { try { return JSON.parse(latest.payloadJson); } catch { return {}; } })()
          : {};
    const t1Pts = Number(match.state?.team1Score ?? match.state?.team1Total ?? match.state?.score?.team1 ?? 0);
    const t2Pts = Number(match.state?.team2Score ?? match.state?.team2Total ?? match.state?.score?.team2 ?? 0);
    const isT1 = team === match.team1Name;
    const scoreAfter = isT1 ? t1Pts : t2Pts;
    const scoreBefore = Math.max(0, scoreAfter - Math.max(0, Number(latest.value || 1)));

    let mapped: CelebrationEventType | null = null;
    if (sp.includes('kabaddi')) {
      if (evType === 'ALL_OUT') mapped = 'ALL_OUT';
      else if (evType === 'SUPER_TACKLE') mapped = 'SUPER_TACKLE';
      else if (evType === 'SUPER_RAID' || (evType === 'RAID_RESULT' && Number(latest.value || pl.points || 0) >= 3)) mapped = 'SUPER_RAID';
    } else if (sp.includes('football') || sp.includes('soccer')) {
      if (evType === 'GOAL' || evType === 'PENALTY_GOAL') mapped = 'GOAL';
      else if (evType === 'PENALTY_SAVED' || evType === 'SAVE') mapped = 'SAVED';
    } else if (sp.includes('hockey')) {
      if (evType === 'GOAL' || evType === 'PC_GOAL' || evType === 'PENALTY_STROKE_GOAL' || evType === 'SHOOTOUT_GOAL') mapped = 'HOCKEY_GOAL';
      else if (evType === 'PC_SAVED' || evType === 'PS_SAVED') mapped = 'HOCKEY_SAVED';
    } else if (sp.includes('basketball')) {
      if (evType === 'BUZZER_BEATER') mapped = 'BUZZER_BEATER';
      else if (evType === 'THREE_POINTER') mapped = 'THREE_POINTER';
      else if (evType === 'SLAM_DUNK' || evType === 'DUNK' || pl.isDunk) mapped = 'SLAM_DUNK';
    } else if (sp.includes('badminton')) {
      if (evType === 'SMASH_WINNER' || evType === 'SMASH') mapped = 'SMASH';
      else if (evType === 'MATCH_POINT') mapped = 'MATCH_POINT';
      else if (evType === 'COMEBACK') mapped = 'COMEBACK';
    } else if (sp.includes('volleyball')) {
      if (evType === 'SPIKE' || evType === 'SUPER_SPIKE' || pl.isSpike) mapped = 'SUPER_SPIKE';
      else if (evType === 'ACE') mapped = 'ACE';
      else if (evType === 'BLOCK') mapped = 'BLOCK';
    } else if (sp.includes('table')) {
      if (evType === 'SMASH' || evType === 'SMASH_WINNER') mapped = 'TT_SMASH';
      else if (evType === 'DEUCE') mapped = 'DEUCE';
      else if (evType === 'MATCH_POINT') mapped = 'TT_MATCH_POINT';
    } else if (sp.includes('tennis')) {
      if (evType === 'ACE') mapped = 'TENNIS_ACE';
      else if (evType === 'BREAK_POINT') mapped = 'BREAK_POINT';
      else if (evType === 'MATCH_POINT') mapped = 'TENNIS_MATCH_POINT';
    } else if (sp.includes('athletic')) {
      if (evType === 'CLAIM_RECORD' || pl.isRecord) mapped = 'NEW_RECORD';
      else if (evType === 'TRACK_RESULT' && Number(pl.position || pl.rank || 0) === 1) mapped = 'GOLD';
      else if (pl.isPhotoFinish) mapped = 'PHOTO_FINISH';
    } else if (sp.includes('swim')) {
      if (evType === 'CLAIM_RECORD' || pl.isRecord) mapped = 'SWIM_RECORD';
      else if (evType === 'SWIM_RESULT' && Number(pl.position || pl.rank || 0) === 1) mapped = 'SWIM_GOLD';
      else if (pl.isFinalTouch) mapped = 'FINAL_TOUCH';
    } else if (sp.includes('chess')) {
      if (evType === 'RESULT' && /mate/i.test(String(pl.reason || pl.result || ''))) mapped = 'CHECKMATE';
      else if (evType === 'FLAG_FALL') mapped = 'CHECK';
      else if (pl.isBrilliant) mapped = 'BRILLIANT_MOVE';
    }

    if (!mapped) return null;
    return {
      eventId: String(latest.id || `${mapped}-${Date.now()}`),
      matchId: match.id,
      sport: sportName,
      eventType: mapped,
      playerName: actor,
      teamName: team,
      teamShort: short,
      teamColor,
      playerScore: latest.commentary || pl.detail || undefined,
      teamScoreBefore: scoreBefore,
      teamScoreAfter: scoreAfter,
      wicketsAfter: 0,
      timestamp: new Date().toISOString(),
    };
  }

  if (latest.eventType !== 'BALL') return null;
  const p =
    latest.payload && typeof latest.payload === 'object'
      ? latest.payload
      : typeof latest.payloadJson === 'string'
        ? (() => { try { return JSON.parse(latest.payloadJson); } catch { return {}; } })()
        : {};

  const curInn = Array.isArray(match.state?.innings)
    ? match.state.innings[match.state.innings.length - 1]
    : null;
  const battingTeam = curInn?.battingTeam || match.team1Name || 'Team';
  const bowlingTeam = curInn?.bowlingTeam || match.team2Name || 'Team';
  const battingShort = battingTeam === match.team1Name ? match.team1Short || battingTeam.slice(0, 3).toUpperCase() : match.team2Short || battingTeam.slice(0, 3).toUpperCase();
  const bowlingShort = bowlingTeam === match.team1Name ? match.team1Short || bowlingTeam.slice(0, 3).toUpperCase() : match.team2Short || bowlingTeam.slice(0, 3).toUpperCase();
  const teamRuns = Number(curInn?.runs || 0);
  const wickets = Number(curInn?.wickets || 0);
  const oversDisplay = curInn?.oversDisplay || '0.0';
  const legalBalls = Number(curInn?.legalBalls || 0);
  const runRateAfter = legalBalls > 0 ? ((teamRuns / legalBalls) * 6).toFixed(1) : '0.0';
  const runsOffBat = Number(p.runsOffBat ?? latest.value ?? 0);
  const isCleanBoundary = !p.isWide && !p.isNoBall && !p.isBye && !p.isLegBye;

  // Phase 3 same-ball priority: HAT_TRICK > HUNDRED > FIVE_WICKET > FIFTY > WICKET/SIX > FOUR > MAIDEN
  if (p.isWicket) {
    const outBatter = p.dismissedBatter || latest.actorName || 'Batter';
    const bowlerName = latest.secondaryActorName || p.bowler || curInn?.currentBowler || 'Bowler';
    const bwCard = curInn?.bowlingCard?.find((bw: any) => bw.playerName === bowlerName);
    const dText = formatWicketDismissalPlain({
      wicketType: p.wicketType,
      fielder: p.fielder || p.fielderName,
      bowler: bowlerName,
    });
    const bowlBalls = activeEvents.filter((e: any) => {
      const ep = e.payload || {};
      return e.eventType === 'BALL' && (e.secondaryActorName || ep.bowler) === bowlerName;
    });
    const last3 = bowlBalls.slice(0, 3);
    const isHatTrick =
      last3.length === 3 &&
      last3.every((b: any) => Boolean((b.payload || (typeof b.payloadJson === 'string' ? (() => { try { return JSON.parse(b.payloadJson); } catch { return {}; } })() : {})).isWicket));

    if (isHatTrick) {
      const victims = last3.map((b: any) => {
        const bp = b.payload || {};
        return String(bp.dismissedBatter || b.actorName || 'Batter');
      });
      return {
        eventId: `ht-${latest.id || bowlerName}`,
        matchId: match.id,
        ballRef: oversDisplay,
        eventType: 'HAT_TRICK',
        playerName: bowlerName,
        teamName: bowlingTeam,
        teamShort: bowlingShort,
        teamColor: bowlingTeam === match.team1Name ? match.team1Color : match.team2Color,
        bowlerFigures: bwCard ? `${bwCard.wickets}/${bwCard.runsConceded}` : undefined,
        hatTrickVictims: victims,
        secondaryNote: Number(bwCard?.wickets || 0) === 5 ? 'Also completes 5-wicket haul!' : undefined,
        teamScoreAfter: teamRuns,
        wicketsAfter: wickets,
        oversDisplay,
        runRateAfter,
        mvpPointsDelta: 30,
        timestamp: new Date().toISOString(),
      };
    }

    if (Number(bwCard?.wickets || 0) === 5) {
      return {
        eventId: `5w-${match.id}-${bowlerName}`,
        matchId: match.id,
        ballRef: oversDisplay,
        eventType: 'FIVE_WICKET',
        playerName: bowlerName,
        teamName: bowlingTeam,
        teamShort: bowlingShort,
        teamColor: bowlingTeam === match.team1Name ? match.team1Color : match.team2Color,
        bowlerFigures: `${bwCard.overs} ov · ${bwCard.runsConceded} r · ${bwCard.wickets} w · Ec ${bwCard.economy}`,
        teamScoreAfter: teamRuns,
        wicketsAfter: wickets,
        oversDisplay,
        runRateAfter,
        mvpPointsDelta: 35,
        timestamp: new Date().toISOString(),
      };
    }

    return {
      eventId: String(latest.id || `w-${Date.now()}`),
      matchId: match.id,
      ballRef: oversDisplay,
      eventType: 'WICKET',
      playerName: outBatter,
      teamName: bowlingTeam,
      teamShort: bowlingShort,
      teamColor: bowlingTeam === match.team1Name ? match.team1Color : match.team2Color,
      dismissalText: dText.en,
      dismissalTextTa: dText.ta,
      bowlerName,
      bowlerFigures: bwCard ? `${bwCard.wickets}/${bwCard.runsConceded}` : undefined,
      teamScoreBefore: teamRuns,
      teamScoreAfter: teamRuns,
      wicketsAfter: wickets,
      oversDisplay,
      runRateAfter,
      timestamp: new Date().toISOString(),
    };
  }

  // Batting milestone checks: fire ONCE per player per match (hundred overrides fifty/boundary)
  if (runsOffBat > 0 && isCleanBoundary) {
    const batName = latest.actorName || curInn?.striker || 'Batter';
    const batCard = curInn?.battingCard?.find((b: any) => b.playerName === batName);
    if (batCard) {
      const curRuns = Number(batCard.runs || 0);
      const prevRuns = curRuns - runsOffBat;
      const boundarySub = runsOffBat === 6 ? 'Reached with a SIX! +6' : runsOffBat === 4 ? 'Reached with a FOUR! +4' : undefined;
      if (prevRuns < 100 && curRuns >= 100) {
        return {
          eventId: `100-${match.id}-${batName}`,
          matchId: match.id,
          ballRef: oversDisplay,
          eventType: 'HUNDRED',
          playerName: batName,
          teamName: battingTeam,
          teamShort: battingShort,
          teamColor: battingTeam === match.team1Name ? match.team1Color : match.team2Color,
          milestoneCountTarget: 100,
          playerScore: `${curRuns}* (${batCard.balls})`,
          ballsFaced: Number(batCard.balls || 0),
          foursCount: Number(batCard.fours || 0),
          sixesCount: Number(batCard.sixes || 0),
          secondaryNote: boundarySub,
          teamScoreBefore: Math.max(0, teamRuns - runsOffBat),
          teamScoreAfter: teamRuns,
          wicketsAfter: wickets,
          oversDisplay,
          runRateAfter,
          mvpPointsDelta: 25 + runsOffBat + (runsOffBat === 6 ? 2 : runsOffBat === 4 ? 1 : 0),
          timestamp: new Date().toISOString(),
        };
      }
      if (prevRuns < 50 && curRuns >= 50) {
        return {
          eventId: `50-${match.id}-${batName}`,
          matchId: match.id,
          ballRef: oversDisplay,
          eventType: 'FIFTY',
          playerName: batName,
          teamName: battingTeam,
          teamShort: battingShort,
          teamColor: battingTeam === match.team1Name ? match.team1Color : match.team2Color,
          milestoneCountTarget: 50,
          playerScore: `${curRuns}* (${batCard.balls})`,
          ballsFaced: Number(batCard.balls || 0),
          foursCount: Number(batCard.fours || 0),
          sixesCount: Number(batCard.sixes || 0),
          secondaryNote: boundarySub,
          teamScoreBefore: Math.max(0, teamRuns - runsOffBat),
          teamScoreAfter: teamRuns,
          wicketsAfter: wickets,
          oversDisplay,
          runRateAfter,
          mvpPointsDelta: 10 + runsOffBat + (runsOffBat === 6 ? 2 : runsOffBat === 4 ? 1 : 0),
          timestamp: new Date().toISOString(),
        };
      }
    }
  }

  // Maiden over check (end of over, 0 runs conceded)
  if (curInn && legalBalls > 0 && legalBalls % Number(match.state?.ballsPerOver || 6) === 0) {
    const lastOv = Array.isArray(curInn.overSummaries) ? curInn.overSummaries[curInn.overSummaries.length - 1] : null;
    if (lastOv && Number(lastOv.runs) === 0 && lastOv.bowler) {
      return {
        eventId: `maiden-${match.id}-${curInn.inningsNumber}-${lastOv.overNumber}`,
        matchId: match.id,
        ballRef: oversDisplay,
        eventType: 'MAIDEN',
        playerName: lastOv.bowler,
        teamName: bowlingTeam,
        teamShort: bowlingShort,
        teamColor: bowlingTeam === match.team1Name ? match.team1Color : match.team2Color,
        oversDisplay,
        teamScoreAfter: teamRuns,
        wicketsAfter: wickets,
        timestamp: new Date().toISOString(),
      };
    }
  }

  if (runsOffBat === 6 && isCleanBoundary) {
    const batName = latest.actorName || curInn?.striker || 'Batter';
    const batCard = curInn?.battingCard?.find((b: any) => b.playerName === batName);
    return {
      eventId: String(latest.id || `6-${Date.now()}`),
      matchId: match.id,
      ballRef: oversDisplay,
      eventType: 'SIX',
      playerName: batName,
      teamName: battingTeam,
      teamShort: battingShort,
      teamColor: battingTeam === match.team1Name ? match.team1Color : match.team2Color,
      playerScore: batCard ? `${batCard.runs}* (${batCard.balls})` : undefined,
      teamScoreBefore: Math.max(0, teamRuns - 6),
      teamScoreAfter: teamRuns,
      wicketsAfter: wickets,
      oversDisplay,
      runRateAfter,
      timestamp: new Date().toISOString(),
    };
  }

  if (runsOffBat === 4 && isCleanBoundary) {
    const batName = latest.actorName || curInn?.striker || 'Batter';
    const batCard = curInn?.battingCard?.find((b: any) => b.playerName === batName);
    return {
      eventId: String(latest.id || `4-${Date.now()}`),
      matchId: match.id,
      ballRef: oversDisplay,
      eventType: 'FOUR',
      playerName: batName,
      teamName: battingTeam,
      teamShort: battingShort,
      teamColor: battingTeam === match.team1Name ? match.team1Color : match.team2Color,
      playerScore: batCard ? `${batCard.runs}* (${batCard.balls})` : undefined,
      teamScoreBefore: Math.max(0, teamRuns - 4),
      teamScoreAfter: teamRuns,
      wicketsAfter: wickets,
      oversDisplay,
      runRateAfter,
      timestamp: new Date().toISOString(),
    };
  }

  return null;
}
