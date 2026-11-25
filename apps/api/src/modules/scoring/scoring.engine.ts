import { CricketBattingEntry, CricketBowlingEntry, CricketInningsState } from '@sports-ghuru/shared';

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
}

function parsePayload(json: string): Record<string, any> {
  try {
    return JSON.parse(json || '{}');
  } catch {
    return {};
  }
}

function formatOvers(legalBalls: number): string {
  const completedOvers = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${completedOvers}.${rem}`;
}

/**
 * Sport-Specific Scoring Engine Registry
 * Computes full live scorecard, player stats, and match result deterministically from MatchEvent[]
 */
export function computeMatchState(
  sport: string,
  team1Name: string,
  team2Name: string,
  format: string,
  rulesConfig: Record<string, any>,
  events: RawMatchEvent[],
  status: string
): ComputedMatchOutput {
  const activeEvents = events
    .filter((e) => !e.isReverted)
    .sort((a, b) => a.sequenceNo - b.sequenceNo);

  switch (sport) {
    case 'Cricket':
      return computeCricketState(team1Name, team2Name, format, rulesConfig, activeEvents, status);
    case 'Football':
      return computeFootballState(team1Name, team2Name, activeEvents, status);
    case 'Badminton':
    case 'Volleyball':
    case 'Tennis':
      return computeSetBasedState(sport, team1Name, team2Name, rulesConfig, activeEvents, status);
    case 'Basketball':
      return computeBasketballState(team1Name, team2Name, activeEvents, status);
    case 'Kabaddi':
      return computeKabaddiState(team1Name, team2Name, activeEvents, status);
    default:
      return computeGenericPointsState(team1Name, team2Name, activeEvents, status);
  }
}

function computeCricketState(
  team1Name: string,
  team2Name: string,
  format: string,
  rulesConfig: Record<string, any>,
  events: RawMatchEvent[],
  status: string
): ComputedMatchOutput {
  const maxOvers = Number(rulesConfig?.overs) || (format === 'T10' ? 10 : format === 'ODI' ? 50 : format === 'TEST' ? 90 : 20);
  const inningsList: CricketInningsState[] = [];

  const createInnings = (num: number, battingTeam: string, bowlingTeam: string, target?: number | null): CricketInningsState => ({
    inningsNumber: num,
    battingTeam,
    bowlingTeam,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    oversDisplay: '0.0',
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0 },
    striker: 'Batter 1',
    nonStriker: 'Batter 2',
    currentBowler: 'Bowler 1',
    battingCard: [],
    bowlingCard: [],
    fallOfWickets: [],
    target: target ?? null,
    isCompleted: false,
  });

  // Initialize 1st innings by default
  let currentInnings = createInnings(1, team1Name, team2Name, null);
  inningsList.push(currentInnings);

  const ensureBatter = (inn: CricketInningsState, name: string): CricketBattingEntry => {
    let entry = inn.battingCard.find((b) => b.playerName === name);
    if (!entry) {
      entry = {
        playerName: name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        isOut: false,
      };
      inn.battingCard.push(entry);
    }
    return entry;
  };

  const ensureBowler = (inn: CricketInningsState, name: string): CricketBowlingEntry => {
    let entry = inn.bowlingCard.find((b) => b.playerName === name);
    if (!entry) {
      entry = {
        playerName: name,
        overs: '0.0',
        balls: 0,
        maidens: 0,
        runsConceded: 0,
        wickets: 0,
        economy: 0,
      };
      inn.bowlingCard.push(entry);
    }
    return entry;
  };

  for (const ev of events) {
    const p = parsePayload(ev.payloadJson);

    if (ev.eventType === 'START_INNINGS') {
      const innNum = Number(p.inningsNumber) || inningsList.length + 1;
      const batTeam = p.battingTeam || (currentInnings.battingTeam === team1Name ? team2Name : team1Name);
      const bowlTeam = batTeam === team1Name ? team2Name : team1Name;
      const target = innNum === 2 ? inningsList[0].runs + 1 : null;
      currentInnings.isCompleted = true;
      currentInnings = createInnings(innNum, batTeam, bowlTeam, target);
      if (p.striker) currentInnings.striker = p.striker;
      if (p.nonStriker) currentInnings.nonStriker = p.nonStriker;
      if (p.bowler) currentInnings.currentBowler = p.bowler;
      ensureBatter(currentInnings, currentInnings.striker);
      ensureBatter(currentInnings, currentInnings.nonStriker);
      ensureBowler(currentInnings, currentInnings.currentBowler);
      inningsList.push(currentInnings);
      continue;
    }

    if (ev.eventType === 'END_INNINGS') {
      currentInnings.isCompleted = true;
      continue;
    }

    if (ev.eventType === 'SET_PLAYERS') {
      if (p.striker) {
        currentInnings.striker = p.striker;
        ensureBatter(currentInnings, p.striker);
      }
      if (p.nonStriker) {
        currentInnings.nonStriker = p.nonStriker;
        ensureBatter(currentInnings, p.nonStriker);
      }
      if (p.bowler) {
        currentInnings.currentBowler = p.bowler;
        ensureBowler(currentInnings, p.bowler);
      }
      continue;
    }

    if (ev.eventType === 'BALL') {
      const strikerName = ev.actorName || p.striker || currentInnings.striker;
      const bowlerName = ev.secondaryActorName || p.bowler || currentInnings.currentBowler;
      currentInnings.striker = strikerName;
      currentInnings.currentBowler = bowlerName;

      const batter = ensureBatter(currentInnings, strikerName);
      ensureBatter(currentInnings, currentInnings.nonStriker);
      const bowler = ensureBowler(currentInnings, bowlerName);

      const runsOffBat = Number(p.runsOffBat ?? ev.value ?? 0);
      const isWide = Boolean(p.isWide);
      const isNoBall = Boolean(p.isNoBall);
      const isBye = Boolean(p.isBye);
      const isLegBye = Boolean(p.isLegBye);
      const isWicket = Boolean(p.isWicket);
      const extraRuns = Number(p.extraRuns ?? (isWide || isNoBall ? 1 : 0));

      const isLegalDelivery = !isWide && !isNoBall;
      const totalBallRuns = runsOffBat + extraRuns;

      currentInnings.runs += totalBallRuns;

      if (isWide) currentInnings.extras.wides += totalBallRuns;
      if (isNoBall) currentInnings.extras.noBalls += 1;
      if (isBye) currentInnings.extras.byes += runsOffBat;
      if (isLegBye) currentInnings.extras.legByes += runsOffBat;

      if (!isWide) {
        batter.balls += 1;
      }
      if (!isWide && !isBye && !isLegBye) {
        batter.runs += runsOffBat;
        if (runsOffBat === 4) batter.fours += 1;
        if (runsOffBat === 6) batter.sixes += 1;
      }
      batter.strikeRate = batter.balls > 0 ? Number(((batter.runs / batter.balls) * 100).toFixed(1)) : 0;

      if (isLegalDelivery) {
        currentInnings.legalBalls += 1;
        currentInnings.oversDisplay = formatOvers(currentInnings.legalBalls);
        bowler.balls += 1;
        bowler.overs = formatOvers(bowler.balls);
      }

      if (!isBye && !isLegBye) {
        bowler.runsConceded += totalBallRuns;
      }

      if (isWicket) {
        currentInnings.wickets += 1;
        const outBatterName = p.dismissedBatter || strikerName;
        const outBatter = ensureBatter(currentInnings, outBatterName);
        outBatter.isOut = true;
        outBatter.dismissalText = p.wicketType ? `${p.wicketType}${p.fielder ? ` (${p.fielder})` : ''} b ${bowlerName}` : `b ${bowlerName}`;

        if (p.wicketType !== 'Run Out') {
          bowler.wickets += 1;
        }
        currentInnings.fallOfWickets.push({
          wicketNo: currentInnings.wickets,
          score: currentInnings.runs,
          over: currentInnings.oversDisplay,
          batter: outBatterName,
        });
        if (p.nextBatter) {
          if (outBatterName === currentInnings.striker) {
            currentInnings.striker = p.nextBatter;
          } else {
            currentInnings.nonStriker = p.nextBatter;
          }
          ensureBatter(currentInnings, p.nextBatter);
        }
      }

      const bowlerOversFloat = bowler.balls / 6;
      bowler.economy = bowlerOversFloat > 0 ? Number((bowler.runsConceded / bowlerOversFloat).toFixed(2)) : 0;

      // Rotate strike on odd runs
      if (runsOffBat % 2 === 1 && !isWicket) {
        const tmp = currentInnings.striker;
        currentInnings.striker = currentInnings.nonStriker;
        currentInnings.nonStriker = tmp;
      }
      // Rotate strike at end of over
      if (isLegalDelivery && currentInnings.legalBalls % 6 === 0) {
        const tmp = currentInnings.striker;
        currentInnings.striker = currentInnings.nonStriker;
        currentInnings.nonStriker = tmp;
      }
    }
  }

  const inn1 = inningsList.find((i) => i.battingTeam === team1Name);
  const inn2 = inningsList.find((i) => i.battingTeam === team2Name);

  const team1ScoreDisplay = inn1 ? `${inn1.runs}/${inn1.wickets} (${inn1.oversDisplay} ov)` : 'Yet to bat';
  const team2ScoreDisplay = inn2 ? `${inn2.runs}/${inn2.wickets} (${inn2.oversDisplay} ov)` : 'Yet to bat';

  let winnerName: string | null = null;
  let resultSummary: string | null = null;

  if (inningsList.length >= 2) {
    const firstInn = inningsList[0];
    const secondInn = inningsList[1];
    if (secondInn.runs > firstInn.runs) {
      winnerName = secondInn.battingTeam;
      const wicketsLeft = 10 - secondInn.wickets;
      resultSummary = `${secondInn.battingTeam} won by ${wicketsLeft} wickets`;
    } else if (status === 'COMPLETED') {
      if (firstInn.runs > secondInn.runs) {
        winnerName = firstInn.battingTeam;
        resultSummary = `${firstInn.battingTeam} won by ${firstInn.runs - secondInn.runs} runs`;
      } else {
        resultSummary = 'Match Tied';
      }
    } else if (secondInn.target) {
      const needed = Math.max(0, secondInn.target - secondInn.runs);
      const ballsLeft = Math.max(0, maxOvers * 6 - secondInn.legalBalls);
      resultSummary = `${secondInn.battingTeam} need ${needed} runs from ${ballsLeft} balls`;
    }
  }

  return {
    team1ScoreDisplay,
    team2ScoreDisplay,
    winnerName,
    resultSummary,
    state: {
      maxOvers,
      currentInningsNumber: currentInnings.inningsNumber,
      innings: inningsList,
    },
  };
}

function computeFootballState(
  team1Name: string,
  team2Name: string,
  events: RawMatchEvent[],
  status: string
): ComputedMatchOutput {
  let team1Goals = 0;
  let team2Goals = 0;
  let period = '1st Half';
  const timeline: any[] = [];
  const cards: Array<{ team: string; player: string; cardType: string; minute: string }> = [];

  for (const ev of events) {
    const p = parsePayload(ev.payloadJson);
    const minute = p.minute || `${ev.value}'`;

    if (ev.eventType === 'GOAL' || ev.eventType === 'PENALTY_GOAL') {
      if (ev.teamName === team1Name) team1Goals += 1;
      else if (ev.teamName === team2Name) team2Goals += 1;
      timeline.push({ type: ev.eventType, team: ev.teamName, player: ev.actorName, assist: ev.secondaryActorName, minute });
    } else if (ev.eventType === 'OWN_GOAL') {
      if (ev.teamName === team1Name) team2Goals += 1;
      else if (ev.teamName === team2Name) team1Goals += 1;
      timeline.push({ type: 'OWN_GOAL', team: ev.teamName, player: ev.actorName, minute });
    } else if (ev.eventType === 'YELLOW_CARD' || ev.eventType === 'RED_CARD') {
      cards.push({ team: ev.teamName || '', player: ev.actorName || '', cardType: ev.eventType, minute });
    } else if (ev.eventType === 'HALF_TIME') {
      period = 'Half Time';
    } else if (ev.eventType === 'SECOND_HALF') {
      period = '2nd Half';
    } else if (ev.eventType === 'FULL_TIME') {
      period = 'Full Time';
    }
  }

  let winnerName: string | null = null;
  let resultSummary: string | null = `${period} (${team1Goals} - ${team2Goals})`;
  if (status === 'COMPLETED' || period === 'Full Time') {
    if (team1Goals > team2Goals) {
      winnerName = team1Name;
      resultSummary = `${team1Name} won ${team1Goals}-${team2Goals}`;
    } else if (team2Goals > team1Goals) {
      winnerName = team2Name;
      resultSummary = `${team2Name} won ${team2Goals}-${team1Goals}`;
    } else {
      resultSummary = `Match Drawn ${team1Goals}-${team2Goals}`;
    }
  }

  return {
    team1ScoreDisplay: String(team1Goals),
    team2ScoreDisplay: String(team2Goals),
    winnerName,
    resultSummary,
    state: {
      period,
      team1Goals,
      team2Goals,
      timeline,
      cards,
    },
  };
}

function computeSetBasedState(
  sport: string,
  team1Name: string,
  team2Name: string,
  rulesConfig: Record<string, any>,
  events: RawMatchEvent[],
  status: string
): ComputedMatchOutput {
  const bestOfSets = Number(rulesConfig?.bestOfSets) || 3;
  const sets: Array<{ setNumber: number; team1Points: number; team2Points: number }> = [
    { setNumber: 1, team1Points: 0, team2Points: 0 },
  ];
  let servingTeam = team1Name;

  for (const ev of events) {
    const currentSet = sets[sets.length - 1];
    if (ev.eventType === 'POINT' || ev.eventType === 'ACE') {
      const pts = ev.value > 0 ? ev.value : 1;
      if (ev.teamName === team1Name) {
        currentSet.team1Points += pts;
        servingTeam = team1Name;
      } else if (ev.teamName === team2Name) {
        currentSet.team2Points += pts;
        servingTeam = team2Name;
      }
    } else if (ev.eventType === 'NEXT_SET') {
      sets.push({ setNumber: sets.length + 1, team1Points: 0, team2Points: 0 });
    } else if (ev.eventType === 'SERVICE_CHANGE') {
      servingTeam = servingTeam === team1Name ? team2Name : team1Name;
    }
  }

  let team1SetsWon = 0;
  let team2SetsWon = 0;
  sets.forEach((s, idx) => {
    const isFinishedSet = idx < sets.length - 1 || status === 'COMPLETED';
    if (isFinishedSet) {
      if (s.team1Points > s.team2Points) team1SetsWon += 1;
      else if (s.team2Points > s.team1Points) team2SetsWon += 1;
    }
  });

  const activeSet = sets[sets.length - 1];
  const setSummary = sets.map((s) => `${s.team1Points}-${s.team2Points}`).join(', ');

  let winnerName: string | null = null;
  let resultSummary: string | null = `Set ${activeSet.setNumber}: ${setSummary}`;
  if (status === 'COMPLETED') {
    if (team1SetsWon > team2SetsWon) {
      winnerName = team1Name;
      resultSummary = `${team1Name} won (${setSummary})`;
    } else if (team2SetsWon > team1SetsWon) {
      winnerName = team2Name;
      resultSummary = `${team2Name} won (${setSummary})`;
    }
  }

  return {
    team1ScoreDisplay: `${activeSet.team1Points} (Sets: ${team1SetsWon})`,
    team2ScoreDisplay: `${activeSet.team2Points} (Sets: ${team2SetsWon})`,
    winnerName,
    resultSummary,
    state: {
      sport,
      bestOfSets,
      servingTeam,
      currentSetNumber: activeSet.setNumber,
      sets,
      team1SetsWon,
      team2SetsWon,
    },
  };
}

function computeBasketballState(
  team1Name: string,
  team2Name: string,
  events: RawMatchEvent[],
  status: string
): ComputedMatchOutput {
  const quarters: Record<string, { team1: number; team2: number }> = {
    Q1: { team1: 0, team2: 0 },
    Q2: { team1: 0, team2: 0 },
    Q3: { team1: 0, team2: 0 },
    Q4: { team1: 0, team2: 0 },
  };
  let currentQuarter = 'Q1';
  let team1Total = 0;
  let team2Total = 0;
  let team1Fouls = 0;
  let team2Fouls = 0;

  for (const ev of events) {
    if (ev.eventType === 'NEXT_QUARTER') {
      const order = ['Q1', 'Q2', 'Q3', 'Q4', 'OT'];
      const idx = order.indexOf(currentQuarter);
      if (idx >= 0 && idx < order.length - 1) {
        currentQuarter = order[idx + 1];
        if (!quarters[currentQuarter]) quarters[currentQuarter] = { team1: 0, team2: 0 };
      }
      continue;
    }

    if (ev.eventType === 'FOUL') {
      if (ev.teamName === team1Name) team1Fouls += 1;
      else if (ev.teamName === team2Name) team2Fouls += 1;
      continue;
    }

    const pts =
      ev.eventType === 'THREE_POINTER' ? 3 : ev.eventType === 'TWO_POINTER' ? 2 : ev.eventType === 'FREE_THROW' ? 1 : ev.value;

    if (pts > 0) {
      if (ev.teamName === team1Name) {
        team1Total += pts;
        quarters[currentQuarter].team1 += pts;
      } else if (ev.teamName === team2Name) {
        team2Total += pts;
        quarters[currentQuarter].team2 += pts;
      }
    }
  }

  let winnerName: string | null = null;
  let resultSummary: string | null = `${currentQuarter} • Fouls: ${team1Fouls}-${team2Fouls}`;
  if (status === 'COMPLETED') {
    if (team1Total > team2Total) {
      winnerName = team1Name;
      resultSummary = `${team1Name} won ${team1Total}-${team2Total}`;
    } else if (team2Total > team1Total) {
      winnerName = team2Name;
      resultSummary = `${team2Name} won ${team2Total}-${team1Total}`;
    } else {
      resultSummary = `Tied ${team1Total}-${team2Total}`;
    }
  }

  return {
    team1ScoreDisplay: String(team1Total),
    team2ScoreDisplay: String(team2Total),
    winnerName,
    resultSummary,
    state: {
      currentQuarter,
      quarters,
      team1Total,
      team2Total,
      team1Fouls,
      team2Fouls,
    },
  };
}

function computeKabaddiState(
  team1Name: string,
  team2Name: string,
  events: RawMatchEvent[],
  status: string
): ComputedMatchOutput {
  const stats = {
    team1: { total: 0, raid: 0, tackle: 0, bonus: 0, allOut: 0 },
    team2: { total: 0, raid: 0, tackle: 0, bonus: 0, allOut: 0 },
  };
  let half = '1st Half';

  for (const ev of events) {
    if (ev.eventType === 'HALF_TIME') {
      half = 'Half Time';
      continue;
    }
    if (ev.eventType === 'SECOND_HALF') {
      half = '2nd Half';
      continue;
    }
    if (ev.eventType === 'FULL_TIME') {
      half = 'Full Time';
      continue;
    }

    const side = ev.teamName === team1Name ? stats.team1 : ev.teamName === team2Name ? stats.team2 : null;
    if (!side) continue;

    const pts = ev.value > 0 ? ev.value : 1;
    side.total += pts;

    if (ev.eventType === 'RAID_POINT' || ev.eventType === 'SUPER_RAID') side.raid += pts;
    else if (ev.eventType === 'TACKLE_POINT' || ev.eventType === 'SUPER_TACKLE') side.tackle += pts;
    else if (ev.eventType === 'BONUS_POINT') side.bonus += pts;
    else if (ev.eventType === 'ALL_OUT') side.allOut += 1;
  }

  let winnerName: string | null = null;
  let resultSummary: string | null = `${half} • Raid Pts: ${stats.team1.raid}-${stats.team2.raid} | Tackle: ${stats.team1.tackle}-${stats.team2.tackle}`;
  if (status === 'COMPLETED' || half === 'Full Time') {
    if (stats.team1.total > stats.team2.total) {
      winnerName = team1Name;
      resultSummary = `${team1Name} won ${stats.team1.total}-${stats.team2.total}`;
    } else if (stats.team2.total > stats.team1.total) {
      winnerName = team2Name;
      resultSummary = `${team2Name} won ${stats.team2.total}-${stats.team1.total}`;
    } else {
      resultSummary = `Match Tied ${stats.team1.total}-${stats.team2.total}`;
    }
  }

  return {
    team1ScoreDisplay: String(stats.team1.total),
    team2ScoreDisplay: String(stats.team2.total),
    winnerName,
    resultSummary,
    state: {
      half,
      team1: stats.team1,
      team2: stats.team2,
    },
  };
}

function computeGenericPointsState(
  team1Name: string,
  team2Name: string,
  events: RawMatchEvent[],
  status: string
): ComputedMatchOutput {
  let team1Score = 0;
  let team2Score = 0;

  for (const ev of events) {
    const pts = ev.value > 0 ? ev.value : 1;
    if (ev.teamName === team1Name) team1Score += pts;
    else if (ev.teamName === team2Name) team2Score += pts;
  }

  let winnerName: string | null = null;
  let resultSummary: string | null = `${team1Score} - ${team2Score}`;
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
