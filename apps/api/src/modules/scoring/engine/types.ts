export type RuleProfileType = 'OFFICIAL' | 'COMPETITION' | 'LOCAL' | 'FRIENDLY';

export interface RuleValidationResult {
  valid: boolean;
  code?: string;
  message?: string;
  details?: Record<string, unknown>;
}

export interface LineupPlayerInput {
  playerName: string;
  athleteProfileId?: string | null;
  userId?: string | null;
  usernameOrPhone?: string | null;
  jerseyNumber?: number | null;
  role: string;
  isCaptain?: boolean;
  isViceCaptain?: boolean;
  isWicketkeeper?: boolean;
  isLibero?: boolean;
  lineupStatus?: string;
  eligibilityStatus?: string;
  positionOrder?: number;
}

export interface MatchEngineContext {
  matchId: string;
  sport: string;
  format: string;
  status: string;
  team1Name: string;
  team2Name: string;
  rulesConfig: Record<string, any>;
  ruleProfileType: RuleProfileType;
  ruleSnapshot: Record<string, any>;
  team1Lineup: LineupPlayerInput[];
  team2Lineup: LineupPlayerInput[];
  events: Array<{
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
  }>;
  state: any;
  stateVersion: number;
  lineupConfirmed: boolean;
  tossWinner?: string | null;
  tossDecision?: string | null;
}

export interface ScoringEventInput {
  eventType: string;
  actorName?: string;
  secondaryActorName?: string;
  teamName?: string;
  value?: number;
  payload?: Record<string, any>;
  commentary?: string;
  idempotencyKey?: string;
  reason?: string;
  expectedStateVersion?: number;
}

export interface ComputedEngineOutput {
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

export interface SportRuleEngine {
  readonly sport: string;
  readonly version: string;

  getDefaultRules(format: string, profileType?: RuleProfileType, overrides?: Record<string, any>): Record<string, any>;

  validateMatchSetup(ctx: MatchEngineContext): RuleValidationResult;
  validateTeamRoster(roster: LineupPlayerInput[], rules: Record<string, any>): RuleValidationResult;
  validateStartingLineup(lineup: LineupPlayerInput[], rules: Record<string, any>, teamName: string): RuleValidationResult;
  validatePlayerEligibility(player: LineupPlayerInput, state: any, rules: Record<string, any>): RuleValidationResult;
  validateMatchStart(ctx: MatchEngineContext): RuleValidationResult;
  validateScoringAction(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult;
  applyScoringAction(ctx: MatchEngineContext, events: MatchEngineContext['events'], targetStatus: string): ComputedEngineOutput;
  validatePlayerReplacement(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult;
  validatePeriodTransition(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult;
  validateMatchCompletion(ctx: MatchEngineContext): RuleValidationResult;
  calculateScorecard(ctx: MatchEngineContext): any;
  calculatePlayerStatistics(ctx: MatchEngineContext): Record<string, Record<string, any>>;
  calculateTeamStatistics(ctx: MatchEngineContext): { team1: Record<string, any>; team2: Record<string, any> };
  validateResult(ctx: MatchEngineContext): RuleValidationResult;
  generateMatchSummary(ctx: MatchEngineContext): string;
}

export function ok(): RuleValidationResult {
  return { valid: true };
}

export function fail(code: string, message: string, details?: Record<string, unknown>): RuleValidationResult {
  return { valid: false, code, message, details };
}

export function parseEventPayload(json: string | null | undefined): Record<string, any> {
  if (!json) return {};
  try {
    return JSON.parse(json);
  } catch {
    return {};
  }
}
