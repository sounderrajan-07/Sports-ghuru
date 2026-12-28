import { CELEBRATION_EVENT_PRIORITY, } from '../lib/motionTokens.js';
export const DEFAULT_CELEBRATION_SETTINGS = {
    intensity: 'Full',
    soundEnabled: false,
    hapticsEnabled: true,
    reducedMotionMode: 'follow-system',
    tierOverride: 'auto',
};
const SETTINGS_KEY = 'sg_celebration_settings_v2';
const MOMENTS_KEY_PREFIX = 'sg_celebration_moments_v2_';
export function loadCelebrationSettings() {
    try {
        const raw = localStorage.getItem(SETTINGS_KEY);
        if (!raw)
            return DEFAULT_CELEBRATION_SETTINGS;
        const p = JSON.parse(raw);
        return {
            intensity: p.intensity === 'Subtle' || p.intensity === 'Off' ? p.intensity : 'Full',
            soundEnabled: Boolean(p.soundEnabled),
            hapticsEnabled: p.hapticsEnabled !== false,
            reducedMotionMode: p.reducedMotionMode === 'always' || p.reducedMotionMode === 'never'
                ? p.reducedMotionMode
                : 'follow-system',
            tierOverride: p.tierOverride === 'high' || p.tierOverride === 'mid' || p.tierOverride === 'low'
                ? p.tierOverride
                : 'auto',
        };
    }
    catch {
        return DEFAULT_CELEBRATION_SETTINGS;
    }
}
export function saveCelebrationSettings(next) {
    try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    }
    catch { }
}
export function getCelebrationPriority(eventType) {
    return (CELEBRATION_EVENT_PRIORITY[eventType] ?? 0);
}
/**
 * Pure queue controller (max 2 queued items, deduplicated by eventId,
 * priority-ordered; drops lowest priority if full). Never writes score data.
 */
export class CelebrationQueue {
    seenIds = new Set();
    queue = [];
    active = null;
    maxQueue;
    constructor(maxQueue = 2) {
        this.maxQueue = maxQueue;
    }
    enqueue(raw) {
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
    next() {
        this.active = this.queue.shift() || null;
        return this.active;
    }
    removeByEventId(eventId) {
        this.queue = this.queue.filter((e) => e.eventId !== eventId);
        if (this.active?.eventId === eventId) {
            this.active = null;
        }
    }
    /** Mark an eventId as already seen without playing (used on SSE reconnect). */
    markSeen(eventId) {
        if (eventId)
            this.seenIds.add(eventId);
    }
    getActive() {
        return this.active;
    }
    getPendingCount() {
        return this.queue.length;
    }
    clear() {
        this.queue = [];
        this.active = null;
    }
}
export function formatWicketDismissalPlain(params) {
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
export function saveMomentRecord(matchId, event) {
    try {
        const key = `${MOMENTS_KEY_PREFIX}${matchId}`;
        const existing = JSON.parse(localStorage.getItem(key) || '[]');
        const filtered = existing.filter((m) => m.eventId !== event.eventId);
        const next = [{ ...event, recordedAt: new Date().toISOString() }, ...filtered].slice(0, 20);
        localStorage.setItem(key, JSON.stringify(next));
    }
    catch { }
}
export function removeMomentRecord(matchId, eventId) {
    try {
        const key = `${MOMENTS_KEY_PREFIX}${matchId}`;
        const existing = JSON.parse(localStorage.getItem(key) || '[]');
        localStorage.setItem(key, JSON.stringify(existing.filter((m) => m.eventId !== eventId)));
    }
    catch { }
}
export function getMomentRecords(matchId) {
    try {
        return JSON.parse(localStorage.getItem(`${MOMENTS_KEY_PREFIX}${matchId}`) || '[]');
    }
    catch {
        return [];
    }
}
/** Converts a live Cricket scoring event into a typed CelebrationEventPayload (Phase 2 + Phase 3 Milestones/Win). */
export function buildCelebrationPayloadFromMatchEvent(match, latest, activeEvents = []) {
    if (!match || !latest)
        return null;
    // Match win celebration strictly waits for COMPLETED / VERIFIED (never RESULT_PENDING_APPROVAL!).
    const statusUpper = String(match.status || '').toUpperCase();
    if (latest.eventType === 'MATCH_WIN' ||
        ((statusUpper === 'COMPLETED' || statusUpper === 'VERIFIED') && match.winnerName && latest.eventType === 'STATUS_CHANGE')) {
        if (statusUpper !== 'COMPLETED' && statusUpper !== 'VERIFIED')
            return null;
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
    if (match.sport !== 'Cricket' || latest.eventType !== 'BALL')
        return null;
    const p = latest.payload && typeof latest.payload === 'object'
        ? latest.payload
        : typeof latest.payloadJson === 'string'
            ? (() => { try {
                return JSON.parse(latest.payloadJson);
            }
            catch {
                return {};
            } })()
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
        const bwCard = curInn?.bowlingCard?.find((bw) => bw.playerName === bowlerName);
        const dText = formatWicketDismissalPlain({
            wicketType: p.wicketType,
            fielder: p.fielder || p.fielderName,
            bowler: bowlerName,
        });
        const bowlBalls = activeEvents.filter((e) => {
            const ep = e.payload || {};
            return e.eventType === 'BALL' && (e.secondaryActorName || ep.bowler) === bowlerName;
        });
        const last3 = bowlBalls.slice(0, 3);
        const isHatTrick = last3.length === 3 &&
            last3.every((b) => Boolean((b.payload || (typeof b.payloadJson === 'string' ? (() => { try {
                return JSON.parse(b.payloadJson);
            }
            catch {
                return {};
            } })() : {})).isWicket));
        if (isHatTrick) {
            const victims = last3.map((b) => {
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
        const batCard = curInn?.battingCard?.find((b) => b.playerName === batName);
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
        const batCard = curInn?.battingCard?.find((b) => b.playerName === batName);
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
        const batCard = curInn?.battingCard?.find((b) => b.playerName === batName);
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
