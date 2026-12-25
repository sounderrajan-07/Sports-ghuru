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

export type ChessPresetKey =
  | 'FIDE_CLASSICAL_SWISS'
  | 'RAPID_SWISS'
  | 'BLITZ_SWISS'
  | 'ROUND_ROBIN'
  | 'KNOCKOUT_MATCH'
  | 'TEAM_LEAGUE'
  | 'SCHOOL'
  | 'CHENNAI_LOCAL'
  | 'CUSTOM';

export type ChessTimeFormat = 'CLASSICAL' | 'RAPID' | 'BLITZ' | 'BULLET' | 'ARMAGEDDON';

export interface ChessPresetConfig {
  key: Exclude<ChessPresetKey, 'CUSTOM'>;
  label: string;
  description: string;
  timeFormat: ChessTimeFormat;
  baseMinutes: number;
  incrementSeconds: number;
  illegalMoveExtraMinutes: number;
  defaultRounds: number;
  maxHalfPointByes: number;
  noDrawBeforeMove: number;
  zeroTolerance: boolean;
  defaultKFactor: number;
}

export const CHESS_PRESETS: Record<Exclude<ChessPresetKey, 'CUSTOM'>, ChessPresetConfig> = {
  FIDE_CLASSICAL_SWISS: {
    key: 'FIDE_CLASSICAL_SWISS',
    label: 'FIDE Classical Swiss',
    description: '90m/40 + 30m + 30s inc, illegal move +2m then loss, 7–9 Swiss rounds.',
    timeFormat: 'CLASSICAL',
    baseMinutes: 90,
    incrementSeconds: 30,
    illegalMoveExtraMinutes: 2,
    defaultRounds: 7,
    maxHalfPointByes: 2,
    noDrawBeforeMove: 30,
    zeroTolerance: false,
    defaultKFactor: 20,
  },
  RAPID_SWISS: {
    key: 'RAPID_SWISS',
    label: 'Rapid Swiss (15+10)',
    description: '15m + 10s increment, illegal move +1m then loss, 7 Swiss rounds.',
    timeFormat: 'RAPID',
    baseMinutes: 15,
    incrementSeconds: 10,
    illegalMoveExtraMinutes: 1,
    defaultRounds: 7,
    maxHalfPointByes: 1,
    noDrawBeforeMove: 0,
    zeroTolerance: false,
    defaultKFactor: 20,
  },
  BLITZ_SWISS: {
    key: 'BLITZ_SWISS',
    label: 'Blitz Swiss (3+2)',
    description: '3m + 2s increment, illegal move +1m then loss, 9–11 rounds.',
    timeFormat: 'BLITZ',
    baseMinutes: 3,
    incrementSeconds: 2,
    illegalMoveExtraMinutes: 1,
    defaultRounds: 9,
    maxHalfPointByes: 1,
    noDrawBeforeMove: 0,
    zeroTolerance: false,
    defaultKFactor: 20,
  },
  ROUND_ROBIN: {
    key: 'ROUND_ROBIN',
    label: 'Round-Robin (Berger)',
    description: 'All-play-all Berger tables with colour alternation and odd-count bye.',
    timeFormat: 'CLASSICAL',
    baseMinutes: 90,
    incrementSeconds: 30,
    illegalMoveExtraMinutes: 2,
    defaultRounds: 7,
    maxHalfPointByes: 0,
    noDrawBeforeMove: 30,
    zeroTolerance: false,
    defaultKFactor: 20,
  },
  KNOCKOUT_MATCH: {
    key: 'KNOCKOUT_MATCH',
    label: 'Knockout / Mini-Match',
    description: '2-game mini-match with Rapid/Blitz/Armageddon (draw = Black wins) ladder.',
    timeFormat: 'RAPID',
    baseMinutes: 15,
    incrementSeconds: 10,
    illegalMoveExtraMinutes: 1,
    defaultRounds: 4,
    maxHalfPointByes: 0,
    noDrawBeforeMove: 0,
    zeroTolerance: false,
    defaultKFactor: 20,
  },
  TEAM_LEAGUE: {
    key: 'TEAM_LEAGUE',
    label: 'Team League',
    description: 'Fixed board order by rating, board results roll up to team match points.',
    timeFormat: 'CLASSICAL',
    baseMinutes: 90,
    incrementSeconds: 30,
    illegalMoveExtraMinutes: 2,
    defaultRounds: 7,
    maxHalfPointByes: 0,
    noDrawBeforeMove: 0,
    zeroTolerance: false,
    defaultKFactor: 20,
  },
  SCHOOL: {
    key: 'SCHOOL',
    label: 'School Swiss (10+5)',
    description: 'Short rapid control for age-group school tournaments with category prizes.',
    timeFormat: 'RAPID',
    baseMinutes: 10,
    incrementSeconds: 5,
    illegalMoveExtraMinutes: 1,
    defaultRounds: 5,
    maxHalfPointByes: 1,
    noDrawBeforeMove: 0,
    zeroTolerance: false,
    defaultKFactor: 40,
  },
  CHENNAI_LOCAL: {
    key: 'CHENNAI_LOCAL',
    label: 'Chennai Local Custom',
    description: 'Flexible local tournament, custom time control, rounds, and bye limits.',
    timeFormat: 'RAPID',
    baseMinutes: 25,
    incrementSeconds: 10,
    illegalMoveExtraMinutes: 1,
    defaultRounds: 7,
    maxHalfPointByes: 2,
    noDrawBeforeMove: 0,
    zeroTolerance: false,
    defaultKFactor: 20,
  },
};

export interface SwissPlayer {
  id: string;
  name: string;
  rating: number;
  score: number;
  opponents: string[];
  colorHistory: Array<'W' | 'B'>;
  hadPairingBye?: boolean;
  halfPointByesUsed?: number;
  requestedBye?: 'HALF' | 'ZERO' | null;
}

export interface SwissPairing {
  board: number;
  whiteId: string;
  whiteName: string;
  blackId: string | null; // null = bye
  blackName: string | null;
  byeType?: 'FULL' | 'HALF' | 'ZERO';
  explanation: string;
}

function colorBalance(p: SwissPlayer): number {
  let w = 0;
  let b = 0;
  for (const c of p.colorHistory) {
    if (c === 'W') w += 1;
    else b += 1;
  }
  return w - b; // >0 means played more White
}

export function generateSwissPairings(
  players: SwissPlayer[],
  options: { roundNo: number; maxHalfPointByes?: number } = { roundNo: 1 }
): { pairings: SwissPairing[]; errors: string[] } {
  const maxHalf = options.maxHalfPointByes ?? 2;
  const errors: string[] = [];
  const pairings: SwissPairing[] = [];
  let board = 1;

  // Separate advance-requested half/zero point byes
  const active: SwissPlayer[] = [];
  for (const p of players) {
    if (p.requestedBye === 'HALF') {
      if ((p.halfPointByesUsed || 0) >= maxHalf) {
        errors.push(`HALF_BYE_LIMIT_EXCEEDED: ${p.name} exceeded max ${maxHalf} half-point byes.`);
        active.push(p);
      } else {
        pairings.push({
          board: 0,
          whiteId: p.id,
          whiteName: p.name,
          blackId: null,
          blackName: null,
          byeType: 'HALF',
          explanation: `Declared half-point bye (R${options.roundNo}).`,
        });
      }
    } else if (p.requestedBye === 'ZERO') {
      pairings.push({
        board: 0,
        whiteId: p.id,
        whiteName: p.name,
        blackId: null,
        blackName: null,
        byeType: 'ZERO',
        explanation: `Declared zero-point bye (R${options.roundNo}).`,
      });
    } else {
      active.push(p);
    }
  }

  // Sort by score desc, rating desc (unrated 0 always below rated)
  const pool = [...active].sort((a, b) => b.score - a.score || b.rating - a.rating || a.name.localeCompare(b.name));

  // If odd, allocate pairing bye to lowest eligible player who hasn't had one
  if (pool.length % 2 === 1) {
    let byeIdx = pool.length - 1;
    for (let i = pool.length - 1; i >= 0; i -= 1) {
      if (!pool[i].hadPairingBye) {
        byeIdx = i;
        break;
      }
    }
    const [byePlayer] = pool.splice(byeIdx, 1);
    pairings.push({
      board: 0,
      whiteId: byePlayer.id,
      whiteName: byePlayer.name,
      blackId: null,
      blackName: null,
      byeType: 'FULL',
      explanation: `Pairing-allocated full-point bye (lowest eligible score ${byePlayer.score}).`,
    });
  }

  // Greedy score-group pairing with backtracking-lite no-repeat guarantee
  const used = new Set<string>();
  const canPair = (a: SwissPlayer, b: SwissPlayer) => !a.opponents.includes(b.id);

  const pickPairings = (remaining: SwissPlayer[]): Array<[SwissPlayer, SwissPlayer]> | null => {
    if (remaining.length === 0) return [];
    const first = remaining[0];
    // Prefer same score group first, then closest score (floater)
    const candidates = remaining.slice(1).filter((c) => canPair(first, c));
    for (const opp of candidates) {
      const rest = remaining.slice(1).filter((p) => p.id !== opp.id);
      const sub = pickPairings(rest);
      if (sub) return [[first, opp], ...sub];
    }
    return null;
  };

  const pairs = pickPairings(pool);
  if (!pairs) {
    errors.push('PAIRING_IMPOSSIBLE_NO_REPEAT');
    // Fallback pairing (flagging repeat) so arbiter sees exact conflict
    for (let i = 0; i + 1 < pool.length; i += 2) {
      if (!used.has(pool[i].id) && !used.has(pool[i + 1].id)) {
        pairings.push({
          board: board++,
          whiteId: pool[i].id,
          whiteName: pool[i].name,
          blackId: pool[i + 1].id,
          blackName: pool[i + 1].name,
          explanation: `Fallback pairing (conflict: check repeat opponents).`,
        });
      }
    }
    return { pairings, errors };
  }

  for (const [a, b] of pairs) {
    const balA = colorBalance(a);
    const balB = colorBalance(b);
    const aWhite = balA < balB || (balA === balB && a.colorHistory[a.colorHistory.length - 1] !== 'W');
    const white = aWhite ? a : b;
    const black = aWhite ? b : a;
    const floater = a.score !== b.score ? ` • Floater (${a.score} vs ${b.score})` : '';
    pairings.push({
      board: board++,
      whiteId: white.id,
      whiteName: white.name,
      blackId: black.id,
      blackName: black.name,
      explanation: `Score ${white.score}/${black.score}${floater} • Color bal W(${colorBalance(white)}) vs B(${colorBalance(black)}).`,
    });
  }

  return { pairings, errors };
}

export function generateBergerRoundRobin(players: Array<{ id: string; name: string }>) {
  const list: Array<{ id: string; name: string } | null> = [...players];
  if (list.length % 2 === 1) list.push(null); // bye
  const n = list.length;
  const rounds: Array<Array<{ round: number; white: string; black: string | null }>> = [];
  const fixed = list[0];
  let rotating = list.slice(1);

  for (let r = 0; r < n - 1; r += 1) {
    const roundList: Array<{ round: number; white: string; black: string | null }> = [];
    const cur = [fixed, ...rotating];
    for (let i = 0; i < n / 2; i += 1) {
      const p1 = cur[i];
      const p2 = cur[n - 1 - i];
      if (!p1 && !p2) continue;
      const flip = i === 0 ? r % 2 === 1 : false;
      const white = flip ? p2 : p1;
      const black = flip ? p1 : p2;
      if (white) {
        roundList.push({ round: r + 1, white: white.name, black: black ? black.name : null });
      } else if (black) {
        roundList.push({ round: r + 1, white: black.name, black: null });
      }
    }
    rounds.push(roundList);
    rotating = [rotating[rotating.length - 1], ...rotating.slice(0, rotating.length - 1)];
  }
  return rounds;
}

export interface ChessGameRecord {
  whiteId: string;
  blackId: string | null;
  result: '1-0' | '0-1' | '1/2-1/2' | 'BYE_FULL' | 'BYE_HALF' | 'BYE_ZERO';
}

export function computeChessStandings(
  players: Array<{ id: string; name: string; rating: number }>,
  games: ChessGameRecord[]
) {
  const scoreMap = new Map<string, number>();
  const winsMap = new Map<string, number>();
  const blackWinsMap = new Map<string, number>();
  const oppMap = new Map<string, Array<{ oppId: string; pts: number }>>();
  const h2h = new Map<string, Map<string, number>>();

  for (const p of players) {
    scoreMap.set(p.id, 0);
    winsMap.set(p.id, 0);
    blackWinsMap.set(p.id, 0);
    oppMap.set(p.id, []);
    h2h.set(p.id, new Map());
  }

  for (const g of games) {
    if (g.result === 'BYE_FULL') {
      scoreMap.set(g.whiteId, (scoreMap.get(g.whiteId) || 0) + 1);
      continue;
    }
    if (g.result === 'BYE_HALF') {
      scoreMap.set(g.whiteId, (scoreMap.get(g.whiteId) || 0) + 0.5);
      continue;
    }
    if (g.result === 'BYE_ZERO' || !g.blackId) continue;

    const wPts = g.result === '1-0' ? 1 : g.result === '1/2-1/2' ? 0.5 : 0;
    const bPts = g.result === '0-1' ? 1 : g.result === '1/2-1/2' ? 0.5 : 0;

    scoreMap.set(g.whiteId, (scoreMap.get(g.whiteId) || 0) + wPts);
    scoreMap.set(g.blackId, (scoreMap.get(g.blackId) || 0) + bPts);

    if (wPts === 1) winsMap.set(g.whiteId, (winsMap.get(g.whiteId) || 0) + 1);
    if (bPts === 1) {
      winsMap.set(g.blackId, (winsMap.get(g.blackId) || 0) + 1);
      blackWinsMap.set(g.blackId, (blackWinsMap.get(g.blackId) || 0) + 1);
    }

    oppMap.get(g.whiteId)?.push({ oppId: g.blackId, pts: wPts });
    oppMap.get(g.blackId)?.push({ oppId: g.whiteId, pts: bPts });
    h2h.get(g.whiteId)?.set(g.blackId, (h2h.get(g.whiteId)?.get(g.blackId) || 0) + wPts);
    h2h.get(g.blackId)?.set(g.whiteId, (h2h.get(g.blackId)?.get(g.whiteId) || 0) + bPts);
  }

  const rows = players.map((p) => {
    const opps = oppMap.get(p.id) || [];
    const oppScores = opps.map((o) => scoreMap.get(o.oppId) || 0);
    const buchholz = Number(oppScores.reduce((a, b) => a + b, 0).toFixed(2));
    const minOpp = oppScores.length > 0 ? Math.min(...oppScores) : 0;
    const buchholzCut1 = Number((buchholz - minOpp).toFixed(2));
    const sonnebornBerger = Number(opps.reduce((acc, o) => acc + o.pts * (scoreMap.get(o.oppId) || 0), 0).toFixed(2));
    return {
      id: p.id,
      name: p.name,
      rating: p.rating,
      score: scoreMap.get(p.id) || 0,
      buchholz,
      buchholzCut1,
      sonnebornBerger,
      wins: winsMap.get(p.id) || 0,
      blackWins: blackWinsMap.get(p.id) || 0,
    };
  });

  rows.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const hA = h2h.get(a.id)?.get(b.id) ?? 0;
    const hB = h2h.get(b.id)?.get(a.id) ?? 0;
    if (hA !== hB && (hA > 0 || hB > 0)) return hB - hA;
    if (b.buchholzCut1 !== a.buchholzCut1) return b.buchholzCut1 - a.buchholzCut1;
    if (b.buchholz !== a.buchholz) return b.buchholz - a.buchholz;
    if (b.sonnebornBerger !== a.sonnebornBerger) return b.sonnebornBerger - a.sonnebornBerger;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return b.blackWins - a.blackWins;
  });

  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}

export function computeEloChange(playerRating: number, opponentRating: number, score: 1 | 0.5 | 0, kFactor = 20) {
  const expected = 1 / (1 + Math.pow(10, (opponentRating - playerRating) / 400));
  const delta = Math.round(kFactor * (score - expected));
  return {
    expected: Number(expected.toFixed(4)),
    delta,
    newRating: playerRating + delta,
  };
}

export function computePerformanceRating(opponentRatings: number[], totalScore: number): number {
  if (opponentRatings.length === 0) return 0;
  const avgOpp = opponentRatings.reduce((a, b) => a + b, 0) / opponentRatings.length;
  const pct = totalScore / opponentRatings.length;
  if (pct <= 0) return Math.round(avgOpp - 800);
  if (pct >= 1) return Math.round(avgOpp + 800);
  const dp = -400 * Math.log10(1 / pct - 1);
  return Math.round(avgOpp + dp);
}

export function computeHortPrizes(prizePool: number[], tiedCount: number, startRankIndex = 0): number[] {
  const slice = Array.from({ length: tiedCount }, (_, i) => prizePool[startRankIndex + i] ?? 0);
  const total = slice.reduce((a, b) => a + b, 0);
  const share = Number((total / Math.max(1, tiedCount)).toFixed(2));
  return Array.from({ length: tiedCount }, () => share);
}

export function computeChessTeamMatch(boardResults: Array<'1-0' | '0-1' | '1/2-1/2'>) {
  let team1GamePts = 0;
  let team2GamePts = 0;
  for (const r of boardResults) {
    if (r === '1-0') team1GamePts += 1;
    else if (r === '0-1') team2GamePts += 1;
    else {
      team1GamePts += 0.5;
      team2GamePts += 0.5;
    }
  }
  const team1MatchPts = team1GamePts > team2GamePts ? 2 : team1GamePts === team2GamePts ? 1 : 0;
  const team2MatchPts = team2GamePts > team1GamePts ? 2 : team1GamePts === team2GamePts ? 1 : 0;
  return { team1GamePts, team2GamePts, team1MatchPts, team2MatchPts };
}

export class ChessRuleEngine implements SportRuleEngine {
  readonly sport = 'Chess';
  readonly version = '3.0.0';

  getDefaultRules(
    _format: string,
    profileType: RuleProfileType = 'OFFICIAL',
    overrides: Record<string, any> = {}
  ): Record<string, any> {
    const requestedKey = String(overrides.presetKey || '').toUpperCase() as ChessPresetKey;
    const presetKey: Exclude<ChessPresetKey, 'CUSTOM'> =
      requestedKey && requestedKey !== 'CUSTOM' && requestedKey in CHESS_PRESETS
        ? requestedKey
        : 'FIDE_CLASSICAL_SWISS';
    const p = CHESS_PRESETS[presetKey];
    return {
      profileType,
      presetKey,
      timeFormat: p.timeFormat,
      baseMinutes: p.baseMinutes,
      incrementSeconds: p.incrementSeconds,
      illegalMoveExtraMinutes: p.illegalMoveExtraMinutes,
      defaultRounds: p.defaultRounds,
      maxHalfPointByes: p.maxHalfPointByes,
      noDrawBeforeMove: p.noDrawBeforeMove,
      zeroTolerance: p.zeroTolerance,
      defaultKFactor: p.defaultKFactor,
      isArmageddon: overrides.isArmageddon || p.timeFormat === 'ARMAGEDDON',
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
    return validateRosterCommon(roster, 'Player', { minStarting: 1 });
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
    if (ctx.team1Name.trim().toLowerCase() === ctx.team2Name.trim().toLowerCase()) {
      return fail('SAME_PLAYERS', 'White and Black players must be different.');
    }
    return ok();
  }

  validateMatchStart(ctx: MatchEngineContext): RuleValidationResult {
    return this.validateMatchSetup(ctx);
  }

  validateScoringAction(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    const rules = this.getRules(ctx);
    const st = this.applyScoringAction(ctx, ctx.events, ctx.status).state;
    const p = event.payload || {};

    if (st.result && ['RESULT', 'FLAG_FALL', 'ILLEGAL_MOVE', 'DRAW_CLAIM'].includes(event.eventType)) {
      return fail('GAME_ALREADY_DECIDED', `Chess game already concluded (${st.result}).`);
    }
    if (event.eventType === 'DRAW_CLAIM' && String(p.claimType || '').toUpperCase() === 'AGREEMENT') {
      const minMove = Number(rules.noDrawBeforeMove ?? 0);
      if (minMove > 0 && Number(p.moveNumber ?? 0) < minMove) {
        return fail('EARLY_DRAW_RESTRICTED', `Agreed draws are restricted before move ${minMove}.`);
      }
    }
    return ok();
  }

  validatePlayerReplacement(_ctx: MatchEngineContext, _event: ScoringEventInput): RuleValidationResult {
    return fail('CHESS_NO_SUBSTITUTION', 'Chess games do not permit mid-game player substitution.');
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
    _targetStatus: string
  ): ComputedEngineOutput {
    const rules = this.getRules(ctx);
    const isArmageddon = Boolean(rules.isArmageddon);
    const extraMins = Number(rules.illegalMoveExtraMinutes ?? (rules.timeFormat === 'CLASSICAL' ? 2 : 1));
    const activeEvents = events.filter((e) => !e.isReverted).sort((a, b) => a.sequenceNo - b.sequenceNo);

    let result: '1-0' | '0-1' | '1/2-1/2' | null = null;
    let resultReason: string | null = null;
    let pgn = '';
    const illegalMoves: Array<{ player: string; teamName: string; count: number; penalty: string }> = [];
    const illegalCount = { white: 0, black: 0 };
    const penalties: Array<{ teamName: string; penalty: string; reason: string }> = [];
    const drawOffers: Array<{ teamName: string; moveNumber: number; status: string }> = [];

    for (const ev of activeEvents) {
      const p = parseEventPayload(ev.payloadJson);
      const isWhite = ev.teamName === ctx.team1Name;

      if (ev.eventType === 'PGN_IMPORT') {
        pgn = String(p.pgn || '');
        continue;
      }
      if (ev.eventType === 'DRAW_OFFER') {
        drawOffers.push({ teamName: ev.teamName || ctx.team1Name, moveNumber: Number(p.moveNumber || 0), status: String(p.status || 'OFFERED') });
        continue;
      }
      if (ev.eventType === 'ARBITER_PENALTY') {
        penalties.push({ teamName: ev.teamName || ctx.team1Name, penalty: String(p.penalty || 'WARNING'), reason: String(p.reason || '') });
        if (String(p.penalty || '').toUpperCase() === 'GAME_LOSS') {
          result = isWhite ? '0-1' : '1-0';
          resultReason = `ARBITER_PENALTY (${p.reason || 'DEFAULT'})`;
        }
        continue;
      }
      if (ev.eventType === 'ILLEGAL_MOVE') {
        const key = isWhite ? 'white' : 'black';
        illegalCount[key] += 1;
        if (illegalCount[key] === 1) {
          illegalMoves.push({ player: ev.actorName || ev.teamName || '', teamName: ev.teamName || '', count: 1, penalty: `+${extraMins}m to opponent` });
        } else {
          const drawNoMate = Boolean(p.insufficientMaterial);
          result = drawNoMate ? '1/2-1/2' : isWhite ? '0-1' : '1-0';
          resultReason = drawNoMate ? 'ILLEGAL_MOVE_DRAW_NO_MATE' : 'SECOND_ILLEGAL_MOVE';
          illegalMoves.push({ player: ev.actorName || ev.teamName || '', teamName: ev.teamName || '', count: 2, penalty: drawNoMate ? 'Draw (insufficient material)' : 'Loss' });
        }
        continue;
      }
      if (ev.eventType === 'FLAG_FALL') {
        if (p.bothFlagsFallen || p.insufficientMaterial) {
          result = '1/2-1/2';
          resultReason = p.bothFlagsFallen ? 'BOTH_FLAGS_FALLEN_DRAW' : 'FLAG_FALL_INSUFFICIENT_MATERIAL';
        } else {
          result = isWhite ? '0-1' : '1-0';
          resultReason = 'FLAG_FALL';
        }
        continue;
      }
      if (ev.eventType === 'DRAW_CLAIM') {
        result = '1/2-1/2';
        resultReason = String(p.claimType || 'DRAW_AGREEMENT').toUpperCase();
        continue;
      }
      if (ev.eventType === 'RESULT') {
        result = (String(p.result || '1/2-1/2') as '1-0' | '0-1' | '1/2-1/2');
        resultReason = String(p.reason || 'CHECKMATE').toUpperCase();
      }
    }

    let winnerName: string | null = null;
    if (result === '1-0') winnerName = ctx.team1Name;
    else if (result === '0-1') winnerName = ctx.team2Name;
    else if (result === '1/2-1/2' && isArmageddon) {
      winnerName = ctx.team2Name; // In Armageddon, Black wins on draw!
      resultReason = `${resultReason || 'DRAW'} (ARMAGEDDON: Black wins)`;
    }

    return {
      team1ScoreDisplay: result === '1-0' ? '1' : result === '1/2-1/2' ? '½' : result === '0-1' ? '0' : '—',
      team2ScoreDisplay: result === '0-1' ? '1' : result === '1/2-1/2' ? '½' : result === '1-0' ? '0' : '—',
      winnerName,
      resultSummary: result
        ? `${result}${resultReason ? ` (${resultReason})` : ''}${winnerName && result === '1/2-1/2' ? ` • Winner: ${winnerName}` : ''}`
        : `In Progress (${ctx.team1Name} vs ${ctx.team2Name})`,
      playerStats: {
        [ctx.team1Name]: { color: 'White', score: result === '1-0' ? 1 : result === '1/2-1/2' ? 0.5 : 0, illegalMoves: illegalCount.white },
        [ctx.team2Name]: { color: 'Black', score: result === '0-1' ? 1 : result === '1/2-1/2' ? 0.5 : 0, illegalMoves: illegalCount.black },
      },
      teamStats: {
        team1: { score: result === '1-0' ? 1 : result === '1/2-1/2' ? 0.5 : 0 },
        team2: { score: result === '0-1' ? 1 : result === '1/2-1/2' ? 0.5 : 0 },
      },
      state: {
        sport: 'Chess',
        presetKey: rules.presetKey,
        timeFormat: rules.timeFormat,
        isArmageddon,
        illegalMoveExtraMinutes: extraMins,
        result,
        resultReason,
        illegalMoves,
        penalties,
        drawOffers,
        pgn,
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
    return this.applyScoringAction(ctx, ctx.events, ctx.status).resultSummary || `${ctx.team1Name} vs ${ctx.team2Name}`;
  }
}
