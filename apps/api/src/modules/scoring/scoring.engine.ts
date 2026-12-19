import { getSportEngine } from './engine/registry.js';
import { LineupPlayerInput, MatchEngineContext, RuleProfileType } from './engine/types.js';
import { normalizeRuleProfileType } from './engine/lifecycle.js';

export interface RawMatchEvent {
  id: string;
  sequenceNo: number;
  sport: string;
  eventType: string;
  actorName?: string | null;
  secondaryActorName?: string | null;
  teamName?: string | null;
  value: number;
  payloadJson: string;
  commentary: string;
  isReverted: boolean;
  createdAt: Date | string;
}

export interface ComputedMatchOutput {
  team1ScoreDisplay: string;
  team2ScoreDisplay: string;
  winnerName: string | null;
  resultSummary: string | null;
  state: any;
  playerStats?: Record<string, Record<string, any>>;
  teamStats?: {
    team1: Record<string, any>;
    team2: Record<string, any>;
  };
}

export function computeMatchState(
  sport: string,
  team1Name: string,
  team2Name: string,
  format: string,
  rulesConfig: Record<string, any>,
  events: RawMatchEvent[],
  status: string,
  extraCtx?: {
    matchId?: string;
    ruleProfileType?: RuleProfileType;
    ruleSnapshot?: Record<string, any>;
    team1Lineup?: LineupPlayerInput[];
    team2Lineup?: LineupPlayerInput[];
    lineupConfirmed?: boolean;
    tossWinner?: string | null;
    tossDecision?: string | null;
    stateVersion?: number;
  }
): ComputedMatchOutput {
  const engine = getSportEngine(sport);
  if (engine) {
    const profile = normalizeRuleProfileType(extraCtx?.ruleProfileType || rulesConfig?.ruleProfileType);
    const snapshot =
      extraCtx?.ruleSnapshot && Object.keys(extraCtx.ruleSnapshot).length > 0
        ? extraCtx.ruleSnapshot
        : engine.getDefaultRules(format, profile, rulesConfig);

    const ctx: MatchEngineContext = {
      matchId: extraCtx?.matchId || 'match',
      sport,
      format,
      status,
      team1Name,
      team2Name,
      rulesConfig,
      ruleProfileType: profile,
      ruleSnapshot: snapshot,
      team1Lineup: extraCtx?.team1Lineup || [],
      team2Lineup: extraCtx?.team2Lineup || [],
      events,
      state: {},
      stateVersion: extraCtx?.stateVersion || 1,
      lineupConfirmed: Boolean(extraCtx?.lineupConfirmed),
      tossWinner: extraCtx?.tossWinner ?? rulesConfig?.tossWinner ?? null,
      tossDecision: extraCtx?.tossDecision ?? rulesConfig?.tossDecision ?? null,
    };
    const out = engine.applyScoringAction(ctx, events, status);
    return {
      team1ScoreDisplay: out.team1ScoreDisplay,
      team2ScoreDisplay: out.team2ScoreDisplay,
      winnerName: out.winnerName,
      resultSummary: out.resultSummary,
      state: out.state,
      playerStats: out.playerStats,
      teamStats: out.teamStats,
    };
  }

  // Fallback for custom non-registry sports
  const activeEvents = events.filter((e) => !e.isReverted).sort((a, b) => a.sequenceNo - b.sequenceNo);
  let team1Score = 0;
  let team2Score = 0;
  for (const ev of activeEvents) {
    const pts = ev.value > 0 ? ev.value : 1;
    if (ev.teamName === team1Name) team1Score += pts;
    else if (ev.teamName === team2Name) team2Score += pts;
  }
  let winnerName: string | null = null;
  let resultSummary = `${team1Score} - ${team2Score}`;
  if (status === 'COMPLETED') {
    if (team1Score > team2Score) {
      winnerName = team1Name;
      resultSummary = `${team1Name} won ${team1Score}-${team2Score}`;
    } else if (team2Score > team1Score) {
      winnerName = team2Name;
      resultSummary = `${team2Name} won ${team2Score}-${team1Score}`;
    }
  }
  return {
    team1ScoreDisplay: String(team1Score),
    team2ScoreDisplay: String(team2Score),
    winnerName,
    resultSummary,
    state: { team1Score, team2Score },
  };
}
