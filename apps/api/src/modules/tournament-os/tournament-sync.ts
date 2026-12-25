import { prisma } from '../../utils/prisma.js';
import { createNotification } from '../../utils/audit.js';
import { rebuildTournamentStats } from './tournament-stats.js';

function extractNumericScore(scoreDisplay?: string | null): number {
  if (!scoreDisplay) return 0;
  const firstPart = String(scoreDisplay).split(/[/(]/)[0].trim();
  const num = Number(firstPart.replace(/[^0-9.-]/g, ''));
  return Number.isFinite(num) ? num : 0;
}

function getNextRoundName(currentRound: string, numCompletedWinners: number): string {
  const low = currentRound.toLowerCase();
  if (low.includes('final') && !low.includes('semi') && !low.includes('quarter')) {
    return '';
  }
  if (numCompletedWinners <= 1) return '';
  if (numCompletedWinners === 2) return 'Final';
  if (numCompletedWinners <= 4) return 'Semi-Final';
  if (numCompletedWinners <= 8) return 'Quarter-Final';
  const matchR = currentRound.match(/(\d+)/);
  return matchR ? `Round ${Number(matchR[1]) + 1}` : `${currentRound} Next Round`;
}

export function sortKabaddiStandings<
  T extends { points: number; nrrOrDiff?: string | null; won: number; teamName: string }
>(rows: T[]): T[] {
  const diffNum = (v?: string | null) => {
    const n = Number(String(v || '0').replace(/[^0-9.-]/g, ''));
    return Number.isFinite(n) ? n : 0;
  };
  return [...rows].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const dDiff = diffNum(b.nrrOrDiff) - diffNum(a.nrrOrDiff);
    if (Math.abs(dDiff) > 0.0001) return dDiff;
    if (b.won !== a.won) return b.won - a.won;
    return a.teamName.localeCompare(b.teamName);
  });
}

export async function recalculateTournamentStandingsTx(tx: any, tournamentId: string) {
  const [allCompleted, standings, tournament] = await Promise.all([
    tx.tournamentFixture.findMany({
      where: { tournamentId, status: { in: ['COMPLETED', 'WALKOVER', 'ABANDONED'] } },
    }),
    tx.tournamentStanding.findMany({ where: { tournamentId } }),
    tx.tournament.findUnique({
      where: { id: tournamentId },
      select: { sport: true, matchFormat: true, pointsForWin: true, pointsForDraw: true, pointsForLoss: true },
    }),
  ]);
  const isKabaddi = String(tournament?.sport || '').toLowerCase() === 'kabaddi';
  const isBasketball = String(tournament?.sport || '').toLowerCase() === 'basketball';
  const isKabaddiClassic =
    isKabaddi &&
    ((tournament?.pointsForWin === 5 && tournament?.pointsForDraw === 3 && tournament?.pointsForLoss === 1) ||
      String(tournament?.matchFormat || '').toUpperCase().includes('CLASSIC'));
  // Per-tournament points system (Kabaddi: PKL12 2/1/0 or Classic 5/3/1/0; Basketball: FIBA 2/1/0).
  const POINTS_FOR_WIN = isKabaddiClassic ? 5 : tournament?.pointsForWin ?? (isKabaddi || isBasketball ? 2 : 3);
  const POINTS_FOR_DRAW = isKabaddiClassic ? 3 : tournament?.pointsForDraw ?? 1;
  const POINTS_FOR_LOSS = isKabaddiClassic ? 0 : tournament?.pointsForLoss ?? (isBasketball ? 1 : 0);

  const table: Record<
    string,
    { played: number; won: number; lost: number; tied: number; points: number; diffSum: number }
  > = {};
  standings.forEach((s: any) => {
    table[s.teamName] = { played: 0, won: 0, lost: 0, tied: 0, points: 0, diffSum: 0 };
  });

  for (const m of allCompleted) {
    if (m.team2Name === 'BYE') continue;
    if (!table[m.team1Name]) table[m.team1Name] = { played: 0, won: 0, lost: 0, tied: 0, points: 0, diffSum: 0 };
    if (!table[m.team2Name]) table[m.team2Name] = { played: 0, won: 0, lost: 0, tied: 0, points: 0, diffSum: 0 };

    table[m.team1Name].played += 1;
    table[m.team2Name].played += 1;

    const s1 = extractNumericScore(m.team1Score);
    const s2 = extractNumericScore(m.team2Score);
    const margin = s1 - s2;
    table[m.team1Name].diffSum += margin;
    table[m.team2Name].diffSum -= margin;

    if (m.winnerName === m.team1Name) {
      table[m.team1Name].won += 1;
      table[m.team1Name].points += POINTS_FOR_WIN;
      table[m.team2Name].lost += 1;
      const closeLossBonus = isKabaddiClassic && Math.abs(margin) <= 7 ? 1 : POINTS_FOR_LOSS;
      table[m.team2Name].points += closeLossBonus;
    } else if (m.winnerName === m.team2Name) {
      table[m.team2Name].won += 1;
      table[m.team2Name].points += POINTS_FOR_WIN;
      table[m.team1Name].lost += 1;
      const closeLossBonus = isKabaddiClassic && Math.abs(margin) <= 7 ? 1 : POINTS_FOR_LOSS;
      table[m.team1Name].points += closeLossBonus;
    } else {
      table[m.team1Name].tied += 1;
      table[m.team2Name].tied += 1;
      table[m.team1Name].points += POINTS_FOR_DRAW;
      table[m.team2Name].points += POINTS_FOR_DRAW;
    }
  }

  const seededNames = new Set<string>();
  for (const s of standings) {
    seededNames.add(s.teamName);
    const stats = table[s.teamName];
    if (stats) {
      const avgDiff = stats.played > 0 ? stats.diffSum / stats.played : 0;
      await tx.tournamentStanding.update({
        where: { id: s.id },
        data: {
          played: stats.played,
          won: stats.won,
          lost: stats.lost,
          tied: stats.tied,
          points: stats.points,
          nrrOrDiff: avgDiff >= 0 ? `+${avgDiff.toFixed(2)}` : avgDiff.toFixed(2),
        },
      });
    }
  }

  // Teams that appear in completed fixtures but were never seeded as standing
  // rows (e.g. fixtures/meetings created outside fixture generation) still
  // get a row, so their computed results are never silently discarded.
  for (const [teamName, stats] of Object.entries(table)) {
    if (seededNames.has(teamName) || stats.played === 0) continue;
    const avgDiff = stats.diffSum / stats.played;
    await tx.tournamentStanding.create({
      data: {
        tournamentId,
        groupName: 'League Table',
        teamName,
        played: stats.played,
        won: stats.won,
        lost: stats.lost,
        tied: stats.tied,
        points: stats.points,
        nrrOrDiff: avgDiff >= 0 ? `+${avgDiff.toFixed(2)}` : avgDiff.toFixed(2),
      },
    });
  }
}

export async function advanceKnockoutRoundTx(tx: any, tournamentId: string, roundName?: string) {
  const allFixtures = await tx.tournamentFixture.findMany({
    where: { tournamentId },
    orderBy: [{ matchNumber: 'asc' }, { createdAt: 'asc' }],
  });
  if (allFixtures.length === 0) return [];

  // Step A: Populate downstream pre-drawn bracket slots ("Winner M<num>") whenever
  // an upstream match finishes via COMPLETED or WALKOVER (handles committee losses & re-entries).
  const decidedByMatchNum = new Map<
    number,
    { winnerName: string; winnerTeamId: string | null }
  >();
  for (const fx of allFixtures) {
    if (
      ['COMPLETED', 'WALKOVER'].includes(fx.status) &&
      fx.winnerName &&
      fx.matchNumber
    ) {
      const winnerTeamId =
        fx.winnerName === fx.team1Name
          ? fx.team1TournamentTeamId || null
          : fx.winnerName === fx.team2Name
            ? fx.team2TournamentTeamId || null
            : null;
      decidedByMatchNum.set(fx.matchNumber, {
        winnerName: fx.winnerName,
        winnerTeamId,
      });
    }
  }

  const slotUpdated: any[] = [];
  for (const fx of allFixtures) {
    const matchSlot = (label: string | null | undefined) => {
      const m = String(label || '').match(/^Winner M(\d+)$/i);
      return m ? decidedByMatchNum.get(Number(m[1])) || null : null;
    };
    const r1 = matchSlot(fx.team1Name);
    const r2 = matchSlot(fx.team2Name);
    if (!r1 && !r2) continue;

    const nextTeam1 = r1 ? r1.winnerName : fx.team1Name;
    const nextTeam2 = r2 ? r2.winnerName : fx.team2Name;
    const patch: any = {
      ...(r1 ? { team1Name: r1.winnerName, team1TournamentTeamId: r1.winnerTeamId } : {}),
      ...(r2 ? { team2Name: r2.winnerName, team2TournamentTeamId: r2.winnerTeamId } : {}),
    };
    if (fx.status === 'SCHEDULED' && (nextTeam1 === 'BYE' || nextTeam2 === 'BYE')) {
      const nonBye = nextTeam1 === 'BYE' ? nextTeam2 : nextTeam1;
      if (nonBye && nonBye !== 'BYE' && !/^Winner M\d+$/i.test(nonBye)) {
        patch.status = 'COMPLETED';
        patch.winnerName = nonBye;
      }
    }
    const updated = await tx.tournamentFixture.update({
      where: { id: fx.id },
      data: patch,
    });
    slotUpdated.push(updated);
  }
  if (slotUpdated.length > 0) return slotUpdated;

  const targetRound =
    roundName ||
    [...allFixtures].reverse().find((f) => ['COMPLETED', 'WALKOVER'].includes(f.status))?.roundName ||
    allFixtures[0].roundName;

  if (!targetRound || /group\s+[ab]/i.test(targetRound)) return [];

  const roundFixtures = allFixtures.filter((f: any) => f.roundName === targetRound);
  if (roundFixtures.length < 2) return [];
  if (!roundFixtures.every((f: any) => ['COMPLETED', 'WALKOVER'].includes(f.status) && f.winnerName)) {
    return [];
  }

  const nextRound = getNextRoundName(targetRound, roundFixtures.length);
  if (!nextRound) return [];

  const alreadyExists = allFixtures.some((f: any) => f.roundName === nextRound);
  if (alreadyExists) return [];

  const winners = roundFixtures.map((f: any) => f.winnerName as string);
  let nextMatchNumber = allFixtures.reduce((mx: number, f: any) => Math.max(mx, f.matchNumber || 0), 0) + 1;
  const created: any[] = [];

  for (let i = 0; i < winners.length; i += 2) {
    const team1Name = winners[i];
    const team2Name = winners[i + 1] || 'BYE';
    const row = await tx.tournamentFixture.create({
      data: {
        tournamentId,
        roundName: nextRound,
        matchNumber: nextMatchNumber++,
        team1Name,
        team2Name,
        status: team2Name === 'BYE' ? 'COMPLETED' : 'SCHEDULED',
        winnerName: team2Name === 'BYE' ? team1Name : null,
      },
    });
    created.push(row);
  }
  return created;
}

/**
 * Pure Football tournament disciplinary suspension carry-over calculator.
 * Flags players banned from next match due to red card or accumulated yellows (default 2 = 1-match ban).
 */
export function computeFootballSuspensionCarryOver(
  cards: Array<{ playerName: string; teamName?: string | null; cardType: string }>,
  yellowBanThreshold = 2
): Array<{ playerName: string; teamName: string | null; reason: string; matchesBanned: number }> {
  const threshold = Math.max(1, Number(yellowBanThreshold) || 2);
  const yellows = new Map<string, { teamName: string | null; count: number }>();
  const suspended = new Map<string, { playerName: string; teamName: string | null; reason: string; matchesBanned: number }>();

  for (const c of cards || []) {
    const nm = String(c.playerName || '').trim();
    if (!nm) continue;
    const t = String(c.cardType || '').toUpperCase();
    const key = `${(c.teamName || '').toLowerCase()}::${nm.toLowerCase()}`;
    if (t === 'RED_CARD' || t === 'SECOND_YELLOW') {
      const prev = suspended.get(key);
      suspended.set(key, {
        playerName: nm,
        teamName: c.teamName || null,
        reason: t === 'SECOND_YELLOW' ? 'Second yellow send-off' : 'Straight red card',
        matchesBanned: (prev?.matchesBanned || 0) + 1,
      });
    } else if (t === 'YELLOW_CARD') {
      const cur = yellows.get(key) || { teamName: c.teamName || null, count: 0 };
      cur.count += 1;
      yellows.set(key, cur);
      if (cur.count >= threshold && cur.count % threshold === 0) {
        const prev = suspended.get(key);
        suspended.set(key, {
          playerName: nm,
          teamName: cur.teamName,
          reason: `Accumulated ${cur.count} yellow cards`,
          matchesBanned: (prev?.matchesBanned || 0) + 1,
        });
      }
    }
  }
  return Array.from(suspended.values());
}

/**
 * Pure fixture congestion warning detector: flags teams playing >=2 fixtures within `minRestHours` (default 24h).
 */
export function detectFixtureCongestionWarnings(
  fixtures: Array<{ id: string; team1Name: string; team2Name: string; scheduledAt?: string | Date | null }>,
  minRestHours = 24
): Array<{ teamName: string; fixtureA: string; fixtureB: string; gapHours: number }> {
  const byTeam = new Map<string, Array<{ id: string; ts: number }>>();
  for (const fx of fixtures || []) {
    if (!fx.scheduledAt) continue;
    const ts = new Date(fx.scheduledAt).getTime();
    if (!Number.isFinite(ts)) continue;
    for (const tm of [fx.team1Name, fx.team2Name]) {
      if (!tm || tm === 'BYE') continue;
      const list = byTeam.get(tm) || [];
      list.push({ id: fx.id, ts });
      byTeam.set(tm, list);
    }
  }
  const warnings: Array<{ teamName: string; fixtureA: string; fixtureB: string; gapHours: number }> = [];
  for (const [teamName, list] of byTeam.entries()) {
    list.sort((a, b) => a.ts - b.ts);
    for (let i = 1; i < list.length; i++) {
      const gapHours = Math.round(((list[i].ts - list[i - 1].ts) / 3_600_000) * 10) / 10;
      if (gapHours < minRestHours) {
        warnings.push({ teamName, fixtureA: list[i - 1].id, fixtureB: list[i].id, gapHours });
      }
    }
  }
  return warnings;
}

export async function syncScoringMatchToTournamentFixture(matchId: string) {
  const match = await prisma.scoringMatch.findUnique({ where: { id: matchId } });
  if (!match) return null;

  const fixture = await prisma.tournamentFixture.findFirst({
    where: {
      OR: [
        { scoringMatchId: match.id },
        ...(match.tournamentFixtureId ? [{ id: match.tournamentFixtureId }] : []),
      ],
    },
  });
  if (!fixture) return null;

  const isCompletedOrVerified = match.status === 'COMPLETED' || match.status === 'VERIFIED';
  const isKnockoutRound = /final|eliminator|knockout|playoff|qualifier/i.test(String(fixture.roundName || ''));
  const sportLow = String(match.sport || '').toLowerCase();
  const isTiedKnockoutWithoutWinner =
    (sportLow === 'kabaddi' || sportLow === 'football' || sportLow === 'basketball') &&
    isKnockoutRound &&
    isCompletedOrVerified &&
    !match.winnerName &&
    extractNumericScore(match.team1ScoreDisplay) === extractNumericScore(match.team2ScoreDisplay);
  const nextFixtureStatus = isTiedKnockoutWithoutWinner
    ? 'LIVE' // Awaiting tie-breaker (Kabaddi Shootout/Golden Raid or Football ET/Penalties)!
    : isCompletedOrVerified
      ? 'COMPLETED'
      : match.status === 'ABANDONED'
        ? 'ABANDONED'
        : match.status === 'LIVE' || match.status === 'RESULT_PENDING_APPROVAL'
          ? 'LIVE'
          : fixture.status;

  const result = await prisma.$transaction(async (tx) => {
    const updatedFx = await tx.tournamentFixture.update({
      where: { id: fixture.id },
      data: {
        scoringMatchId: match.id,
        status: nextFixtureStatus,
        team1Score: match.team1ScoreDisplay || fixture.team1Score,
        team2Score: match.team2ScoreDisplay || fixture.team2Score,
        winnerName: isCompletedOrVerified ? match.winnerName || null : fixture.winnerName,
      },
    });

    await recalculateTournamentStandingsTx(tx, fixture.tournamentId);
    let advanced: any[] = [];
    if (isCompletedOrVerified) {
      advanced = await advanceKnockoutRoundTx(tx, fixture.tournamentId, updatedFx.roundName);
    }
    return { updatedFx, advanced };
  });

  if (result.advanced.length > 0) {
    const t = await prisma.tournament.findUnique({ where: { id: fixture.tournamentId } });
    if (t?.organizerId) {
      await createNotification({
        userId: t.organizerId,
        type: 'TOURNAMENT',
        title: `Knockout Round Advanced: ${t.title}`,
        message: `${result.advanced.length} ${result.advanced[0].roundName} fixture(s) generated automatically.`,
        linkUrl: `/organiser-portal`,
      });
    }
  }

  // Rebuild event-derived PlayerTournamentStat cleanly on every live/undo/correction/completion sync
  await rebuildTournamentStats(fixture.tournamentId).catch(() => {});

  return result;
}
