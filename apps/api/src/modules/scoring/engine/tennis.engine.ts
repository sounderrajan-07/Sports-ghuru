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

const TENNIS_LABELS = ['0', '15', '30', '40'];

export class TennisRuleEngine implements SportRuleEngine {
  readonly sport = 'Tennis';
  readonly version = '2.0.0';

  getDefaultRules(
    format: string,
    profileType: RuleProfileType = 'OFFICIAL',
    overrides: Record<string, any> = {}
  ): Record<string, any> {
    const f = (format || 'Singles').toLowerCase();
    const isDoubles = f.includes('double');
    const playersPerSide = isDoubles ? 2 : 1;
    return {
      profileType,
      isDoubles,
      playersPerSide,
      bestOfSets: f.includes('5') ? 5 : 3,
      gamesToWinSet: f.includes('short') || f.includes('fast4') ? 4 : 6,
      tiebreakAt: f.includes('short') || f.includes('fast4') ? 3 : 6,
      tiebreakTarget: 7,
      noAd: f.includes('no-ad') || f.includes('fast4'),
      requireCaptain: false,
      ...overrides,
    };
  }

  validateTeamRoster(roster: LineupPlayerInput[], rules: Record<string, any>): RuleValidationResult {
    return validateRosterCommon(roster, 'Side', { minStarting: Number(rules.playersPerSide) || 1 });
  }

  validateStartingLineup(lineup: LineupPlayerInput[], rules: Record<string, any>, teamName: string): RuleValidationResult {
    const count = Number(rules.playersPerSide) || 1;
    return validateRosterCommon(lineup, teamName, { requireCaptain: false, minStarting: count, maxStarting: count });
  }

  validatePlayerEligibility(player: LineupPlayerInput): RuleValidationResult {
    if (player.eligibilityStatus && player.eligibilityStatus !== 'ELIGIBLE') {
      return fail('INELIGIBLE_PLAYER', `${player.playerName} is ${player.eligibilityStatus}.`);
    }
    return ok();
  }

  validateMatchSetup(ctx: MatchEngineContext): RuleValidationResult {
    if (ctx.team1Name.trim().toLowerCase() === ctx.team2Name.trim().toLowerCase()) {
      return fail('SAME_TEAMS', 'Competing players/pairs must be different.');
    }
    if (ctx.team1Lineup.length > 0 || ctx.team2Lineup.length > 0) {
      const r1 = this.validateStartingLineup(ctx.team1Lineup, ctx.ruleSnapshot, ctx.team1Name);
      if (!r1.valid) return r1;
      const r2 = this.validateStartingLineup(ctx.team2Lineup, ctx.ruleSnapshot, ctx.team2Name);
      if (!r2.valid) return r2;
    }
    return ok();
  }

  validateMatchStart(ctx: MatchEngineContext): RuleValidationResult {
    return this.validateMatchSetup(ctx);
  }

  validateScoringAction(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    const st = this.applyScoringAction(ctx, ctx.events, ctx.status).state;
    const rules = Object.keys(ctx.ruleSnapshot || {}).length
      ? ctx.ruleSnapshot
      : this.getDefaultRules(ctx.format, ctx.ruleProfileType, ctx.rulesConfig);
    const setsToWin = Math.ceil((Number(rules.bestOfSets) || 3) / 2);

    if (st.matchWinner || st.team1SetsWon >= setsToWin || st.team2SetsWon >= setsToWin) {
      return fail('MATCH_DECIDED', 'Tennis match has already concluded.');
    }

    const p = event.payload || {};
    if (
      ['POINT', 'ACE', 'FIRST_SERVE_FAULT', 'DOUBLE_FAULT', 'WINNER'].includes(event.eventType) &&
      p.serverName &&
      st.currentServer &&
      p.serverName !== st.currentServer
    ) {
      return fail(
        'INVALID_TENNIS_SERVER',
        `Invalid service order. "${st.currentServer}" is scheduled to serve this point/game, not "${p.serverName}".`
      );
    }
    return ok();
  }

  validatePlayerReplacement(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    return fail('TENNIS_NO_SUBSTITUTION', 'Tennis does not permit mid-match player substitutions.');
  }

  validatePeriodTransition(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    return ok();
  }

  validateMatchCompletion(ctx: MatchEngineContext): RuleValidationResult {
    const st = this.applyScoringAction(ctx, ctx.events, ctx.status).state;
    if (st.matchWinner) return ok();
    if (st.isInTiebreak || st.gamePoints1 > 0 || st.gamePoints2 > 0) {
      return fail(
        'GAME_OR_TIEBREAK_IN_PROGRESS',
        'Cannot arbitrarily complete Tennis match while a game or tiebreak is currently in progress.'
      );
    }
    return ok();
  }

  applyScoringAction(
    ctx: MatchEngineContext,
    events: MatchEngineContext['events'],
    targetStatus: string
  ): ComputedEngineOutput {
    const rules = Object.keys(ctx.ruleSnapshot || {}).length
      ? ctx.ruleSnapshot
      : this.getDefaultRules(ctx.format, ctx.ruleProfileType, ctx.rulesConfig);
    const bestOfSets = Number(rules.bestOfSets) || 3;
    const setsToWin = Math.ceil(bestOfSets / 2);
    const gamesToWinSet = Number(rules.gamesToWinSet) || 6;
    const tiebreakAt = Number(rules.tiebreakAt) || 6;
    const tbTarget = Number(rules.tiebreakTarget) || 7;
    const noAd = Boolean(rules.noAd);
    const activeEvents = events.filter((e) => !e.isReverted).sort((a, b) => a.sequenceNo - b.sequenceNo);

    const t1Names = ctx.team1Lineup.filter((p) => p.lineupStatus !== 'SUBSTITUTE').map((p) => p.playerName);
    const t2Names = ctx.team2Lineup.filter((p) => p.lineupStatus !== 'SUBSTITUTE').map((p) => p.playerName);
    const serveRotation = t1Names.length === 2 && t2Names.length === 2
      ? [t1Names[0], t2Names[0], t1Names[1], t2Names[1]]
      : [t1Names[0] || ctx.team1Name, t2Names[0] || ctx.team2Name];

    let totalGamesCompleted = 0;
    const sets: Array<{ setNumber: number; team1Games: number; team2Games: number; tiebreak?: { t1: number; t2: number }; isCompleted: boolean }> = [
      { setNumber: 1, team1Games: 0, team2Games: 0, isCompleted: false },
    ];
    let gamePoints1 = 0;
    let gamePoints2 = 0;
    let isInTiebreak = false;
    let tbPoints1 = 0;
    let tbPoints2 = 0;
    let serveFaultsInPoint = 0;
    let matchWinner: string | null = null;
    let terminationReason: string | null = null;

    const playerStats: Record<string, Record<string, any>> = {};
    const ensureP = (name?: string | null) => {
      if (!name) return null;
      if (!playerStats[name]) playerStats[name] = { aces: 0, doubleFaults: 0, winners: 0, pointsWon: 0 };
      return playerStats[name];
    };

    const getCurrentServer = () => {
      if (!isInTiebreak) return serveRotation[totalGamesCompleted % serveRotation.length];
      const tbTotalPts = tbPoints1 + tbPoints2;
      if (tbTotalPts === 0) return serveRotation[totalGamesCompleted % serveRotation.length];
      const steps = Math.floor((tbTotalPts + 1) / 2);
      return serveRotation[(totalGamesCompleted + steps) % serveRotation.length];
    };

    const awardPoint = (winnerSide: string) => {
      serveFaultsInPoint = 0;
      const curSet = sets[sets.length - 1];
      const isT1 = winnerSide === ctx.team1Name;

      if (isInTiebreak) {
        if (isT1) tbPoints1 += 1;
        else tbPoints2 += 1;
        const maxTb = Math.max(tbPoints1, tbPoints2);
        const diffTb = Math.abs(tbPoints1 - tbPoints2);
        if (maxTb >= tbTarget && diffTb >= 2) {
          curSet.tiebreak = { t1: tbPoints1, t2: tbPoints2 };
          if (tbPoints1 > tbPoints2) curSet.team1Games += 1;
          else curSet.team2Games += 1;
          curSet.isCompleted = true;
          isInTiebreak = false;
          tbPoints1 = 0;
          tbPoints2 = 0;
          totalGamesCompleted += 1;
        }
      } else {
        if (noAd && gamePoints1 === 3 && gamePoints2 === 3) {
          // Sudden death point at 40-40
          if (isT1) gamePoints1 += 2;
          else gamePoints2 += 2;
        } else {
          if (isT1) gamePoints1 += 1;
          else gamePoints2 += 1;
        }

        // Check if game won
        const maxGp = Math.max(gamePoints1, gamePoints2);
        const diffGp = Math.abs(gamePoints1 - gamePoints2);
        if (maxGp >= 4 && diffGp >= 2) {
          if (gamePoints1 > gamePoints2) curSet.team1Games += 1;
          else curSet.team2Games += 1;
          gamePoints1 = 0;
          gamePoints2 = 0;
          totalGamesCompleted += 1;

          // Check tiebreak or set win
          if (curSet.team1Games === tiebreakAt && curSet.team2Games === tiebreakAt) {
            isInTiebreak = true;
          } else {
            const maxG = Math.max(curSet.team1Games, curSet.team2Games);
            const diffG = Math.abs(curSet.team1Games - curSet.team2Games);
            if (maxG >= gamesToWinSet && diffG >= 2) {
              curSet.isCompleted = true;
            }
          }
        }
      }

      if (curSet.isCompleted) {
        const t1Sets = sets.filter((s) => s.isCompleted && s.team1Games > s.team2Games).length;
        const t2Sets = sets.filter((s) => s.isCompleted && s.team2Games > s.team1Games).length;
        if (t1Sets >= setsToWin) matchWinner = ctx.team1Name;
        else if (t2Sets >= setsToWin) matchWinner = ctx.team2Name;
        else if (sets.length < bestOfSets) {
          sets.push({ setNumber: sets.length + 1, team1Games: 0, team2Games: 0, isCompleted: false });
        }
      }
    };

    for (const ev of activeEvents) {
      if (matchWinner) break;
      const p = parseEventPayload(ev.payloadJson);
      const activeServer = getCurrentServer();

      if (ev.eventType === 'RETIREMENT' || ev.eventType === 'WALKOVER') {
        matchWinner = ev.teamName === ctx.team1Name ? ctx.team2Name : ctx.team1Name;
        terminationReason = ev.eventType;
        break;
      }

      if (ev.eventType === 'FIRST_SERVE_FAULT') {
        serveFaultsInPoint += 1;
        if (serveFaultsInPoint >= 2) {
          const ps = ensureP(activeServer);
          if (ps) ps.doubleFaults += 1;
          const serverIsT1 = t1Names.includes(activeServer) || activeServer === ctx.team1Name;
          awardPoint(serverIsT1 ? ctx.team2Name : ctx.team1Name);
        }
        continue;
      }

      if (ev.eventType === 'DOUBLE_FAULT' || ev.eventType === 'SECOND_SERVE_FAULT') {
        const ps = ensureP(activeServer);
        if (ps) ps.doubleFaults += 1;
        const serverIsT1 = t1Names.includes(activeServer) || activeServer === ctx.team1Name;
        awardPoint(serverIsT1 ? ctx.team2Name : ctx.team1Name);
        continue;
      }

      if (ev.eventType === 'POINT' || ev.eventType === 'ACE' || ev.eventType === 'WINNER' || ev.eventType === 'UNFORCED_ERROR') {
        const winnerSide =
          ev.eventType === 'UNFORCED_ERROR'
            ? (ev.teamName === ctx.team1Name ? ctx.team2Name : ctx.team1Name)
            : (ev.teamName || ctx.team1Name);
        const ps = ensureP(ev.actorName);
        if (ps) {
          if (ev.eventType === 'ACE' || p.isAce) ps.aces += 1;
          if (ev.eventType === 'WINNER') ps.winners += 1;
          if (ev.eventType !== 'UNFORCED_ERROR') ps.pointsWon += 1;
        }
        awardPoint(winnerSide);
      }
    }

    const formatPoint = (g1: number, g2: number): [string, string] => {
      if (isInTiebreak) return [String(tbPoints1), String(tbPoints2)];
      if (g1 >= 3 && g2 >= 3) {
        if (g1 === g2) return ['40', '40'];
        return g1 > g2 ? ['AD', '40'] : ['40', 'AD'];
      }
      return [TENNIS_LABELS[g1] || '40', TENNIS_LABELS[g2] || '40'];
    };

    const [p1Disp, p2Disp] = formatPoint(gamePoints1, gamePoints2);
    const t1SetsWon = sets.filter((s) => s.isCompleted && s.team1Games > s.team2Games).length;
    const t2SetsWon = sets.filter((s) => s.isCompleted && s.team2Games > s.team1Games).length;
    const setScoreString = sets.map((s) => `${s.team1Games}-${s.team2Games}`).join(', ');
    const curSet = sets[sets.length - 1];

    const winnerName = matchWinner || (targetStatus === 'COMPLETED' ? (t1SetsWon > t2SetsWon ? ctx.team1Name : t2SetsWon > t1SetsWon ? ctx.team2Name : null) : null);
    const resultSummary = winnerName
      ? `${winnerName} won${terminationReason ? ` (${terminationReason})` : ` ${t1SetsWon}-${t2SetsWon} (${setScoreString})`}`
      : `Sets: ${setScoreString} | Game: ${p1Disp}-${p2Disp}`;

    return {
      team1ScoreDisplay: `${curSet.team1Games}G (${p1Disp}) [Sets: ${t1SetsWon}]`,
      team2ScoreDisplay: `${curSet.team2Games}G (${p2Disp}) [Sets: ${t2SetsWon}]`,
      winnerName,
      resultSummary,
      playerStats,
      teamStats: {
        team1: { setsWon: t1SetsWon, games: curSet.team1Games, pointDisplay: p1Disp },
        team2: { setsWon: t2SetsWon, games: curSet.team2Games, pointDisplay: p2Disp },
      },
      state: {
        sport: 'Tennis',
        bestOfSets,
        sets,
        team1SetsWon: t1SetsWon,
        team2SetsWon: t2SetsWon,
        gamePoints1,
        gamePoints2,
        pointDisplay1: p1Disp,
        pointDisplay2: p2Disp,
        isInTiebreak,
        tbPoints1,
        tbPoints2,
        currentServer: getCurrentServer(),
        serveFaultsInPoint,
        matchWinner,
        terminationReason,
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

  validateResult(ctx: MatchEngineContext): RuleValidationResult {
    return this.validateMatchCompletion(ctx);
  }

  generateMatchSummary(ctx: MatchEngineContext): string {
    return this.applyScoringAction(ctx, ctx.events, ctx.status).resultSummary || `${ctx.team1Name} vs ${ctx.team2Name}`;
  }
}
