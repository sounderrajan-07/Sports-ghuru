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

export type HockeyPresetKey =
  | 'FIH_4X15'
  | 'HALVES_2X35'
  | 'YOUTH_9V9'
  | 'YOUTH_7V7'
  | 'INDOOR_6V6'
  | 'CHENNAI_LOCAL'
  | 'CUSTOM';

export interface HockeyPresetConfig {
  key: Exclude<HockeyPresetKey, 'CUSTOM'>;
  label: string;
  description: string;
  playersPerSide: number;
  maxSquadSize: number;
  periodsCount: number;
  periodMinutes: number;
  shortBreakMinutes: number;
  halfTimeMinutes: number;
  greenCardMinutes: number;
  yellowCardMinMinutes: number;
  referralsPerTeam: number;
  shootoutTakers: number;
  shootoutSeconds: number;
  clockStopsAtPC: boolean;
  isIndoor: boolean;
}

export const HOCKEY_PRESETS: Record<Exclude<HockeyPresetKey, 'CUSTOM'>, HockeyPresetConfig> = {
  FIH_4X15: {
    key: 'FIH_4X15',
    label: 'FIH 4×15 (International)',
    description: '11v11, 4 quarters × 15m, 2m Q1/Q3 break, 10m HT, Green 2m / Yellow ≥5m, 1 referral, 8s shoot-out.',
    playersPerSide: 11,
    maxSquadSize: 18,
    periodsCount: 4,
    periodMinutes: 15,
    shortBreakMinutes: 2,
    halfTimeMinutes: 10,
    greenCardMinutes: 2,
    yellowCardMinMinutes: 5,
    referralsPerTeam: 1,
    shootoutTakers: 5,
    shootoutSeconds: 8,
    clockStopsAtPC: true,
    isIndoor: false,
  },
  HALVES_2X35: {
    key: 'HALVES_2X35',
    label: 'Traditional 2×35 Halves',
    description: '11v11, 2 halves × 35m, 10m HT, standard cards and shoot-out.',
    playersPerSide: 11,
    maxSquadSize: 18,
    periodsCount: 2,
    periodMinutes: 35,
    shortBreakMinutes: 0,
    halfTimeMinutes: 10,
    greenCardMinutes: 2,
    yellowCardMinMinutes: 5,
    referralsPerTeam: 1,
    shootoutTakers: 5,
    shootoutSeconds: 8,
    clockStopsAtPC: false,
    isIndoor: false,
  },
  YOUTH_9V9: {
    key: 'YOUTH_9V9',
    label: 'Youth 9v9',
    description: '9v9, 4 quarters × 12m, smaller pitch note, rolling subs.',
    playersPerSide: 9,
    maxSquadSize: 16,
    periodsCount: 4,
    periodMinutes: 12,
    shortBreakMinutes: 2,
    halfTimeMinutes: 8,
    greenCardMinutes: 2,
    yellowCardMinMinutes: 5,
    referralsPerTeam: 0,
    shootoutTakers: 5,
    shootoutSeconds: 8,
    clockStopsAtPC: false,
    isIndoor: false,
  },
  YOUTH_7V7: {
    key: 'YOUTH_7V7',
    label: 'Youth 7v7',
    description: '7v7, 4 quarters × 10m, developmental format.',
    playersPerSide: 7,
    maxSquadSize: 14,
    periodsCount: 4,
    periodMinutes: 10,
    shortBreakMinutes: 2,
    halfTimeMinutes: 6,
    greenCardMinutes: 2,
    yellowCardMinMinutes: 5,
    referralsPerTeam: 0,
    shootoutTakers: 3,
    shootoutSeconds: 8,
    clockStopsAtPC: false,
    isIndoor: false,
  },
  INDOOR_6V6: {
    key: 'INDOOR_6V6',
    label: 'Indoor Hockey 6v6',
    description: '6v6 with sideboards, 4×10m quarters, Green 1m / Yellow ≥2m, push only (no hitting).',
    playersPerSide: 6,
    maxSquadSize: 12,
    periodsCount: 4,
    periodMinutes: 10,
    shortBreakMinutes: 2,
    halfTimeMinutes: 5,
    greenCardMinutes: 1,
    yellowCardMinMinutes: 2,
    referralsPerTeam: 0,
    shootoutTakers: 3,
    shootoutSeconds: 8,
    clockStopsAtPC: true,
    isIndoor: true,
  },
  CHENNAI_LOCAL: {
    key: 'CHENNAI_LOCAL',
    label: 'Chennai Local Custom',
    description: '11v11, 4×15m running clock (no PC clock-stop), open local tuning.',
    playersPerSide: 11,
    maxSquadSize: 18,
    periodsCount: 4,
    periodMinutes: 15,
    shortBreakMinutes: 2,
    halfTimeMinutes: 10,
    greenCardMinutes: 2,
    yellowCardMinMinutes: 5,
    referralsPerTeam: 0,
    shootoutTakers: 5,
    shootoutSeconds: 8,
    clockStopsAtPC: false,
    isIndoor: false,
  },
};

export const HOCKEY_OFFENCE_REASONS = [
  'FOOT_BODY',
  'BACK_STICK',
  'OBSTRUCTION',
  'TACKLE_FROM_BEHIND',
  'DANGEROUS_PLAY',
  'RAISED_BALL',
  'PC_BREAK_EARLY',
  'TIME_WASTING',
  'DISSENT',
] as const;

export class HockeyRuleEngine implements SportRuleEngine {
  readonly sport = 'Hockey';
  readonly version = '3.0.0';

  getDefaultRules(
    _format: string,
    profileType: RuleProfileType = 'OFFICIAL',
    overrides: Record<string, any> = {}
  ): Record<string, any> {
    const requestedKey = String(overrides.presetKey || '').toUpperCase() as HockeyPresetKey;
    const presetKey: Exclude<HockeyPresetKey, 'CUSTOM'> =
      requestedKey && requestedKey !== 'CUSTOM' && requestedKey in HOCKEY_PRESETS
        ? requestedKey
        : 'FIH_4X15';
    const p = HOCKEY_PRESETS[presetKey];
    return {
      profileType,
      presetKey,
      playersPerSide: p.playersPerSide,
      maxSquadSize: p.maxSquadSize,
      periodsCount: p.periodsCount,
      periodMinutes: p.periodMinutes,
      shortBreakMinutes: p.shortBreakMinutes,
      halfTimeMinutes: p.halfTimeMinutes,
      greenCardMinutes: p.greenCardMinutes,
      yellowCardMinMinutes: p.yellowCardMinMinutes,
      referralsPerTeam: p.referralsPerTeam,
      shootoutTakers: p.shootoutTakers,
      shootoutSeconds: p.shootoutSeconds,
      clockStopsAtPC: p.clockStopsAtPC,
      isIndoor: p.isIndoor,
      carryOverCards: true,
      requireCaptain: true,
      tossChoice: overrides.tossChoice || 'CENTRE_PASS',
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

  validateTeamRoster(roster: LineupPlayerInput[], rules: Record<string, any>): RuleValidationResult {
    const maxSquad = Number(rules.maxSquadSize) || 18;
    if (roster.length > maxSquad) {
      return fail('SQUAD_EXCEEDED', `Hockey squad cannot exceed ${maxSquad} players.`);
    }
    return validateRosterCommon(roster, 'Team', {
      minStarting: Number(rules.playersPerSide) || 11,
    });
  }

  validateStartingLineup(lineup: LineupPlayerInput[], rules: Record<string, any>, teamName: string): RuleValidationResult {
    const count = Number(rules.playersPerSide) || 11;
    return validateRosterCommon(lineup, teamName, {
      minStarting: count,
      maxStarting: count,
      requireCaptain: Boolean(rules.requireCaptain),
    });
  }

  validatePlayerEligibility(player: LineupPlayerInput): RuleValidationResult {
    if (player.eligibilityStatus && player.eligibilityStatus !== 'ELIGIBLE') {
      return fail('INELIGIBLE_PLAYER', `${player.playerName} is ${player.eligibilityStatus}.`);
    }
    return ok();
  }

  validateMatchSetup(ctx: MatchEngineContext): RuleValidationResult {
    if (ctx.team1Name.trim().toLowerCase() === ctx.team2Name.trim().toLowerCase()) {
      return fail('SAME_TEAMS', 'Competing teams must be different.');
    }
    const rules = this.getRules(ctx);
    if (ctx.team1Lineup.length > 0) {
      const r1 = this.validateStartingLineup(ctx.team1Lineup, rules, ctx.team1Name);
      if (!r1.valid) return r1;
    }
    if (ctx.team2Lineup.length > 0) {
      const r2 = this.validateStartingLineup(ctx.team2Lineup, rules, ctx.team2Name);
      if (!r2.valid) return r2;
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

    if (st.matchWinner && !['SHOOTOUT_GOAL', 'SHOOTOUT_MISS'].includes(event.eventType)) {
      return fail('MATCH_DECIDED', `Hockey match already concluded (${st.matchWinner}).`);
    }

    if (event.eventType === 'END_PERIOD' || event.eventType === 'NEXT_PERIOD') {
      if (st.pcActive || st.psActive) {
        return fail(
          'PROLONGED_TIME_ACTIVE',
          'Quarter/half is prolonged while a Penalty Corner or Penalty Stroke sequence is active — complete it first.'
        );
      }
      return ok();
    }

    if (['GOAL', 'FIELD_GOAL', 'PC_GOAL', 'PENALTY_STROKE_GOAL'].includes(event.eventType)) {
      if (p.outsideCircle && !p.circleTouch) {
        return fail(
          'GOAL_OUTSIDE_CIRCLE',
          'FIH Rule: A goal is only valid if played by an attacker inside the shooting circle.'
        );
      }
      return ok();
    }

    if (event.eventType === 'CARD') {
      const card = String(p.cardType || 'GREEN').toUpperCase();
      if (card === 'YELLOW') {
        const minYellow = Number(rules.yellowCardMinMinutes ?? 5);
        const dur = p.durationMinutes != null ? Number(p.durationMinutes) : minYellow;
        if (dur < minYellow) {
          return fail(
            'INVALID_YELLOW_DURATION',
            `Yellow card suspension must be at least ${minYellow} minutes in this preset.`
          );
        }
      }
      return ok();
    }

    if (event.eventType === 'SUBSTITUTION') {
      if (st.pcActive && !p.isInjuryOrGK) {
        return fail(
          'SUB_BLOCKED_DURING_PC',
          'Substitutions are blocked during a Penalty Corner setup (except injured GK/defender).'
        );
      }
      const isT1 = event.teamName === ctx.team1Name;
      const side = isT1 ? st.team1 : st.team2;
      const playerOut = event.actorName || p.playerOut;
      const playerIn = event.secondaryActorName || p.playerIn;
      if (playerOut && side.suspended.includes(playerOut)) {
        return fail('PLAYER_SUSPENDED', `${playerOut} is currently suspended and cannot be substituted.`);
      }
      if (playerOut && side.sentOff.includes(playerOut)) {
        return fail('PLAYER_SENT_OFF', `${playerOut} received a Red card and cannot be replaced.`);
      }
      if (playerIn && side.sentOff.includes(playerIn)) {
        return fail('PLAYER_SENT_OFF', `${playerIn} is Red-carded and cannot re-enter.`);
      }
      if (playerIn && side.suspended.includes(playerIn)) {
        return fail('PLAYER_SUSPENDED', `${playerIn} is still serving a suspension — release after clock expires.`);
      }
      if (!playerOut && side.activeCount >= Number(rules.playersPerSide || 11)) {
        return fail('MAX_PLAYERS_EXCEEDED', `Team already has ${side.activeCount}/${rules.playersPerSide || 11} players on the pitch.`);
      }
      return ok();
    }

    if (event.eventType === 'REFERRAL') {
      const maxRef = Number(rules.referralsPerTeam ?? 1);
      if (maxRef <= 0) return fail('REFERRALS_DISABLED', 'Video referrals are disabled for this preset.');
      const left = event.teamName === ctx.team1Name ? st.team1.referralsLeft : st.team2.referralsLeft;
      if (left <= 0) return fail('NO_REFERRALS_LEFT', `${event.teamName} has no video referrals remaining.`);
      return ok();
    }

    if (event.eventType === 'RELEASE_SUSPENSION') {
      const side = event.teamName === ctx.team1Name ? st.team1 : st.team2;
      const player = event.actorName || p.playerName;
      if (player && side.sentOff.includes(player)) {
        return fail('RED_CARD_NO_RELEASE', `${player} was Red-carded and cannot return.`);
      }
      return ok();
    }

    return ok();
  }

  validatePlayerReplacement(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    return this.validateScoringAction(ctx, { ...event, eventType: 'SUBSTITUTION' });
  }

  validatePeriodTransition(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    return this.validateScoringAction(ctx, { ...event, eventType: 'NEXT_PERIOD' });
  }

  validateMatchCompletion(ctx: MatchEngineContext): RuleValidationResult {
    const st = this.applyScoringAction(ctx, ctx.events, ctx.status).state;
    if (st.pcActive || st.psActive) {
      return fail('PROLONGED_TIME_ACTIVE', 'Complete the active Penalty Corner/Stroke before finalizing the match.');
    }
    return ok();
  }

  applyScoringAction(
    ctx: MatchEngineContext,
    events: MatchEngineContext['events'],
    targetStatus: string
  ): ComputedEngineOutput {
    const rules = this.getRules(ctx);
    const playersPerSide = Number(rules.playersPerSide || 11);
    const periodsCount = Number(rules.periodsCount || 4);
    const maxReferrals = Number(rules.referralsPerTeam ?? 1);
    const shootoutTakers = Number(rules.shootoutTakers ?? 5);
    const activeEvents = events.filter((e) => !e.isReverted).sort((a, b) => a.sequenceNo - b.sequenceNo);

    const t1Start = ctx.team1Lineup.filter((p) => p.lineupStatus !== 'SUBSTITUTE').map((p) => p.playerName);
    const t2Start = ctx.team2Lineup.filter((p) => p.lineupStatus !== 'SUBSTITUTE').map((p) => p.playerName);

    const makeSide = (lineup: string[]) => ({
      goals: 0,
      onField: lineup.length > 0 ? [...lineup] : [],
      activeCount: lineup.length > 0 ? lineup.length : playersPerSide,
      suspended: [] as string[],
      sentOff: [] as string[],
      referralsLeft: maxReferrals,
      pcAwarded: 0,
      pcConverted: 0,
      pcSaved: 0,
      periodGoals: Array.from({ length: periodsCount }, () => 0),
    });

    const team1 = makeSide(t1Start);
    const team2 = makeSide(t2Start);
    let currentPeriod = 1;
    let pcActive = false;
    let pcTeam: string | null = null;
    let psActive = false;
    let psTeam: string | null = null;
    let matchWinner: string | null = null;
    let terminationReason: string | null = null;

    const cards: Array<{ teamName: string; playerName: string; card: 'GREEN' | 'YELLOW' | 'RED'; durationMinutes: number; reason: string; period: number; carryOver: boolean }> = [];
    const referrals: Array<{ teamName: string; decision: string; outcome: 'SUCCESSFUL' | 'UNSUCCESSFUL'; period: number }> = [];
    const shootout: {
      active: boolean;
      t1Score: number;
      t2Score: number;
      t1Taken: number;
      t2Taken: number;
      winner: string | null;
      attempts: Array<{ teamName: string; taker: string; scored: boolean; strokeUpgrade?: boolean }>;
    } = { active: false, t1Score: 0, t2Score: 0, t1Taken: 0, t2Taken: 0, winner: null, attempts: [] };

    const playerStats: Record<string, Record<string, any>> = {};
    const ensureP = (name?: string | null) => {
      if (!name) return null;
      if (!playerStats[name]) {
        playerStats[name] = {
          goals: 0,
          fieldGoals: 0,
          pcGoals: 0,
          strokeGoals: 0,
          assists: 0,
          saves: 0,
          greenCards: 0,
          yellowCards: 0,
          redCards: 0,
          shootoutGoals: 0,
        };
      }
      return playerStats[name];
    };

    const checkShootoutWinner = () => {
      const { t1Score, t2Score, t1Taken, t2Taken } = shootout;
      if (t1Taken <= shootoutTakers && t2Taken <= shootoutTakers) {
        const t1Rem = shootoutTakers - t1Taken;
        const t2Rem = shootoutTakers - t2Taken;
        if (t1Score > t2Score + t2Rem) shootout.winner = ctx.team1Name;
        else if (t2Score > t1Score + t1Rem) shootout.winner = ctx.team2Name;
      } else if (t1Taken === t2Taken && t1Score !== t2Score) {
        shootout.winner = t1Score > t2Score ? ctx.team1Name : ctx.team2Name;
      }
      if (shootout.winner) {
        matchWinner = shootout.winner;
        terminationReason = 'SHOOTOUT';
      }
    };

    for (const ev of activeEvents) {
      const p = parseEventPayload(ev.payloadJson);
      const isT1 = ev.teamName === ctx.team1Name;
      const side = isT1 ? team1 : team2;
      const oppSide = isT1 ? team2 : team1;

      if (ev.eventType === 'FORFEIT' || ev.eventType === 'ABANDON') {
        matchWinner = isT1 ? ctx.team2Name : ctx.team1Name;
        terminationReason = ev.eventType;
        break;
      }

      if (ev.eventType === 'NEXT_PERIOD' || ev.eventType === 'END_PERIOD') {
        if (currentPeriod < periodsCount) currentPeriod += 1;
        continue;
      }

      if (ev.eventType === 'PC_AWARDED' || ev.eventType === 'PENALTY_CORNER') {
        side.pcAwarded += 1;
        pcActive = true;
        pcTeam = ev.teamName || ctx.team1Name;
        continue;
      }
      if (ev.eventType === 'PC_SAVED') {
        side.pcSaved += 1;
        pcActive = false;
        pcTeam = null;
        const gk = ensureP(ev.actorName);
        if (gk) gk.saves += 1;
        continue;
      }
      if (ev.eventType === 'PC_MISSED' || ev.eventType === 'PC_END') {
        pcActive = false;
        pcTeam = null;
        continue;
      }
      if (ev.eventType === 'PS_AWARDED' || ev.eventType === 'PENALTY_STROKE') {
        pcActive = false;
        psActive = true;
        psTeam = ev.teamName || ctx.team1Name;
        continue;
      }
      if (ev.eventType === 'PS_SAVED' || ev.eventType === 'PS_MISSED') {
        psActive = false;
        psTeam = null;
        if (ev.eventType === 'PS_SAVED') {
          const gk = ensureP(ev.actorName);
          if (gk) gk.saves += 1;
        }
        continue;
      }

      if (['GOAL', 'FIELD_GOAL', 'PC_GOAL', 'PENALTY_STROKE_GOAL', 'OWN_GOAL'].includes(ev.eventType)) {
        const creditSide = ev.eventType === 'OWN_GOAL' ? oppSide : side;
        creditSide.goals += 1;
        if (creditSide.periodGoals[currentPeriod - 1] != null) {
          creditSide.periodGoals[currentPeriod - 1] += 1;
        }
        if (ev.eventType === 'PC_GOAL' || p.goalType === 'PC_GOAL') {
          side.pcConverted += 1;
          pcActive = false;
          pcTeam = null;
        }
        if (ev.eventType === 'PENALTY_STROKE_GOAL' || p.goalType === 'PENALTY_STROKE_GOAL') {
          psActive = false;
          psTeam = null;
        }
        if (ev.eventType !== 'OWN_GOAL') {
          const sc = ensureP(ev.actorName);
          if (sc) {
            sc.goals += 1;
            if (ev.eventType === 'PC_GOAL' || p.goalType === 'PC_GOAL') sc.pcGoals += 1;
            else if (ev.eventType === 'PENALTY_STROKE_GOAL' || p.goalType === 'PENALTY_STROKE_GOAL') sc.strokeGoals += 1;
            else sc.fieldGoals += 1;
          }
          if (ev.secondaryActorName) {
            const as = ensureP(ev.secondaryActorName);
            if (as) as.assists += 1;
          }
        }
        continue;
      }

      if (ev.eventType === 'CARD') {
        const cardType = String(p.cardType || 'GREEN').toUpperCase() as 'GREEN' | 'YELLOW' | 'RED';
        const player = ev.actorName || ev.teamName || '';
        const dur = cardType === 'GREEN'
          ? Number(rules.greenCardMinutes ?? 2)
          : cardType === 'YELLOW'
          ? Math.max(Number(rules.yellowCardMinMinutes ?? 5), Number(p.durationMinutes ?? rules.yellowCardMinMinutes ?? 5))
          : 0;
        const carryOver = cardType === 'RED' && Boolean(rules.carryOverCards);
        cards.push({
          teamName: ev.teamName || ctx.team1Name,
          playerName: player,
          card: cardType,
          durationMinutes: dur,
          reason: String(p.reason || cardType),
          period: currentPeriod,
          carryOver,
        });
        const ps = ensureP(player);
        if (ps) {
          if (cardType === 'GREEN') ps.greenCards += 1;
          else if (cardType === 'YELLOW') ps.yellowCards += 1;
          else ps.redCards += 1;
        }
        if (cardType === 'RED') {
          if (!side.sentOff.includes(player)) side.sentOff.push(player);
          side.suspended = side.suspended.filter((n) => n !== player);
          side.onField = side.onField.filter((n) => n !== player);
          side.activeCount = Math.max(0, side.activeCount - 1);
        } else {
          if (!side.suspended.includes(player)) {
            side.suspended.push(player);
            side.onField = side.onField.filter((n) => n !== player);
            side.activeCount = Math.max(0, side.activeCount - 1);
          }
        }
        continue;
      }

      if (ev.eventType === 'RELEASE_SUSPENSION') {
        const player = ev.actorName || p.playerName || '';
        if (side.suspended.includes(player)) {
          side.suspended = side.suspended.filter((n) => n !== player);
          side.onField.push(player);
          side.activeCount = Math.min(playersPerSide, side.activeCount + 1);
        }
        continue;
      }

      if (ev.eventType === 'SUBSTITUTION') {
        const pOut = ev.actorName || p.playerOut;
        const pIn = ev.secondaryActorName || p.playerIn;
        if (pOut) side.onField = side.onField.filter((n) => n !== pOut);
        if (pIn && !side.onField.includes(pIn)) side.onField.push(pIn);
        continue;
      }

      if (ev.eventType === 'REFERRAL') {
        const outcome = String(p.outcome || 'UNSUCCESSFUL').toUpperCase() as 'SUCCESSFUL' | 'UNSUCCESSFUL';
        referrals.push({
          teamName: ev.teamName || ctx.team1Name,
          decision: String(p.decision || 'GOAL_CHECK'),
          outcome,
          period: currentPeriod,
        });
        if (outcome === 'UNSUCCESSFUL') {
          side.referralsLeft = Math.max(0, side.referralsLeft - 1);
        }
        continue;
      }

      if (ev.eventType === 'SHOOTOUT_GOAL' || ev.eventType === 'SHOOTOUT_MISS') {
        shootout.active = true;
        const scored = ev.eventType === 'SHOOTOUT_GOAL';
        shootout.attempts.push({
          teamName: ev.teamName || ctx.team1Name,
          taker: ev.actorName || ev.teamName || '',
          scored,
          strokeUpgrade: Boolean(p.strokeUpgrade),
        });
        if (isT1) {
          shootout.t1Taken += 1;
          if (scored) shootout.t1Score += 1;
        } else {
          shootout.t2Taken += 1;
          if (scored) shootout.t2Score += 1;
        }
        if (scored) {
          const ps = ensureP(ev.actorName);
          if (ps) ps.shootoutGoals += 1;
        }
        checkShootoutWinner();
      }
    }

    const pcPct = (s: typeof team1) => (s.pcAwarded > 0 ? Math.round((s.pcConverted / s.pcAwarded) * 100) : 0);
    const finalWinner =
      matchWinner ||
      (targetStatus === 'COMPLETED'
        ? team1.goals > team2.goals
          ? ctx.team1Name
          : team2.goals > team1.goals
          ? ctx.team2Name
          : null
        : null);

    const soStr = shootout.active ? ` (${shootout.t1Score}-${shootout.t2Score} SO)` : '';
    const resultSummary = finalWinner
      ? `${finalWinner} won ${team1.goals}-${team2.goals}${soStr}${terminationReason && terminationReason !== 'SHOOTOUT' ? ` (${terminationReason})` : ''}`
      : `Q${currentPeriod}: ${ctx.team1Name} ${team1.goals} – ${team2.goals} ${ctx.team2Name}${soStr}`;

    // Milestones
    const milestones: Array<{ code: string; label: string; teamName: string; detail: string }> = [];
    for (const [name, st] of Object.entries(playerStats)) {
      if ((st.goals || 0) >= 3) {
        milestones.push({ code: 'HATTRICK', label: 'Hat-trick', teamName: name, detail: `${st.goals} goals` });
      }
    }
    if (finalWinner && team2.goals === 0) {
      milestones.push({ code: 'CLEAN_SHEET', label: 'Clean Sheet', teamName: ctx.team1Name, detail: `${team1.goals}-0` });
    }
    if (finalWinner && team1.goals === 0) {
      milestones.push({ code: 'CLEAN_SHEET', label: 'Clean Sheet', teamName: ctx.team2Name, detail: `${team2.goals}-0` });
    }
    if (shootout.winner) {
      milestones.push({ code: 'SHOOTOUT_HERO', label: 'Shoot-out Hero', teamName: shootout.winner, detail: `${shootout.t1Score}-${shootout.t2Score} SO` });
    }

    return {
      team1ScoreDisplay: `${team1.goals}${shootout.active ? ` (${shootout.t1Score} SO)` : ''}`,
      team2ScoreDisplay: `${team2.goals}${shootout.active ? ` (${shootout.t2Score} SO)` : ''}`,
      winnerName: finalWinner,
      resultSummary,
      playerStats,
      teamStats: {
        team1: { ...team1, pcConversionPct: pcPct(team1) },
        team2: { ...team2, pcConversionPct: pcPct(team2) },
      },
      state: {
        sport: 'Hockey',
        presetKey: rules.presetKey,
        playersPerSide,
        periodsCount,
        currentPeriod,
        pcActive,
        pcTeam,
        psActive,
        psTeam,
        prolongedTime: pcActive || psActive,
        team1: { ...team1, pcConversionPct: pcPct(team1) },
        team2: { ...team2, pcConversionPct: pcPct(team2) },
        cards,
        referrals,
        shootout,
        milestones,
        matchWinner: finalWinner,
        terminationReason,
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

  validateResult(ctx: MatchEngineContext): RuleValidationResult {
    return this.validateMatchCompletion(ctx);
  }

  generateMatchSummary(ctx: MatchEngineContext): string {
    return this.applyScoringAction(ctx, ctx.events, ctx.status).resultSummary || `${ctx.team1Name} vs ${ctx.team2Name}`;
  }
}

// ---------- Phase 6 Pure Helpers: FIH Standings & Carry-Over Suspensions ----------

export interface HockeyStandingRow {
  teamName: string;
  points: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  headToHeadPoints?: Record<string, number>;
}

export function sortHockeyStandings(rows: HockeyStandingRow[]): HockeyStandingRow[] {
  return [...rows].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.won !== a.won) return b.won - a.won;
    const gdA = a.gf - a.ga;
    const gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    if (b.gf !== a.gf) return b.gf - a.gf;
    const h2hA = a.headToHeadPoints?.[b.teamName] ?? 0;
    const h2hB = b.headToHeadPoints?.[a.teamName] ?? 0;
    if (h2hB !== h2hA) return h2hB - h2hA;
    return a.teamName.localeCompare(b.teamName);
  });
}

export function computeHockeyCarryOverSuspensions(
  cards: Array<{ teamName: string; playerName: string; card: string; carryOver?: boolean }>
) {
  return cards.filter((c) => c.card === 'RED' && c.carryOver !== false);
}
