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

export type VolleyballPresetKey =
  | 'FIVB_INDOOR_6V6'
  | 'BEST_OF_3_INDOOR'
  | 'YOUTH_SCHOOL'
  | 'FIVB_BEACH_2V2'
  | 'CHENNAI_LOCAL';

export const VOLLEYBALL_PRESETS: Record<VolleyballPresetKey, Record<string, any>> = {
  FIVB_INDOOR_6V6: {
    presetKey: 'FIVB_INDOOR_6V6',
    label: 'FIVB Indoor 6v6',
    playersOnCourt: 6,
    maxSquadSize: 14,
    maxLiberos: 2,
    bestOfSets: 5,
    pointsPerSet: 25,
    decidingSetPoints: 15,
    minWinMargin: 2,
    maxSubsPerSet: 6,
    allowRollingSubs: false,
    allowLibero: true,
    timeoutsPerSet: 2,
    timeoutSeconds: 30,
    serveClockSeconds: 8,
    challengesPerSet: 2,
    switchEndsDecidingAt: 8,
    isBeach: false,
    requireCaptain: true,
    requireViceCaptain: false,
    leaguePointsMode: 'FIVB_3_2_1_0',
  },
  BEST_OF_3_INDOOR: {
    presetKey: 'BEST_OF_3_INDOOR',
    label: 'Best of 3 Indoor',
    playersOnCourt: 6,
    maxSquadSize: 12,
    maxLiberos: 2,
    bestOfSets: 3,
    pointsPerSet: 25,
    decidingSetPoints: 15,
    minWinMargin: 2,
    maxSubsPerSet: 6,
    allowRollingSubs: false,
    allowLibero: true,
    timeoutsPerSet: 2,
    timeoutSeconds: 30,
    serveClockSeconds: 8,
    challengesPerSet: 2,
    switchEndsDecidingAt: 8,
    isBeach: false,
    requireCaptain: true,
    requireViceCaptain: false,
    leaguePointsMode: 'FIVB_3_2_1_0',
  },
  YOUTH_SCHOOL: {
    presetKey: 'YOUTH_SCHOOL',
    label: 'Youth / School 6v6',
    playersOnCourt: 6,
    maxSquadSize: 12,
    maxLiberos: 2,
    bestOfSets: 3,
    pointsPerSet: 25,
    decidingSetPoints: 15,
    minWinMargin: 2,
    maxSubsPerSet: 12,
    allowRollingSubs: true,
    allowLibero: true,
    timeoutsPerSet: 2,
    timeoutSeconds: 30,
    serveClockSeconds: 8,
    challengesPerSet: 0,
    switchEndsDecidingAt: 8,
    isBeach: false,
    requireCaptain: true,
    requireViceCaptain: false,
    leaguePointsMode: 'FIVB_3_2_1_0',
  },
  FIVB_BEACH_2V2: {
    presetKey: 'FIVB_BEACH_2V2',
    label: 'FIVB Beach 2v2',
    playersOnCourt: 2,
    maxSquadSize: 2,
    maxLiberos: 0,
    bestOfSets: 3,
    pointsPerSet: 21,
    decidingSetPoints: 15,
    minWinMargin: 2,
    maxSubsPerSet: 0,
    allowRollingSubs: false,
    allowLibero: false,
    timeoutsPerSet: 1,
    timeoutSeconds: 30,
    serveClockSeconds: 5,
    challengesPerSet: 1,
    beachSwitchStd: 7,
    beachSwitchDeciding: 5,
    beachTechTimeoutAt: 21,
    isBeach: true,
    requireCaptain: true,
    requireViceCaptain: false,
    leaguePointsMode: 'FIVB_3_2_1_0',
  },
  CHENNAI_LOCAL: {
    presetKey: 'CHENNAI_LOCAL',
    label: 'Chennai Local Custom',
    playersOnCourt: 6,
    maxSquadSize: 12,
    maxLiberos: 1,
    bestOfSets: 3,
    pointsPerSet: 25,
    decidingSetPoints: 15,
    minWinMargin: 2,
    maxSubsPerSet: 12,
    allowRollingSubs: true,
    allowLibero: true,
    timeoutsPerSet: 2,
    timeoutSeconds: 30,
    serveClockSeconds: 8,
    challengesPerSet: 0,
    switchEndsDecidingAt: 8,
    isBeach: false,
    requireCaptain: true,
    requireViceCaptain: false,
    leaguePointsMode: 'FIVB_3_2_1_0',
  },
};

export function resolveVolleyballPreset(format?: string): Record<string, any> {
  const f = String(format || '').toUpperCase();
  if (f.includes('BEACH') || f.includes('2V2')) return { ...VOLLEYBALL_PRESETS.FIVB_BEACH_2V2 };
  if (f.includes('YOUTH') || f.includes('SCHOOL')) return { ...VOLLEYBALL_PRESETS.YOUTH_SCHOOL };
  if (f.includes('LOCAL') || f.includes('CUSTOM')) return { ...VOLLEYBALL_PRESETS.CHENNAI_LOCAL };
  if (f.includes('BEST OF 3') || f.includes('BO3')) return { ...VOLLEYBALL_PRESETS.BEST_OF_3_INDOOR };
  return { ...VOLLEYBALL_PRESETS.FIVB_INDOOR_6V6 };
}

/**
 * Pure FIVB match-points calculator:
 * Bo5: 3-0/3-1 win = 3, 3-2 win = 2, 2-3 loss = 1, other loss = 0.
 * Bo3: 2-0 win = 3, 2-1 win = 2, 1-2 loss = 1, 0-2 loss = 0.
 */
export function computeVolleyballMatchPoints(
  setsWon: number,
  setsLost: number,
  bestOfSets = 5
): number {
  const toWin = Math.ceil(bestOfSets / 2);
  if (setsWon >= toWin) {
    return setsLost === toWin - 1 ? 2 : 3;
  }
  return setsWon === toWin - 1 ? 1 : 0;
}

/**
 * Pure FIVB standings tie-break sorter:
 * Wins -> Match Points -> Set Quotient -> Points Quotient -> Head-to-Head -> Name.
 */
export function sortVolleyballStandings<
  T extends {
    teamName: string;
    won: number;
    points: number;
    setsWon?: number;
    setsLost?: number;
    pointsFor?: number;
    pointsAgainst?: number;
    headToHeadPts?: number;
  }
>(rows: T[]): T[] {
  const q = (num = 0, den = 0) => (den === 0 ? (num > 0 ? 9999 : 0) : num / den);
  return [...rows].sort((a, b) => {
    if (b.won !== a.won) return b.won - a.won;
    if (b.points !== a.points) return b.points - a.points;
    const sqDiff = q(b.setsWon, b.setsLost) - q(a.setsWon, a.setsLost);
    if (Math.abs(sqDiff) > 0.0001) return sqDiff;
    const pqDiff = q(b.pointsFor, b.pointsAgainst) - q(a.pointsFor, a.pointsAgainst);
    if (Math.abs(pqDiff) > 0.0001) return pqDiff;
    if ((b.headToHeadPts ?? 0) !== (a.headToHeadPts ?? 0)) return (b.headToHeadPts ?? 0) - (a.headToHeadPts ?? 0);
    return a.teamName.localeCompare(b.teamName);
  });
}

export class VolleyballRuleEngine implements SportRuleEngine {
  readonly sport = 'Volleyball';
  readonly version = '3.0.0';

  getDefaultRules(
    format: string,
    profileType: RuleProfileType = 'OFFICIAL',
    overrides: Record<string, any> = {}
  ): Record<string, any> {
    const preset = resolveVolleyballPreset(format);
    return {
      ...preset,
      profileType,
      ...overrides,
    };
  }

  private getRules(ctx: MatchEngineContext): Record<string, any> {
    return Object.keys(ctx.ruleSnapshot || {}).length
      ? { ...resolveVolleyballPreset(ctx.format), ...ctx.ruleSnapshot }
      : this.getDefaultRules(ctx.format, ctx.ruleProfileType, ctx.rulesConfig);
  }

  validateTeamRoster(roster: LineupPlayerInput[], rules: Record<string, any>): RuleValidationResult {
    return validateRosterCommon(roster, 'Team', {
      requireCaptain: Boolean(rules.requireCaptain),
      minStarting: Number(rules.playersOnCourt ?? 6),
    });
  }

  validateStartingLineup(lineup: LineupPlayerInput[], rules: Record<string, any>, teamName: string): RuleValidationResult {
    const count = Number(rules.playersOnCourt ?? 6);
    return validateRosterCommon(lineup, teamName, {
      requireCaptain: rules.requireCaptain !== false,
      minStarting: count,
      maxStarting: count,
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
      return fail('SAME_TEAMS', 'Teams must be different.');
    }
    if (ctx.team1Lineup.length > 0 || ctx.team2Lineup.length > 0) {
      const r1 = this.validateStartingLineup(ctx.team1Lineup, this.getRules(ctx), ctx.team1Name);
      if (!r1.valid) return r1;
      const r2 = this.validateStartingLineup(ctx.team2Lineup, this.getRules(ctx), ctx.team2Name);
      if (!r2.valid) return r2;
    }
    return ok();
  }

  validateMatchStart(ctx: MatchEngineContext): RuleValidationResult {
    return this.validateMatchSetup(ctx);
  }

  validateScoringAction(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    const out = this.applyScoringAction(ctx, ctx.events, ctx.status);
    const st = out.state;
    const rules = this.getRules(ctx);
    const setsToWin = Math.ceil(Number(rules.bestOfSets ?? 5) / 2);

    if (event.eventType === 'NEXT_SET') {
      return this.validatePeriodTransition(ctx, event);
    }

    if (event.eventType === 'FORFEIT') return ok();

    if (st.team1SetsWon >= setsToWin || st.team2SetsWon >= setsToWin) {
      return fail('MATCH_DECIDED', `Match already won (${st.team1SetsWon}-${st.team2SetsWon}). Complete the match instead.`);
    }

    const activeSet = st.sets[st.sets.length - 1];
    if (activeSet.isCompleted) {
      return fail('SET_COMPLETED', `Set ${activeSet.setNumber} is already completed. Start the next set.`);
    }

    const p = event.payload || {};
    const sideKey = event.teamName === ctx.team1Name ? 'team1' : event.teamName === ctx.team2Name ? 'team2' : null;
    const lineup = sideKey === 'team1' ? ctx.team1Lineup : sideKey === 'team2' ? ctx.team2Lineup : [];
    const enforceLineup = lineup.length > 0 && sideKey !== null;

    if (sideKey && event.eventType === 'TIMEOUT') {
      const maxTo = Number(rules.timeoutsPerSet ?? 2);
      if (st[sideKey].timeoutsUsedInSet >= maxTo) {
        return fail('TIMEOUT_LIMIT_REACHED', `${event.teamName} has already used all ${maxTo} time-out(s) in Set ${activeSet.setNumber}.`);
      }
      return ok();
    }

    if (sideKey && event.eventType === 'CHALLENGE') {
      const maxCh = Number(rules.challengesPerSet ?? 2);
      if (maxCh <= 0) return fail('CHALLENGE_DISABLED', 'Video challenge is disabled for this preset.');
      if (st[sideKey].challengesLeft <= 0) {
        return fail('NO_CHALLENGES_LEFT', `${event.teamName} has no challenges remaining in Set ${activeSet.setNumber}.`);
      }
      return ok();
    }

    if (enforceLineup && sideKey) {
      const teamSt = st[sideKey];
      const rotation: string[] = teamSt.rotation;
      const subsUsed: number = teamSt.subsUsedInSet;

      if (event.eventType === 'SUBSTITUTION') {
        if (rules.isBeach) {
          return fail('SUBS_DISABLED_BEACH', 'Substitutions are not allowed in FIVB Beach 2v2.');
        }
        const off = p.playerOff || event.actorName;
        const on = p.playerOn || event.secondaryActorName;
        if (!off || !on) return fail('SUB_PLAYERS_REQUIRED', 'Exiting and entering players are required.');
        if (subsUsed >= Number(rules.maxSubsPerSet ?? 6) && !p.exceptionalInjury) {
          return fail('SET_SUB_LIMIT_REACHED', `${event.teamName} has reached the limit of ${rules.maxSubsPerSet ?? 6} substitutions in Set ${activeSet.setNumber}.`);
        }
        if (st.disqualifiedPlayers.includes(on) || st.expelledInSet.includes(on)) {
          return fail('PLAYER_SANCTIONED', `"${on}" is expelled/disqualified and cannot enter.`);
        }
        if (!rotation.includes(off)) {
          return fail('INVALID_ROTATION', `Invalid substitution: "${off}" is not in the active court rotation.`);
        }
        const isLiberoOn = lineup.some(
          (lp) => lp.playerName === on && (lp.isLibero || String(lp.role || '').toLowerCase().includes('libero'))
        );
        if (isLiberoOn) {
          return fail('INVALID_SUBSTITUTE', `"${on}" is a Libero (use LIBERO_REPLACE for Liberos).`);
        }

        if (!rules.allowRollingSubs) {
          // Strict FIVB starter re-entry rule:
          const pair = teamSt.subPairs.find((sp: any) => sp.sub === off || sp.starter === on || sp.sub === on);
          if (pair) {
            // Returning starter MUST replace the exact substitute who replaced them into the exact zone!
            if (pair.starter === on && pair.sub === off) {
              if (pair.returned) {
                return fail('SUB_ALREADY_USED', `"${on}" has already re-entered once in Set ${activeSet.setNumber}.`);
              }
              return ok();
            }
            if (pair.sub === on && pair.returned) {
              return fail('SUB_ALREADY_USED', `Substitute "${on}" cannot enter a second time in Set ${activeSet.setNumber}.`);
            }
            if (pair.starter === on && pair.sub !== off) {
              return fail('SUB_INVALID_REENTRY', `Starter "${on}" can only re-enter in place of "${pair.sub}" (original rotation spot).`);
            }
          }
          const isBenchSub = lineup.some((lp) => lp.playerName === on && lp.lineupStatus === 'SUBSTITUTE');
          if (!isBenchSub) {
            return fail('INVALID_SUBSTITUTE', `"${on}" is not an eligible substitute on the bench.`);
          }
        }
        return ok();
      }

      if (event.eventType === 'LIBERO_REPLACE') {
        if (rules.isBeach || rules.allowLibero === false) {
          return fail('LIBERO_DISABLED_BEACH', 'Libero replacements are disabled in this preset.');
        }
        if (teamSt.liberoNeedsRally) {
          return fail('LIBERO_RALLY_REQUIRED', 'A completed rally must occur between two Libero replacements for the same team.');
        }
        const off = p.playerOff || event.actorName;
        const on = p.playerOn || event.secondaryActorName;
        const posIdx = rotation.indexOf(off);
        if (posIdx === 1 || posIdx === 2 || posIdx === 3) {
          return fail('LIBERO_FRONT_ROW_ILLEGAL', `Invalid Libero replacement: "${off}" is in a front-row zone (Z${posIdx + 1}). Liberos may only replace back-row players.`);
        }
        const lib = lineup.find((lp) => lp.playerName === on && (lp.isLibero || String(lp.role || '').toLowerCase().includes('libero')));
        const returningStarter = teamSt.liberoOutPlayer && on === teamSt.liberoOutPlayer;
        if (!lib && !returningStarter) return fail('NOT_A_LIBERO', `"${on}" is not designated as Libero.`);
        return ok();
      }

      // Guard illegal Libero offensive/blocking/serving actions
      if (['ACE', 'BLOCK', 'ATTACK_KILL'].includes(event.eventType) && event.actorName) {
        const actorIsLibero = lineup.some(
          (lp) => lp.playerName === event.actorName && (lp.isLibero || String(lp.role || '').toLowerCase().includes('libero'))
        );
        if (actorIsLibero && (event.eventType === 'ACE' || event.eventType === 'BLOCK' || (event.eventType === 'ATTACK_KILL' && p.aboveNet !== false))) {
          return fail('LIBERO_ACTION_ILLEGAL', `FIVB Rule: Libero "${event.actorName}" cannot serve, block, or complete an attack above net height.`);
        }
      }

      if ((event.eventType === 'POINT' || event.eventType === 'ACE') && p.serverName) {
        const expectedServer = st.servingTeam === ctx.team1Name ? st.team1.currentServer : st.team2.currentServer;
        if (expectedServer && p.serverName !== expectedServer) {
          return fail('INVALID_SERVER_ROTATION', `Invalid rotation. Expected server is "${expectedServer}", not "${p.serverName}".`);
        }
      }
    }

    return ok();
  }

  validatePlayerReplacement(ctx: MatchEngineContext, event: ScoringEventInput): RuleValidationResult {
    return this.validateScoringAction(ctx, event);
  }

  validatePeriodTransition(ctx: MatchEngineContext, _event: ScoringEventInput): RuleValidationResult {
    const out = this.applyScoringAction(ctx, ctx.events, ctx.status);
    const st = out.state;
    const rules = this.getRules(ctx);
    const setsToWin = Math.ceil(Number(rules.bestOfSets ?? 5) / 2);
    if (st.team1SetsWon >= setsToWin || st.team2SetsWon >= setsToWin) {
      return fail('MATCH_DECIDED', 'Cannot start another set after a team has already won the match.');
    }
    const activeSet = st.sets[st.sets.length - 1];
    if (!activeSet.isCompleted) {
      return fail('SET_IN_PROGRESS', `Set ${activeSet.setNumber} (${activeSet.team1Points}-${activeSet.team2Points}) is not yet complete.`);
    }
    return ok();
  }

  validateMatchCompletion(_ctx: MatchEngineContext): RuleValidationResult {
    return ok();
  }

  applyScoringAction(
    ctx: MatchEngineContext,
    events: MatchEngineContext['events'],
    targetStatus: string
  ): ComputedEngineOutput {
    const rules = this.getRules(ctx);
    const bestOfSets = Number(rules.bestOfSets ?? 5);
    const stdTarget = Number(rules.pointsPerSet ?? 25);
    const decTarget = Number(rules.decidingSetPoints ?? 15);
    const minMargin = Number(rules.minWinMargin ?? 2);
    const isBeach = Boolean(rules.isBeach);
    const challengesPerSet = Number(rules.challengesPerSet ?? (isBeach ? 1 : 2));
    const activeEvents = events.filter((e) => !e.isReverted).sort((a, b) => a.sequenceNo - b.sequenceNo);

    const makeRot = (lineup: LineupPlayerInput[]) => {
      const starters = lineup.filter((p) => p.lineupStatus !== 'SUBSTITUTE' && p.lineupStatus !== 'INELIGIBLE').map((p) => p.playerName);
      return {
        rotation: [...starters],
        currentServer: starters[0] || null,
        subsUsedInSet: 0,
        subPairs: [] as Array<{ starter: string; sub: string; zoneIdx: number; returned: boolean }>,
        liberoNeedsRally: false,
        liberoOutPlayer: null as string | null,
        timeoutsUsedInSet: 0,
        challengesLeft: challengesPerSet,
        attackPts: 0,
        blockPts: 0,
        acePts: 0,
        oppErrors: 0,
        sideOuts: 0,
        sideOutAttempts: 0,
        rotationScoring: { Z1: 0, Z2: 0, Z3: 0, Z4: 0, Z5: 0, Z6: 0 } as Record<string, number>,
      };
    };

    const team1 = makeRot(ctx.team1Lineup);
    const team2 = makeRot(ctx.team2Lineup);
    const sets: Array<{
      setNumber: number;
      team1Points: number;
      team2Points: number;
      isCompleted: boolean;
      switchEndsDue: boolean;
      technicalTimeoutTriggered: boolean;
    }> = [
      { setNumber: 1, team1Points: 0, team2Points: 0, isCompleted: false, switchEndsDue: false, technicalTimeoutTriggered: false },
    ];
    let servingTeam = ctx.team1Name;
    let forfeitWinner: string | null = null;
    const sanctions: Array<{ teamName: string; playerName: string; sanction: string; reason: string; setNumber: number }> = [];
    const challenges: Array<{ teamName: string; checkType: string; outcome: string; setNumber: number }> = [];
    const expelledInSet: string[] = [];
    const disqualifiedPlayers: string[] = [];

    const playerStats: Record<string, Record<string, any>> = {};
    const playerSetAces: Record<string, Record<number, number>> = {};
    const playerSetBlocks: Record<string, Record<number, number>> = {};
    const ensureP = (name?: string | null) => {
      if (!name || name === ctx.team1Name || name === ctx.team2Name) return null;
      if (!playerStats[name]) {
        playerStats[name] = {
          points: 0,
          kills: 0,
          attackAttempts: 0,
          attackErrors: 0,
          hittingPct: 0,
          aces: 0,
          serviceErrors: 0,
          blocksSolo: 0,
          blocksAssist: 0,
          blocks: 0,
          digs: 0,
          assists: 0,
          receptionAttempts: 0,
          receptionErrors: 0,
          twentyPtMatch: false,
          tripleBlock: false,
          aceHatTrick: false,
          mvpScore: 0,
        };
      }
      return playerStats[name];
    };

    const awardPointToSide = (winnerSideName: string, curSet: (typeof sets)[number], isErrorPoint = false) => {
      const wIsT1 = winnerSideName === ctx.team1Name;
      const wSide = wIsT1 ? team1 : team2;
      const lSide = wIsT1 ? team2 : team1;
      if (wIsT1) curSet.team1Points += 1;
      else curSet.team2Points += 1;
      if (isErrorPoint) wSide.oppErrors += 1;

      const wasSideOut = winnerSideName !== servingTeam;
      if (wasSideOut) {
        lSide.sideOutAttempts += 0;
        wSide.sideOutAttempts += 1;
        wSide.sideOuts += 1;
        servingTeam = winnerSideName;
        if (wSide.rotation.length > 1) {
          const [first, ...rest] = wSide.rotation;
          wSide.rotation = [...rest, first];
          wSide.currentServer = wSide.rotation[0];
        }
      } else {
        const zKey = `Z1`;
        wSide.rotationScoring[zKey] = (wSide.rotationScoring[zKey] || 0) + 1;
      }

      team1.liberoNeedsRally = false;
      team2.liberoNeedsRally = false;

      const targetForSet = curSet.setNumber === bestOfSets ? decTarget : stdTarget;
      const combined = curSet.team1Points + curSet.team2Points;
      if (isBeach) {
        const swEvery = curSet.setNumber === bestOfSets ? Number(rules.beachSwitchDeciding ?? 5) : Number(rules.beachSwitchStd ?? 7);
        if (combined > 0 && combined % swEvery === 0) curSet.switchEndsDue = true;
        if (curSet.setNumber < bestOfSets && combined === Number(rules.beachTechTimeoutAt ?? 21)) {
          curSet.technicalTimeoutTriggered = true;
        }
      } else if (curSet.setNumber === bestOfSets && Math.max(curSet.team1Points, curSet.team2Points) === Number(rules.switchEndsDecidingAt ?? 8)) {
        curSet.switchEndsDue = true;
      }

      const maxScore = Math.max(curSet.team1Points, curSet.team2Points);
      const diff = Math.abs(curSet.team1Points - curSet.team2Points);
      if (maxScore >= targetForSet && diff >= minMargin) {
        curSet.isCompleted = true;
      }
    };

    for (const ev of activeEvents) {
      const p = parseEventPayload(ev.payloadJson);
      const curSet = sets[sets.length - 1];
      const isT1 = ev.teamName === ctx.team1Name;
      const isT2 = ev.teamName === ctx.team2Name;
      const side = isT1 ? team1 : isT2 ? team2 : null;
      const oppName = isT1 ? ctx.team2Name : ctx.team1Name;

      if (ev.eventType === 'FORFEIT') {
        const forfeitLoserIsT1 = isT1;
        const target = curSet.setNumber === bestOfSets ? decTarget : stdTarget;
        if (forfeitLoserIsT1) {
          curSet.team1Points = 0;
          curSet.team2Points = target;
          forfeitWinner = ctx.team2Name;
        } else {
          curSet.team1Points = target;
          curSet.team2Points = 0;
          forfeitWinner = ctx.team1Name;
        }
        curSet.isCompleted = true;
        continue;
      }

      if (ev.eventType === 'TIMEOUT' && side) {
        side.timeoutsUsedInSet += 1;
        continue;
      }

      if (ev.eventType === 'CHALLENGE' && side) {
        const outcome = String(p.outcome || 'SUCCESSFUL').toUpperCase();
        if (outcome === 'UNSUCCESSFUL') {
          side.challengesLeft = Math.max(0, side.challengesLeft - 1);
        }
        challenges.push({
          teamName: ev.teamName || '',
          checkType: String(p.checkType || 'IN_OUT').toUpperCase(),
          outcome,
          setNumber: curSet.setNumber,
        });
        continue;
      }

      if (ev.eventType === 'SANCTION') {
        const sType = String(p.sanctionType || 'YELLOW').toUpperCase();
        sanctions.push({
          teamName: ev.teamName || '',
          playerName: ev.actorName || '',
          sanction: sType,
          reason: String(p.reason || 'Misconduct / delay'),
          setNumber: curSet.setNumber,
        });
        if (sType === 'RED') {
          // Red penalty = point + service to opponents!
          awardPointToSide(oppName, curSet, true);
        } else if (sType === 'EXPULSION' && ev.actorName) {
          if (!expelledInSet.includes(ev.actorName)) expelledInSet.push(ev.actorName);
        } else if (sType === 'DISQUALIFICATION' && ev.actorName) {
          if (!disqualifiedPlayers.includes(ev.actorName)) disqualifiedPlayers.push(ev.actorName);
        }
        continue;
      }

      if (ev.eventType === 'SUBSTITUTION' && side) {
        const off = p.playerOff || ev.actorName;
        const on = p.playerOn || event.secondaryActorNameSafe(ev);
        const idx = side.rotation.indexOf(off);
        if (idx >= 0 && on) {
          side.rotation[idx] = on;
          side.currentServer = side.rotation[0] || null;
          side.subsUsedInSet += 1;
          const existingPair = side.subPairs.find((sp) => sp.starter === on && sp.sub === off);
          if (existingPair) existingPair.returned = true;
          else side.subPairs.push({ starter: off, sub: on, zoneIdx: idx, returned: false });
        }
        continue;
      }

      if (ev.eventType === 'LIBERO_REPLACE' && side) {
        const off = p.playerOff || ev.actorName;
        const on = p.playerOn || event.secondaryActorNameSafe(ev);
        const idx = side.rotation.indexOf(off);
        if (idx >= 0 && on) {
          side.rotation[idx] = on;
          side.liberoOutPlayer = side.liberoOutPlayer === on ? null : off;
          side.liberoNeedsRally = true;
        }
        continue;
      }

      if (ev.eventType === 'NEXT_SET') {
        curSet.isCompleted = true;
        sets.push({
          setNumber: sets.length + 1,
          team1Points: 0,
          team2Points: 0,
          isCompleted: false,
          switchEndsDue: false,
          technicalTimeoutTriggered: false,
        });
        team1.subsUsedInSet = 0;
        team2.subsUsedInSet = 0;
        team1.subPairs = [];
        team2.subPairs = [];
        team1.timeoutsUsedInSet = 0;
        team2.timeoutsUsedInSet = 0;
        team1.challengesLeft = challengesPerSet;
        team2.challengesLeft = challengesPerSet;
        team1.liberoNeedsRally = false;
        team2.liberoNeedsRally = false;
        expelledInSet.length = 0;
        continue;
      }

      // Non-scoring stat events
      if (ev.eventType === 'DIG' || ev.eventType === 'ASSIST' || ev.eventType === 'RECEPTION') {
        const ps = ensureP(ev.actorName);
        if (ps) {
          if (ev.eventType === 'DIG') ps.digs += 1;
          else if (ev.eventType === 'ASSIST') ps.assists += 1;
          else if (ev.eventType === 'RECEPTION') {
            ps.receptionAttempts += 1;
            if (p.error) ps.receptionErrors += 1;
          }
        }
        continue;
      }

      // Faults / Errors award +1 point to opponent
      if (
        [
          'FAULT',
          'POSITIONAL_FAULT',
          'ROTATION_FAULT',
          'NET_TOUCH',
          'DOUBLE_CONTACT',
          'FOUR_HITS',
          'ATTACK_ERROR',
          'SERVICE_ERROR',
        ].includes(ev.eventType)
      ) {
        const ps = ensureP(ev.actorName);
        if (ps) {
          if (ev.eventType === 'ATTACK_ERROR') {
            ps.attackErrors += 1;
            ps.attackAttempts += 1;
          } else if (ev.eventType === 'SERVICE_ERROR') {
            ps.serviceErrors += 1;
          }
        }
        awardPointToSide(oppName, curSet, true);
        continue;
      }

      if (ev.eventType === 'POINT' || ev.eventType === 'ACE' || ev.eventType === 'BLOCK' || ev.eventType === 'ATTACK_KILL') {
        awardPointToSide(ev.teamName || ctx.team1Name, curSet, false);
        const ps = ensureP(ev.actorName);
        const wSide = isT1 ? team1 : team2;
        if (ps) ps.points += 1;
        if (ev.eventType === 'ACE' || p.isAce) {
          wSide.acePts += 1;
          if (ps) {
            ps.aces += 1;
            playerSetAces[ev.actorName!] = playerSetAces[ev.actorName!] || {};
            playerSetAces[ev.actorName!][curSet.setNumber] = (playerSetAces[ev.actorName!][curSet.setNumber] || 0) + 1;
            if (playerSetAces[ev.actorName!][curSet.setNumber] >= 3) ps.aceHatTrick = true;
          }
        } else if (ev.eventType === 'BLOCK' || p.isBlock) {
          wSide.blockPts += 1;
          if (ps) {
            ps.blocks += 1;
            if (p.assist) ps.blocksAssist += 1;
            else ps.blocksSolo += 1;
            playerSetBlocks[ev.actorName!] = playerSetBlocks[ev.actorName!] || {};
            playerSetBlocks[ev.actorName!][curSet.setNumber] = (playerSetBlocks[ev.actorName!][curSet.setNumber] || 0) + 1;
            if (playerSetBlocks[ev.actorName!][curSet.setNumber] >= 3) ps.tripleBlock = true;
          }
        } else if (ev.eventType === 'ATTACK_KILL' || p.isAttack) {
          wSide.attackPts += 1;
          if (ps) {
            ps.kills += 1;
            ps.attackAttempts += 1;
          }
        }
      }
    }

    // Finalize player hitting %, milestones & MVP
    const milestones: Array<{ type: 'TWENTY_PT_MATCH' | 'TRIPLE_BLOCK' | 'ACE_HAT_TRICK'; playerName: string; value: number }> = [];
    let mvpPlayer: { playerName: string; mvpScore: number } | null = null;
    for (const [name, ps] of Object.entries(playerStats)) {
      ps.hittingPct = ps.attackAttempts > 0 ? Math.round(((ps.kills - ps.attackErrors) / ps.attackAttempts) * 1000) / 10 : 0;
      ps.twentyPtMatch = ps.points >= 20;
      ps.mvpScore = Math.round((ps.points * 1.5 + ps.aces * 1.5 + ps.blocks * 2 + ps.digs * 0.8 + ps.assists * 0.8) * 10) / 10;
      if (ps.twentyPtMatch) milestones.push({ type: 'TWENTY_PT_MATCH', playerName: name, value: ps.points });
      if (ps.tripleBlock) milestones.push({ type: 'TRIPLE_BLOCK', playerName: name, value: ps.blocks });
      if (ps.aceHatTrick) milestones.push({ type: 'ACE_HAT_TRICK', playerName: name, value: ps.aces });
      if (!mvpPlayer || ps.mvpScore > mvpPlayer.mvpScore) mvpPlayer = { playerName: name, mvpScore: ps.mvpScore };
    }

    let team1SetsWon = 0;
    let team2SetsWon = 0;
    for (const s of sets) {
      if (s.isCompleted || targetStatus === 'COMPLETED') {
        if (s.team1Points > s.team2Points) team1SetsWon += 1;
        else if (s.team2Points > s.team1Points) team2SetsWon += 1;
      }
    }

    const activeSet = sets[sets.length - 1];
    const targetForSet = activeSet.setNumber === bestOfSets ? decTarget : stdTarget;
    const setsToWin = Math.ceil(bestOfSets / 2);
    const setPointTeam =
      !activeSet.isCompleted && activeSet.team1Points >= targetForSet - 1 && activeSet.team1Points > activeSet.team2Points
        ? ctx.team1Name
        : !activeSet.isCompleted && activeSet.team2Points >= targetForSet - 1 && activeSet.team2Points > activeSet.team1Points
        ? ctx.team2Name
        : null;
    const matchPointTeam =
      (setPointTeam === ctx.team1Name && team1SetsWon === setsToWin - 1) ||
      (setPointTeam === ctx.team2Name && team2SetsWon === setsToWin - 1)
        ? setPointTeam
        : null;

    const setSummary = sets.map((s) => `${s.team1Points}-${s.team2Points}`).join(', ');
    let winnerName: string | null = forfeitWinner;
    let resultSummary = `Set ${activeSet.setNumber}: ${setSummary}`;
    if (forfeitWinner) {
      resultSummary = `${forfeitWinner} won by forfeit (${setSummary})`;
    } else if (targetStatus === 'COMPLETED' || team1SetsWon >= setsToWin || team2SetsWon >= setsToWin) {
      if (team1SetsWon > team2SetsWon) {
        winnerName = ctx.team1Name;
        resultSummary = `${ctx.team1Name} won ${team1SetsWon}-${team2SetsWon} (${setSummary})`;
      } else if (team2SetsWon > team1SetsWon) {
        winnerName = ctx.team2Name;
        resultSummary = `${ctx.team2Name} won ${team2SetsWon}-${team1SetsWon} (${setSummary})`;
      }
    }

    return {
      team1ScoreDisplay: `${activeSet.team1Points} (Sets: ${team1SetsWon})`,
      team2ScoreDisplay: `${activeSet.team2Points} (Sets: ${team2SetsWon})`,
      winnerName,
      resultSummary,
      playerStats,
      teamStats: {
        team1: { ...team1, setsWon: team1SetsWon, activeSetPoints: activeSet.team1Points },
        team2: { ...team2, setsWon: team2SetsWon, activeSetPoints: activeSet.team2Points },
      },
      state: {
        sport: 'Volleyball',
        isBeach,
        bestOfSets,
        servingTeam,
        currentSetNumber: activeSet.setNumber,
        setPointTeam,
        matchPointTeam,
        sets,
        team1SetsWon,
        team2SetsWon,
        sanctions,
        challenges,
        expelledInSet,
        disqualifiedPlayers,
        milestones,
        mvpPlayer,
        team1,
        team2,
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

const event = {
  secondaryActorNameSafe: (ev: MatchEngineContext['events'][number]): string | null => ev.secondaryActorName || null,
};
