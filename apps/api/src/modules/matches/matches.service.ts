import { EventEmitter } from 'events';
import { prisma } from '../../utils/prisma.js';
import { computeMatchState } from '../scoring/scoring.engine.js';
import { MATCH_STATUS } from '@sports-ghuru/shared';

export const matchStreamEmitter = new EventEmitter();
matchStreamEmitter.setMaxListeners(100);

export class MatchesService {
  async getTeams(sport?: string) {
    const where: any = {};
    if (sport && sport !== 'ALL') where.sport = sport;

    const teams = await prisma.team.findMany({
      where,
      include: { members: true },
      orderBy: { createdAt: 'desc' },
    });
    return teams.map((t) => ({
      ...t,
      roster: JSON.parse(t.rosterJson || '[]'),
    }));
  }

  async createTeam(userId: string, data: any) {
    const team = await prisma.team.create({
      data: {
        name: data.name,
        shortCode: data.shortCode.toUpperCase(),
        sport: data.sport,
        city: data.city || 'Chennai',
        academyId: data.academyId || null,
        ownerUserId: userId,
        captainName: data.captainName || null,
        rosterJson: JSON.stringify(data.roster || []),
        members: {
          create: (data.roster || []).map((m: any) => ({
            playerName: m.playerName,
            role: m.role || 'Player',
            jerseyNumber: m.jerseyNumber || null,
            athleteProfileId: m.athleteProfileId || null,
          })),
        },
      },
      include: { members: true },
    });
    return {
      ...team,
      roster: JSON.parse(team.rosterJson || '[]'),
    };
  }

  async getMatches(filters: { sport?: string; status?: string; tournamentId?: string }) {
    const where: any = {};
    if (filters.sport && filters.sport !== 'ALL') where.sport = filters.sport;
    if (filters.status && filters.status !== 'ALL') where.status = filters.status;
    if (filters.tournamentId) where.tournamentId = filters.tournamentId;

    const matches = await prisma.scoringMatch.findMany({
      where,
      orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
    });

    return matches.map((m) => ({
      ...m,
      rulesConfig: JSON.parse(m.rulesConfigJson || '{}'),
      state: JSON.parse(m.stateJson || '{}'),
    }));
  }

  async getMatchById(id: string) {
    const match = await prisma.scoringMatch.findUnique({
      where: { id },
      include: {
        events: {
          orderBy: { sequenceNo: 'desc' },
        },
      },
    });

    if (!match) {
      throw Object.assign(new Error('Match not found'), { statusCode: 404 });
    }

    return {
      ...match,
      rulesConfig: JSON.parse(match.rulesConfigJson || '{}'),
      state: JSON.parse(match.stateJson || '{}'),
      events: match.events.map((e) => ({
        ...e,
        payload: JSON.parse(e.payloadJson || '{}'),
      })),
    };
  }

  async createMatch(userId: string, data: any) {
    const rulesConfig = data.rulesConfig || (data.sport === 'Cricket' ? { overs: data.format === 'T10' ? 10 : data.format === 'ODI' ? 50 : 20 } : {});
    const initialComputed = computeMatchState(
      data.sport,
      data.team1Name,
      data.team2Name,
      data.format || 'T20',
      rulesConfig,
      [],
      MATCH_STATUS.SCHEDULED
    );

    const created = await prisma.scoringMatch.create({
      data: {
        title: data.title,
        sport: data.sport,
        format: data.format || 'T20',
        competitionCategory: data.competitionCategory || 'Open',
        venue: data.venue,
        city: data.city || 'Chennai',
        scheduledAt: data.scheduledAt,
        status: MATCH_STATUS.SCHEDULED,
        tournamentId: data.tournamentId || null,
        academyId: data.academyId || null,
        createdByUserId: userId,
        scorerUserId: userId,
        team1Id: data.team1Id || null,
        team2Id: data.team2Id || null,
        team1Name: data.team1Name,
        team2Name: data.team2Name,
        team1ScoreDisplay: initialComputed.team1ScoreDisplay,
        team2ScoreDisplay: initialComputed.team2ScoreDisplay,
        rulesConfigJson: JSON.stringify(rulesConfig),
        stateJson: JSON.stringify(initialComputed.state),
      },
    });

    return {
      ...created,
      rulesConfig,
      state: initialComputed.state,
    };
  }

  async updateMatchStatus(id: string, status: string) {
    const match = await prisma.scoringMatch.findUnique({
      where: { id },
      include: { events: true },
    });
    if (!match) {
      throw Object.assign(new Error('Match not found'), { statusCode: 404 });
    }

    const rulesConfig = JSON.parse(match.rulesConfigJson || '{}');
    const computed = computeMatchState(
      match.sport,
      match.team1Name,
      match.team2Name,
      match.format,
      rulesConfig,
      match.events,
      status
    );

    const updated = await prisma.scoringMatch.update({
      where: { id },
      data: {
        status,
        team1ScoreDisplay: computed.team1ScoreDisplay,
        team2ScoreDisplay: computed.team2ScoreDisplay,
        winnerName: computed.winnerName,
        resultSummary: computed.resultSummary,
        stateJson: JSON.stringify(computed.state),
      },
    });

    if (status === MATCH_STATUS.COMPLETED) {
      await this.syncCompletedMatchToAthletes(updated, computed.state);
    }

    const latest = await this.getMatchById(id);
    matchStreamEmitter.emit(`match:${id}`, latest);
    return latest;
  }

  async recordEvent(
    matchId: string,
    userId: string,
    eventData: {
      eventType: string;
      actorName?: string;
      secondaryActorName?: string;
      teamName?: string;
      value?: number;
      payload?: Record<string, any>;
      commentary?: string;
    }
  ) {
    const match = await prisma.scoringMatch.findUnique({
      where: { id: matchId },
      include: { events: true },
    });
    if (!match) {
      throw Object.assign(new Error('Match not found'), { statusCode: 404 });
    }

    const nextSeq = match.events.length + 1;
    const autoStatus = match.status === MATCH_STATUS.SCHEDULED || match.status === MATCH_STATUS.DRAFT ? MATCH_STATUS.LIVE : match.status;

    const newEvent = await prisma.matchEvent.create({
      data: {
        matchId,
        sequenceNo: nextSeq,
        sport: match.sport,
        eventType: eventData.eventType,
        actorName: eventData.actorName || null,
        secondaryActorName: eventData.secondaryActorName || null,
        teamName: eventData.teamName || null,
        value: eventData.value || 0,
        payloadJson: JSON.stringify(eventData.payload || {}),
        commentary: eventData.commentary || `${eventData.eventType} recorded`,
        recordedByUserId: userId,
      },
    });

    const allEvents = [...match.events, newEvent];
    const rulesConfig = JSON.parse(match.rulesConfigJson || '{}');
    const computed = computeMatchState(
      match.sport,
      match.team1Name,
      match.team2Name,
      match.format,
      rulesConfig,
      allEvents,
      autoStatus
    );

    await prisma.scoringMatch.update({
      where: { id: matchId },
      data: {
        status: autoStatus,
        team1ScoreDisplay: computed.team1ScoreDisplay,
        team2ScoreDisplay: computed.team2ScoreDisplay,
        winnerName: computed.winnerName,
        resultSummary: computed.resultSummary,
        stateJson: JSON.stringify(computed.state),
      },
    });

    const latest = await this.getMatchById(matchId);
    matchStreamEmitter.emit(`match:${matchId}`, latest);
    return latest;
  }

  async undoLastEvent(matchId: string) {
    const match = await prisma.scoringMatch.findUnique({
      where: { id: matchId },
      include: {
        events: { orderBy: { sequenceNo: 'asc' } },
      },
    });
    if (!match) {
      throw Object.assign(new Error('Match not found'), { statusCode: 404 });
    }

    const lastActive = [...match.events].reverse().find((e) => !e.isReverted);
    if (!lastActive) {
      throw Object.assign(new Error('No active events to undo'), { statusCode: 400 });
    }

    await prisma.matchEvent.update({
      where: { id: lastActive.id },
      data: { isReverted: true },
    });

    const remainingEvents = match.events.map((e) =>
      e.id === lastActive.id ? { ...e, isReverted: true } : e
    );

    const rulesConfig = JSON.parse(match.rulesConfigJson || '{}');
    const computed = computeMatchState(
      match.sport,
      match.team1Name,
      match.team2Name,
      match.format,
      rulesConfig,
      remainingEvents,
      match.status
    );

    await prisma.scoringMatch.update({
      where: { id: matchId },
      data: {
        team1ScoreDisplay: computed.team1ScoreDisplay,
        team2ScoreDisplay: computed.team2ScoreDisplay,
        winnerName: computed.winnerName,
        resultSummary: computed.resultSummary,
        stateJson: JSON.stringify(computed.state),
      },
    });

    const latest = await this.getMatchById(matchId);
    matchStreamEmitter.emit(`match:${matchId}`, latest);
    return latest;
  }

  async verifyMatch(id: string, isVerified: boolean) {
    await prisma.scoringMatch.update({
      where: { id },
      data: { isVerified },
    });
    return this.getMatchById(id);
  }

  private async syncCompletedMatchToAthletes(match: any, state: any) {
    if (match.sport !== 'Cricket' || !Array.isArray(state?.innings)) return;

    const playerStats = new Map<string, { runs: number; balls: number; fours: number; sixes: number; wickets: number; runsConceded: number }>();

    for (const inn of state.innings) {
      for (const b of inn.battingCard || []) {
        const cur = playerStats.get(b.playerName) || { runs: 0, balls: 0, fours: 0, sixes: 0, wickets: 0, runsConceded: 0 };
        cur.runs += b.runs || 0;
        cur.balls += b.balls || 0;
        cur.fours += b.fours || 0;
        cur.sixes += b.sixes || 0;
        playerStats.set(b.playerName, cur);
      }
      for (const bw of inn.bowlingCard || []) {
        const cur = playerStats.get(bw.playerName) || { runs: 0, balls: 0, fours: 0, sixes: 0, wickets: 0, runsConceded: 0 };
        cur.wickets += bw.wickets || 0;
        cur.runsConceded += bw.runsConceded || 0;
        playerStats.set(bw.playerName, cur);
      }
    }

    for (const [name, pStat] of playerStats.entries()) {
      const athlete = await prisma.athleteProfile.findFirst({
        where: { displayName: name },
        include: { sportProfiles: true },
      });
      if (!athlete) continue;
      const sp = athlete.sportProfiles.find((s) => s.sport === 'Cricket');
      if (!sp) continue;

      const prev = JSON.parse(sp.statsJson || '{}');
      const matches = (prev.matches || 0) + 1;
      const runs = (prev.runs || 0) + pStat.runs;
      const balls = (prev.balls || 0) + pStat.balls;
      const wickets = (prev.wickets || 0) + pStat.wickets;
      const highestScore = Math.max(prev.highestScore || 0, pStat.runs);

      const updatedStats = {
        ...prev,
        matches,
        runs,
        balls,
        wickets,
        highestScore,
        strikeRate: balls > 0 ? Number(((runs / balls) * 100).toFixed(2)) : 0,
      };

      await prisma.athleteSportProfile.update({
        where: { id: sp.id },
        data: { statsJson: JSON.stringify(updatedStats) },
      });
    }
  }
}
