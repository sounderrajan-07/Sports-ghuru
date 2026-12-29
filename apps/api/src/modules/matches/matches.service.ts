import { EventEmitter } from 'events';
import {
  computeOversLockState,
  validateCustomOvers,
  recommendMaxOversPerBowler,
} from '@sports-ghuru/shared';
import { prisma } from '../../utils/prisma.js';
import { createNotification, recordAuditLog } from '../../utils/audit.js';
import { computeMatchState } from '../scoring/scoring.engine.js';
import { getSportEngine } from '../scoring/engine/registry.js';
import { normalizeRuleProfileType, validateMatchStatusTransition, validateRosterCommon } from '../scoring/engine/lifecycle.js';
import { LineupPlayerInput, MatchEngineContext } from '../scoring/engine/types.js';
import { MATCH_STATUS, generateBilingualEventCommentary } from '@sports-ghuru/shared';
import { syncScoringMatchToTournamentFixture } from '../tournament-os/tournament-sync.js';
import { canUserScoreTournamentMatch } from '../tournament-os/tournament-engine.js';
import { matchTrustLevel, TRUST_META } from '../../utils/trust.js';
import { isTestMatchRecord, dedupeMatches } from '../../utils/testData.js';
import { computeServerTossResult, generateTossProofCode, type CoinFace } from './toss.helper.js';

export const matchStreamEmitter = new EventEmitter();
matchStreamEmitter.setMaxListeners(100);

export function broadcastMatchAndTournamentUpdate(matchId: string, latest: any) {
  matchStreamEmitter.emit(`match:${matchId}`, latest);
  if (latest?.tournamentId) {
    matchStreamEmitter.emit(`tournament:${latest.tournamentId}`, {
      type: 'FIXTURE_SCORE_UPDATE',
      tournamentId: latest.tournamentId,
      fixtureId: latest.tournamentFixtureId || null,
      matchId,
      status: latest.status,
      team1ScoreDisplay: latest.team1ScoreDisplay,
      team2ScoreDisplay: latest.team2ScoreDisplay,
      winnerName: latest.winnerName,
      updatedAt: new Date().toISOString(),
    });
  }
}

export class MatchesService {
  async lookupRegisteredPlayers(query: string) {
    // Bounded query: this is a directory search, so an unbounded or empty string
    // must never return the whole user table.
    const q = (query || '').trim().slice(0, 60);
    if (q.length === 1) return [];

    // Phone numbers are only matched in full, never by prefix. Prefix matching on
    // a phone column turns the player picker into a PII enumeration oracle.
    const looksLikePhone = /^\+?\d{7,15}$/.test(q);

    const athleteWhere = q
      ? {
          OR: [
            { displayName: { contains: q, mode: 'insensitive' as const } },
            { shareSlug: { contains: q, mode: 'insensitive' as const } },
            { athleteCode: { contains: q, mode: 'insensitive' as const } },
            ...(looksLikePhone ? [{ contactPhone: { equals: q } }] : []),
          ],
        }
      : {};

    const [athletes, users] = await Promise.all([
      prisma.athleteProfile.findMany({
        where: athleteWhere,
        select: {
          id: true,
          userId: true,
          displayName: true,
          shareSlug: true,
          athleteCode: true,
          photoUrl: true,
          jerseyNumber: true,
          city: true,
          playerRegion: true,
          interestedSportsJson: true,
          isVerified: true,
          contactPhone: true,
        },
        orderBy: [{ isVerified: 'desc' }, { updatedAt: 'desc' }],
        take: q ? 20 : 25,
      }),
      // The user directory is only searched for a meaningful query; an empty
      // search used to list the most recent accounts (and their contact details).
      q.length >= 2
        ? prisma.user.findMany({
            where: {
              status: 'ACTIVE',
              OR: [
                { fullName: { contains: q, mode: 'insensitive' } },
                { ...(looksLikePhone ? { phone: { equals: q } } : {}) },
                { email: { equals: q.toLowerCase() } },
              ],
            },
            select: {
              id: true,
              fullName: true,
              phone: true,
              role: true,
            },
            orderBy: { createdAt: 'desc' },
            take: 25,
          })
        : Promise.resolve([]),
    ]);

    const maskPhone = (p?: string | null) =>
      p && p.length >= 4 ? `${'*'.repeat(Math.max(0, p.length - 4))}${p.slice(-4)}` : 'Registered';

    const byKey = new Map<string, any>();

    for (const a of athletes) {
      let sports: string[] = [];
      try { sports = JSON.parse(a.interestedSportsJson || '[]'); } catch {}
      byKey.set(a.userId || a.id, {
        userId: a.userId,
        athleteProfileId: a.id,
        fullName: a.displayName,
        username: a.shareSlug,
        athleteCode: a.athleteCode,
        maskedPhone: maskPhone(a.contactPhone),
        photoUrl: a.photoUrl,
        jerseyNumber: a.jerseyNumber,
        region: a.playerRegion || a.city,
        sports,
        isVerified: a.isVerified,
      });
    }

    for (const u of users) {
      if (!byKey.has(u.id)) {
        const username = u.phone || u.fullName;
        byKey.set(u.id, {
          userId: u.id,
          athleteProfileId: null,
          fullName: u.fullName,
          username,
          athleteCode: null,
          maskedPhone: maskPhone(u.phone),
          photoUrl: null,
          jerseyNumber: null,
          region: 'Chennai',
          sports: [],
          isVerified: false,
        });
      }
    }

    return Array.from(byKey.values()).slice(0, 35);
  }

  async getTeams(sport?: string) {
    const where: any = {};
    if (sport && sport !== 'ALL') where.sport = sport;

    const teams = await prisma.team.findMany({
      where,
      include: { members: true },
      orderBy: { createdAt: 'desc' },
    });
    return teams.map((t) => {
      const safeMembers = (t.members || []).map(({ usernameOrPhone, ...rest }) => ({
        ...rest,
        hasPhoneInvite: Boolean(usernameOrPhone),
      }));
      let safeRoster: any[] = [];
      try {
        safeRoster = (JSON.parse(t.rosterJson || '[]') || []).map(({ usernameOrPhone, ...rest }: any) => ({
          ...rest,
          hasPhoneInvite: Boolean(usernameOrPhone),
        }));
      } catch {
        safeRoster = [];
      }
      return {
        ...t,
        members: safeMembers,
        sportDetails: (() => {
          try { return JSON.parse(t.sportDetailsJson || '{}'); } catch { return {}; }
        })(),
        roster: safeRoster,
      };
    });
  }

  private getMinSquadSize(sport: string, sportDetails?: Record<string, any>): number {
    const fmt = String(sportDetails?.matchFormat || sportDetails?.courtFormat || '').toLowerCase();
    switch (sport) {
      case 'Cricket':
        return 11;
      case 'Football':
        if (fmt.includes('5v5') || fmt.includes('futsal')) return 5;
        if (fmt.includes('7v7')) return 7;
        if (fmt.includes('9v9')) return 9;
        return 11;
      case 'Kabaddi':
        return 7;
      case 'Volleyball':
        if (fmt.includes('2v2') || fmt.includes('beach')) return 2;
        if (fmt.includes('4v4')) return 4;
        return 6;
      case 'Basketball':
        if (fmt.includes('3x3')) return 3;
        return 5;
      case 'Badminton':
      case 'Tennis':
        return 2;
      default:
        return 2;
    }
  }

  private validateTeamLeadershipAndRoster(
    roster: any[],
    captainName?: string | null,
    viceCaptainName?: string | null
  ) {
    const cap = (captainName || '').trim();
    const vc = (viceCaptainName || '').trim();
    if (cap && vc && cap.toLowerCase() === vc.toLowerCase()) {
      throw Object.assign(new Error('Captain and Vice-Captain cannot be the same player.'), {
        statusCode: 400,
        code: 'SAME_CAPTAIN_AND_VC',
      });
    }

    const seenNames = new Set<string>();
    const seenAthletes = new Set<string>();
    for (const m of roster) {
      const cleanName = String(m.playerName || '').trim().toLowerCase();
      if (!cleanName) continue;
      if (seenNames.has(cleanName)) {
        throw Object.assign(new Error(`Duplicate player "${m.playerName}" in roster.`), {
          statusCode: 400,
          code: 'DUPLICATE_PLAYER',
        });
      }
      seenNames.add(cleanName);
      if (m.athleteProfileId) {
        if (seenAthletes.has(m.athleteProfileId)) {
          throw Object.assign(new Error(`Duplicate athlete profile in roster for "${m.playerName}".`), {
            statusCode: 400,
            code: 'DUPLICATE_ATHLETE_IDENTITY',
          });
        }
        seenAthletes.add(m.athleteProfileId);
      }
    }

    if (roster.length > 0) {
      if (cap && !seenNames.has(cap.toLowerCase())) {
        throw Object.assign(new Error(`Designated Captain "${cap}" must belong to the team roster.`), {
          statusCode: 400,
          code: 'CAPTAIN_NOT_IN_ROSTER',
        });
      }
      if (vc && !seenNames.has(vc.toLowerCase())) {
        throw Object.assign(new Error(`Designated Vice-Captain "${vc}" must belong to the team roster.`), {
          statusCode: 400,
          code: 'VICE_CAPTAIN_NOT_IN_ROSTER',
        });
      }
    }
  }

  async createTeam(userId: string, data: any) {
    const roster = Array.isArray(data.roster) ? data.roster : [];
    const resolvedCaptain = data.captainName || data.sportDetails?.captainName || null;
    const resolvedViceCaptain = data.viceCaptainName || data.sportDetails?.viceCaptainName || null;
    this.validateTeamLeadershipAndRoster(roster, resolvedCaptain, resolvedViceCaptain);

    if (data.requireRegisteredMembers) {
      const minRequired = this.getMinSquadSize(data.sport, data.sportDetails);
      if (roster.length < minRequired) {
        throw Object.assign(
          new Error(
            `${data.sport} requires at least ${minRequired} players (registered athletes or phone-invited players). You have ${roster.length}.`
          ),
          { statusCode: 400 }
        );
      }

      for (const m of roster) {
        const cleanPhone = String(m.usernameOrPhone || '').replace(/\D/g, '');
        if (!m.userId && !m.athleteProfileId) {
          if (m.isPhoneInvite && cleanPhone.length >= 10) {
            // Auto-resolve if this phone number is already registered
            const existingUser = await prisma.user.findFirst({
              where: { phone: { endsWith: cleanPhone.slice(-10) } },
            });
            const existingAthlete = await prisma.athleteProfile.findFirst({
              where: { contactPhone: { endsWith: cleanPhone.slice(-10) } },
            });
            if (existingUser) m.userId = existingUser.id;
            if (existingAthlete) m.athleteProfileId = existingAthlete.id;
            m.usernameOrPhone = cleanPhone.slice(-10);
            continue;
          }
          throw Object.assign(
            new Error(`Player "${m.playerName}" must be a registered member or invited with a valid 10-digit phone number.`),
            { statusCode: 400 }
          );
        }
        if (m.athleteProfileId) {
          const ap = await prisma.athleteProfile.findUnique({ where: { id: m.athleteProfileId } });
          if (!ap) {
            throw Object.assign(new Error(`Registered athlete profile not found for "${m.playerName}".`), { statusCode: 400 });
          }
        } else if (m.userId) {
          const u = await prisma.user.findUnique({ where: { id: m.userId } });
          if (!u) {
            throw Object.assign(new Error(`Registered user not found for "${m.playerName}".`), { statusCode: 400 });
          }
        }
      }
    }

    const team = await prisma.team.create({
      data: {
        name: data.name,
        shortCode: data.shortCode.toUpperCase(),
        sport: data.sport,
        city: data.city || 'Chennai',
        homeGround: data.homeGround || null,
        logoUrl: data.logoUrl || null,
        motto: data.motto || null,
        description: data.description || null,
        coachName: data.coachName || null,
        themeColor: data.themeColor || 'EMERALD_STRIKER',
        sportDetailsJson: JSON.stringify(data.sportDetails || {}),
        academyId: data.academyId || null,
        ownerUserId: userId,
        captainName: resolvedCaptain,
        viceCaptainName: resolvedViceCaptain,
        rosterJson: JSON.stringify(roster),
        members: {
          create: roster.map((m: any) => ({
            playerName: m.playerName,
            role: m.role || 'Player',
            jerseyNumber: m.jerseyNumber ? Number(m.jerseyNumber) : null,
            athleteProfileId: m.athleteProfileId || null,
            userId: m.userId || null,
            usernameOrPhone: m.usernameOrPhone || null,
            isActive: m.isActive !== false,
            eligibilityStatus: m.eligibilityStatus || 'ELIGIBLE',
          })),
        },
      },
      include: { members: true },
    });
    return {
      ...team,
      sportDetails: (() => {
        try { return JSON.parse(team.sportDetailsJson || '{}'); } catch { return {}; }
      })(),
      roster: JSON.parse(team.rosterJson || '[]'),
    };
  }

  async getTeamById(teamId: string) {
    const team = await prisma.team.findUnique({
      where: { id: teamId },
      include: { members: { where: { isActive: true }, orderBy: { joinedAt: 'asc' } } },
    });
    if (!team) {
      throw Object.assign(new Error('Team not found.'), { statusCode: 404, code: 'NOT_FOUND' });
    }

    const roster: any[] = (() => {
      try {
        return JSON.parse(team.rosterJson || '[]');
      } catch {
        return [];
      }
    })();

    const athleteIds = Array.from(
      new Set([
        ...team.members.map((m) => m.athleteProfileId),
        ...roster.map((r) => r.athleteProfileId),
      ].filter((id): id is string => Boolean(id)))
    );

    const athletes = athleteIds.length
      ? await prisma.athleteProfile.findMany({
          where: { id: { in: athleteIds } },
          select: {
            id: true,
            displayName: true,
            shareSlug: true,
            photoUrl: true,
            jerseyNumber: true,
            isVerified: true,
            athleteCode: true,
          },
        })
      : [];
    const athMap = new Map(athletes.map((a) => [a.id, a]));

    const enrichedRoster = (team.members.length > 0 ? team.members : roster).map((rawMember: any) => {
      const { usernameOrPhone, ...m } = rawMember;
      const ath = m.athleteProfileId ? athMap.get(m.athleteProfileId) : null;
      return {
        ...m,
        hasPhoneInvite: Boolean(usernameOrPhone),
        photoUrl: ath?.photoUrl || m.photoUrl || null,
        shareSlug: ath?.shareSlug || m.shareSlug || null,
        jerseyNumber: ath?.jerseyNumber ?? m.jerseyNumber ?? null,
        isVerified: ath?.isVerified ?? Boolean(m.isVerified),
        athleteCode: ath?.athleteCode || m.athleteCode || null,
      };
    });

    const recentMatches = await prisma.scoringMatch.findMany({
      where: {
        OR: [
          { team1Id: team.id },
          { team2Id: team.id },
          { team1Name: team.name },
          { team2Name: team.name },
        ],
      },
      orderBy: { updatedAt: 'desc' },
      take: 20,
    });

    const completed = recentMatches.filter((m) => m.status === MATCH_STATUS.COMPLETED || m.status === MATCH_STATUS.VERIFIED);
    const wins = completed.filter((m) => m.winnerName === team.name).length;
    const draws = completed.filter((m) => !m.winnerName).length;
    const losses = Math.max(0, completed.length - wins - draws);

    return {
      ...team,
      sportDetails: (() => {
        try { return JSON.parse(team.sportDetailsJson || '{}'); } catch { return {}; }
      })(),
      roster: enrichedRoster,
      stats: {
        played: completed.length,
        wins,
        losses,
        draws,
        totalFixtures: recentMatches.length,
      },
      recentMatches: recentMatches.map((m) => ({
        id: m.id,
        sport: m.sport,
        format: m.format,
        tournamentName: m.title,
        team1Name: m.team1Name,
        team1Score: m.team1ScoreDisplay,
        team2Name: m.team2Name,
        team2Score: m.team2ScoreDisplay,
        status: m.status,
        statusDetail: m.resultSummary || `${m.format} • ${m.venue}`,
        winnerName: m.winnerName,
        isVerified: m.isVerified,
        venue: m.venue,
        city: m.city,
        matchTime: m.scheduledAt,
        isScoringMatch: true,
      })),
    };
  }

  async updateTeamRoster(teamId: string, userId: string, userRole: string, data: any) {
    const team = await prisma.team.findUnique({ where: { id: teamId } });
    if (!team) {
      throw Object.assign(new Error('Team not found.'), { statusCode: 404, code: 'NOT_FOUND' });
    }
    const isAdmin = userRole === 'SUPER_ADMIN' || userRole === 'SPORTS_ADMIN';
    if (team.ownerUserId !== userId && !isAdmin) {
      throw Object.assign(new Error('Only the team owner or a sports admin can edit this team roster.'), {
        statusCode: 403,
        code: 'FORBIDDEN',
      });
    }

    const roster = Array.isArray(data.roster) ? data.roster : [];
    const nextCap = data.captainName !== undefined ? data.captainName : team.captainName;
    const nextVc = data.viceCaptainName !== undefined ? data.viceCaptainName : team.viceCaptainName;
    this.validateTeamLeadershipAndRoster(roster, nextCap, nextVc);

    for (const m of roster) {
      const digits = String(m.usernameOrPhone || '').replace(/\D/g, '');
      if (!m.userId && !m.athleteProfileId && m.isPhoneInvite && digits.length === 10) {
        const existingUser = await prisma.user.findFirst({ where: { phone: { endsWith: digits } } });
        const existingAthlete = await prisma.athleteProfile.findFirst({ where: { contactPhone: { endsWith: digits } } });
        if (existingUser) m.userId = existingUser.id;
        if (existingAthlete) m.athleteProfileId = existingAthlete.id;
        m.usernameOrPhone = digits;
      }
    }

    await prisma.$transaction(async (tx) => {
      const existingMembers = await tx.teamMember.findMany({ where: { teamId } });
      const activeMatchedIds = new Set<string>();
      const findMatch = (m: any) =>
        existingMembers.find(
          (em) =>
            !activeMatchedIds.has(em.id) &&
            ((m.athleteProfileId && em.athleteProfileId === m.athleteProfileId) ||
              em.playerName.trim().toLowerCase() === String(m.playerName || '').trim().toLowerCase())
        );

      for (const m of roster) {
        const matched = findMatch(m);
        if (matched) {
          activeMatchedIds.add(matched.id);
          await tx.teamMember.update({
            where: { id: matched.id },
            data: {
              playerName: m.playerName,
              role: m.role || 'Player',
              jerseyNumber: m.jerseyNumber ? Number(m.jerseyNumber) : null,
              athleteProfileId: m.athleteProfileId || matched.athleteProfileId || null,
              userId: m.userId || matched.userId || null,
              usernameOrPhone: m.usernameOrPhone || matched.usernameOrPhone || null,
              isActive: m.isActive !== false,
              leftAt: m.isActive === false ? new Date() : null,
              eligibilityStatus: m.eligibilityStatus || 'ELIGIBLE',
            },
          });
        } else {
          const created = await tx.teamMember.create({
            data: {
              teamId,
              playerName: m.playerName,
              role: m.role || 'Player',
              jerseyNumber: m.jerseyNumber ? Number(m.jerseyNumber) : null,
              athleteProfileId: m.athleteProfileId || null,
              userId: m.userId || null,
              usernameOrPhone: m.usernameOrPhone || null,
              isActive: m.isActive !== false,
              eligibilityStatus: m.eligibilityStatus || 'ELIGIBLE',
            },
          });
          activeMatchedIds.add(created.id);
        }
      }

      // Soft-deactivate departed members instead of deleting so team membership history stays intact
      const removedIds = existingMembers
        .filter((em) => em.isActive && !activeMatchedIds.has(em.id))
        .map((em) => em.id);
      if (removedIds.length > 0) {
        await tx.teamMember.updateMany({
          where: { id: { in: removedIds } },
          data: { isActive: false, leftAt: new Date() },
        });
      }

      await tx.team.update({
        where: { id: teamId },
        data: {
          captainName: data.captainName !== undefined ? data.captainName : team.captainName,
          viceCaptainName: data.viceCaptainName !== undefined ? data.viceCaptainName : team.viceCaptainName,
          coachName: data.coachName !== undefined ? data.coachName : team.coachName,
          sportDetailsJson: data.sportDetails ? JSON.stringify(data.sportDetails) : team.sportDetailsJson,
          rosterJson: JSON.stringify(roster),
        },
      });
    });

    return this.getTeamById(teamId);
  }

  /**
   * Platform-wide TEAM leaderboard from completed/verified scoring matches.
   * Points system (visible in the UI): Win = 3, Draw = 1, Loss = 0.
   * Score aggregates use the leading numeric score (runs for cricket-style
   * "186/4 (18.4 ov)" displays), so Diff is indicative across sports.
   */
  async getTeamLeaderboard(
    sport?: string,
    opts?: { format?: string; ballType?: string; region?: string; season?: string }
  ) {
    const POINTS = { win: 3, draw: 1, loss: 0 };
    const numericScore = (display?: string | null): number => {
      if (!display) return 0;
      const first = String(display).split(/[/(]/)[0].replace(/[^0-9.-]/g, '');
      const n = Number(first);
      return Number.isFinite(n) ? n : 0;
    };
    const canonicalBallType = (raw?: string | null): string => {
      const n = String(raw || '').toLowerCase().replace(/[^a-z]/g, '');
      if (['whiteleather', 'white', 'limitedovers'].includes(n)) return 'whiteleather';
      if (['redleather', 'red', 'redball'].includes(n)) return 'redleather';
      if (['pinkball', 'pink'].includes(n)) return 'pinkball';
      if (['hardtennis', 'hard'].includes(n)) return 'hardtennis';
      if (['softtennis', 'lighttennis', 'tennislight', 'soft'].includes(n)) return 'softtennis';
      return n;
    };
    const ballTypeOf = (rcJson?: string | null): string => {
      try { return String(JSON.parse(rcJson || '{}').ballType || ''); } catch { return ''; }
    };

    const scopedMatches = await prisma.scoringMatch.findMany({
      where: {
        status: { in: [MATCH_STATUS.COMPLETED, MATCH_STATUS.VERIFIED] },
        ...(sport && sport !== 'ALL' ? { sport } : {}),
        ...(opts?.season && /^\d{4}$/.test(opts.season) ? { scheduledAt: { startsWith: opts.season } } : {}),
      },
      select: {
        sport: true,
        format: true,
        city: true,
        venue: true,
        rulesConfigJson: true,
        scheduledAt: true,
        team1Id: true,
        team2Id: true,
        team1Name: true,
        team2Name: true,
        winnerName: true,
        team1ScoreDisplay: true,
        team2ScoreDisplay: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: 'asc' },
    });

    const facets = {
      formats: [...new Set(scopedMatches.map((m) => m.format).filter(Boolean))].sort(),
      ballTypes: [...new Set(scopedMatches.map((m) => ballTypeOf(m.rulesConfigJson)).filter(Boolean))].sort(),
      regions: [...new Set(scopedMatches.map((m) => m.city).filter(Boolean))].sort(),
      seasons: [...new Set(scopedMatches.map((m) => String(m.scheduledAt || '').match(/^\d{4}/)?.[0]).filter(Boolean) as string[])].sort().reverse(),
    };

    let matches = scopedMatches;
    if (opts?.format && opts.format !== 'ALL') {
      matches = matches.filter((m) => m.format === opts.format);
    }
    if (opts?.ballType && opts.ballType !== 'ALL') {
      const want = canonicalBallType(opts.ballType);
      matches = matches.filter((m) => canonicalBallType(ballTypeOf(m.rulesConfigJson)) === want);
    }
    if (opts?.region && opts.region !== 'ALL') {
      const needle = opts.region.trim().toLowerCase();
      matches = matches.filter(
        (m) => String(m.city || '').toLowerCase().includes(needle) || String(m.venue || '').toLowerCase().includes(needle)
      );
    }

    interface Row {
      teamId: string | null;
      name: string;
      sport: string;
      played: number;
      won: number;
      drawn: number;
      lost: number;
      points: number;
      scoreFor: number;
      scoreAgainst: number;
      form: string[];
      lastMatchAt: Date | null;
    }
    const table = new Map<string, Row>();
    const rowFor = (teamId: string | null, name: string, sportVal: string): Row => {
      const key = teamId || `${sportVal}:${name.toLowerCase()}`;
      let row = table.get(key);
      if (!row) {
        row = {
          teamId: teamId || null,
          name,
          sport: sportVal,
          played: 0, won: 0, drawn: 0, lost: 0, points: 0,
          scoreFor: 0, scoreAgainst: 0, form: [], lastMatchAt: null,
        };
        table.set(key, row);
      }
      return row;
    };

    for (const m of matches) {
      const r1 = rowFor(m.team1Id, m.team1Name, m.sport);
      const r2 = rowFor(m.team2Id, m.team2Name, m.sport);
      const s1 = numericScore(m.team1ScoreDisplay);
      const s2 = numericScore(m.team2ScoreDisplay);
      r1.played += 1; r2.played += 1;
      r1.scoreFor += s1; r1.scoreAgainst += s2;
      r2.scoreFor += s2; r2.scoreAgainst += s1;
      r1.lastMatchAt = m.updatedAt; r2.lastMatchAt = m.updatedAt;
      if (m.winnerName === m.team1Name) {
        r1.won += 1; r1.points += POINTS.win; r2.lost += 1; r2.points += POINTS.loss;
        r1.form.push('W'); r2.form.push('L');
      } else if (m.winnerName === m.team2Name) {
        r2.won += 1; r2.points += POINTS.win; r1.lost += 1; r1.points += POINTS.loss;
        r2.form.push('W'); r1.form.push('L');
      } else {
        r1.drawn += 1; r2.drawn += 1;
        r1.points += POINTS.draw; r2.points += POINTS.draw;
        r1.form.push('D'); r2.form.push('D');
      }
    }

    const leaders = [...table.values()]
      .filter((r) => r.played > 0)
      .sort((a, b) =>
        b.points - a.points ||
        b.won - a.won ||
        (b.scoreFor - b.scoreAgainst) - (a.scoreFor - a.scoreAgainst) ||
        a.name.localeCompare(b.name)
      )
      .map((r, idx) => ({
        rank: idx + 1,
        teamId: r.teamId,
        name: r.name,
        sport: r.sport,
        played: r.played,
        won: r.won,
        drawn: r.drawn,
        lost: r.lost,
        points: r.points,
        scoreFor: r.scoreFor,
        scoreAgainst: r.scoreAgainst,
        diff: r.scoreFor - r.scoreAgainst,
        form: [...r.form].slice(-5).reverse(),
        lastMatchAt: r.lastMatchAt,
      }));

    return { pointsSystem: POINTS, leaders, facets };
  }

  async getMatches(filters: { sport?: string; status?: string; tournamentId?: string; includeTest?: boolean }) {
    const where: any = {};
    if (filters.sport && filters.sport !== 'ALL') where.sport = filters.sport;
    if (filters.status && filters.status !== 'ALL') where.status = filters.status;
    if (filters.tournamentId) where.tournamentId = filters.tournamentId;

    const rows = await prisma.scoringMatch.findMany({
      where,
      orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
    });

    // Public hygiene (SG-UI-03/04): hide E2E/test fixtures from public lists
    // (includeTest=1 opts back in for staging/QA) and collapse duplicates so
    // the same fixture never renders twice.
    const visible = filters.includeTest
      ? rows
      : rows.filter((m) => !isTestMatchRecord({ title: m.title, team1Name: m.team1Name, team2Name: m.team2Name }));
    const deduped = dedupeMatches(visible as any[]);

    return deduped.map((m: any) => ({
      ...m,
      rulesConfig: JSON.parse(m.rulesConfigJson || '{}'),
      state: JSON.parse(m.stateJson || '{}'),
    }));
  }

  /**
   * Attach (or clear) the match highlight video URL. The video itself is
   * hosted externally (YouTube/Vimeo/direct file) — Sports Ghuru stores only
   * the link and deep-links moments to it via #t= offsets. Only the match
   * creator, assigned scorer, or a platform admin may set it.
   */
  async setHighlightVideo(matchId: string, url: string | null, actor: { userId: string; role: string }) {
    const match = await prisma.scoringMatch.findUnique({ where: { id: matchId } });
    if (!match) throw Object.assign(new Error('Match not found'), { statusCode: 404 });
    const isAdmin = ['SUPER_ADMIN', 'SPORTS_ADMIN'].includes(actor.role);
    const isCreator = match.createdByUserId === actor.userId;
    const isScorer = match.scorerUserId === actor.userId;
    if (!isAdmin && !isCreator && !isScorer) {
      throw Object.assign(new Error('Only the match creator, assigned scorer or an admin can attach a highlight video'), { statusCode: 403, code: 'FORBIDDEN' });
    }
    let cleanUrl: string | null = null;
    if (url) {
      cleanUrl = String(url).trim();
      if (cleanUrl.length > 500 || !/^https?:\/\/[^\s]+$/i.test(cleanUrl)) {
        throw Object.assign(new Error('Highlight video URL must be an http(s) link'), { statusCode: 400, code: 'VALIDATION_ERROR' });
      }
    }
    return prisma.scoringMatch.update({
      where: { id: matchId },
      data: { highlightVideoUrl: cleanUrl },
      select: { id: true, highlightVideoUrl: true },
    });
  }

  /**
   * Auto-generated highlights from the scorecard events (all 7 scoring sports).
   * This is deliberately event-derived — "AI narration over verified scoring
   * data" — not fabricated video. Each moment carries English + Tamil
   * captions ready for vertical reel overlays and WhatsApp/Instagram sharing.
   */
  async getMatchHighlights(matchId: string) {
    const match = await prisma.scoringMatch.findUnique({ where: { id: matchId } });
    if (!match) throw Object.assign(new Error('Match not found'), { statusCode: 404 });

    const events = await prisma.matchEvent.findMany({
      where: { matchId, isReverted: false },
      orderBy: { sequenceNo: 'asc' },
      take: 5000,
    });

    const sport = match.sport;
    const highlights: Array<Record<string, any>> = [];
    const batterRuns = new Map<string, number>();
    const milestoneHit = new Set<string>();
    const firstEventAt = events[0]?.createdAt ? new Date(events[0].createdAt).getTime() : null;
    const videoUrl: string | null = (match as any).highlightVideoUrl || null;
    const isEmbedPlatform = videoUrl ? /(youtube\.com|youtu\.be|vimeo\.com)/i.test(videoUrl) : false;

    const add = (ev: any, kind: string, labelEn: string, labelTa: string, detail?: string) => {
      const actor = ev.actorName || ev.secondaryActorName || 'Player';
      const seekOffsetSec =
        firstEventAt && ev.createdAt ? Math.max(0, Math.round((new Date(ev.createdAt).getTime() - firstEventAt) / 1000)) : null;
      highlights.push({
        kind,
        labelEn,
        labelTa,
        actorName: actor,
        teamName: ev.teamName || null,
        sequenceNo: ev.sequenceNo,
        commentary: ev.commentary,
        seekOffsetSec,
        watchUrl: videoUrl && !isEmbedPlatform && seekOffsetSec !== null ? `${videoUrl}#t=${seekOffsetSec}s` : videoUrl,
        captionEn: `${labelEn}: ${actor}${detail ? ` — ${detail}` : ''} (${ev.commentary})`,
        captionTa: `${labelTa}: ${actor}${detail ? ` — ${detail}` : ''}`,
        shareText: `${labelEn} by ${actor} for ${ev.teamName || ''} in ${match.team1Name} vs ${match.team2Name} — via Sports Ghuru`,
      });
    };

    for (const ev of events) {
      let payload: any = {};
      try { payload = JSON.parse(ev.payloadJson || '{}'); } catch {}
      const type = String(ev.eventType || '').toUpperCase();

      if (sport === 'Cricket' && type === 'BALL') {
        const runsOffBat = Number(payload.runsOffBat ?? 0);
        const striker = payload.striker || ev.actorName;
        if (striker && runsOffBat > 0) {
          const before = batterRuns.get(striker) || 0;
          const after = before + runsOffBat;
          batterRuns.set(striker, after);
          for (const mark of [50, 100]) {
            if (before < mark && after >= mark && !milestoneHit.has(`${striker}:${mark}`)) {
              milestoneHit.add(`${striker}:${mark}`);
              add(ev, mark === 100 ? 'CENTURY' : 'FIFTY', mark === 100 ? 'Century' : 'Fifty', mark === 100 ? 'சதம்' : 'அரைசதம்', `${after} runs`);
            }
          }
        }
        if (runsOffBat === 6) add(ev, 'SIX', 'Six', 'சிக்ஸ்', payload.shotZone || undefined);
        else if (runsOffBat === 4) add(ev, 'FOUR', 'Four', 'ஃபோர்', payload.shotZone || undefined);
        const commentaryLower = String(ev.commentary || '').toLowerCase();
        const isWicket = Boolean(payload.isWicket || payload.wicketType || type.includes('WICKET'))
          || /\b(bowled|caught|lbw|run out|stumped)\b/.test(commentaryLower);
        if (isWicket && (payload.dismissedBatter || payload.wicketType || /\bout\b/.test(commentaryLower))) {
          add(ev, 'WICKET', 'Wicket', 'விக்கெட்');
        }
        continue;
      }

      if (sport === 'Kabaddi') {
        if (type === 'SUPER_RAID') add(ev, 'SUPER_RAID', 'Super Raid', 'சூப்பர் ரெய்டு', `${ev.value} raid points`);
        else if (type === 'SUPER_TACKLE') add(ev, 'SUPER_TACKLE', 'Super Tackle', 'சூப்பர் டாக்கிள்');
        else if (type === 'ALL_OUT') add(ev, 'ALL_OUT', 'All Out', 'ஆல் அவுட்', `${ev.teamName || ''} clears the mat`);
        else if (type === 'RAID_POINT' && ev.value >= 3) add(ev, 'BIG_RAID', 'Big Raid', 'பெரிய ரெய்டு', `${ev.value} raid points`);
        continue;
      }

      if (sport === 'Football') {
        if (type === 'GOAL' || type === 'PENALTY_GOAL') add(ev, 'GOAL', 'Goal', 'கோல்');
        else if (type === 'OWN_GOAL') add(ev, 'OWN_GOAL', 'Own Goal', 'தன்னிலை கோல்');
        else if (type.includes('RED_CARD') || type.includes('SECOND_YELLOW')) add(ev, 'RED_CARD', 'Red Card', 'சிவப்பு அட்டை');
        else if (type.includes('PENALTY')) add(ev, 'PENALTY', 'Penalty', 'பெனால்டி');
        continue;
      }

      if (sport === 'Basketball') {
        if (type.includes('THREE')) add(ev, 'THREE', 'Three-pointer', 'மூன்று-புள்ளி ஷாட்');
        else if (type.includes('BLOCK') || type.includes('DUNK')) add(ev, type, type.replace(/_/g, ' '), 'சிறப்பு ஆட்டம்');
        continue;
      }

      if (sport === 'Volleyball') {
        if (type === 'ACE' || type.includes('SERVICE_ACE')) add(ev, 'ACE', 'Ace', 'ஏஸ் சர்வ்');
        else if (type.includes('BLOCK')) add(ev, 'BLOCK', 'Block', 'தடுப்பு');
        else if (type.includes('SPIKE') || type.includes('KILL')) add(ev, 'SPIKE', 'Power Spike', 'பவர் ஸ்பைக்');
        continue;
      }

      // Badminton / Tennis / generic fallback
      const shotType = String(payload.shotType || '').toUpperCase();
      if (type === 'ACE' || type.includes('SERVICE_ACE')) add(ev, 'ACE', 'Ace', 'ஏஸ்');
      else if (type.includes('SMASH') || shotType.includes('SMASH')) add(ev, 'SMASH', 'Smash Winner', 'ஸ்மாஷ் வின்னர்');
      else if (type === 'WINNER') add(ev, 'WINNER', 'Winner', 'வின்னர் ஷாட்');
    }

    // Football: tag the final goal as the match-winner when the margin is 1.
    if (sport === 'Football') {
      const goals = highlights.filter((h) => h.kind === 'GOAL');
      if (goals.length >= 2) goals[goals.length - 1].labelEn = 'Match-winning Goal';
    }

    const trustLevel = matchTrustLevel(match);
    return {
      matchId: match.id,
      title: match.title,
      sport,
      team1Name: match.team1Name,
      team2Name: match.team2Name,
      scoreSummary: match.resultSummary || `${match.team1ScoreDisplay} — ${match.team2ScoreDisplay}`,
      trustLevel,
      trustLabel: TRUST_META[trustLevel].label,
      highlightVideoUrl: videoUrl,
      sourceNote: 'Auto-generated from the scorecard events — moments, not video footage.',
      highlights: highlights.slice(0, 25),
      totalMoments: highlights.length,
    };
  }

  async getMatchById(id: string) {
    const match = await prisma.scoringMatch.findUnique({
      where: { id },
      include: {
        events: {
          orderBy: { sequenceNo: 'desc' },
        },
        lineups: {
          orderBy: { positionOrder: 'asc' },
        },
        corrections: {
          orderBy: { createdAt: 'desc' },
          take: 25,
        },
      },
    });

    if (!match) {
      throw Object.assign(new Error('Match not found'), { statusCode: 404 });
    }

    const rulesConfig = JSON.parse(match.rulesConfigJson || '{}');
    const ruleSnapshot = JSON.parse(match.ruleSnapshotJson || '{}');

    // Enrich squad members & lineups with live AthleteProfile photos, slugs, and verification
    const roster1: any[] = Array.isArray(rulesConfig.team1Roster) ? rulesConfig.team1Roster : [];
    const roster2: any[] = Array.isArray(rulesConfig.team2Roster) ? rulesConfig.team2Roster : [];
    const allIds = new Set<string>();
    const allNames = new Set<string>();
    for (const r of [...match.lineups, ...roster1, ...roster2]) {
      if (r.athleteProfileId) allIds.add(String(r.athleteProfileId));
      if (r.playerName) allNames.add(String(r.playerName).trim());
    }

    const teamIds = [match.team1Id, match.team2Id].filter(Boolean) as string[];
    const teamNames = [match.team1Name, match.team2Name].filter(Boolean);
    const [profiles, linkedTeams, tournamentRecord, tournamentTeams] = await Promise.all([
      allIds.size > 0 || allNames.size > 0
        ? prisma.athleteProfile.findMany({
            where: {
              OR: [
                ...(allIds.size > 0 ? [{ id: { in: Array.from(allIds) } }] : []),
                ...(allNames.size > 0 ? [{ displayName: { in: Array.from(allNames) } }] : []),
              ],
            },
            select: {
              id: true,
              userId: true,
              displayName: true,
              shareSlug: true,
              athleteCode: true,
              photoUrl: true,
              jerseyNumber: true,
              city: true,
              playerRegion: true,
              isVerified: true,
              sportProfiles: {
                where: { sport: match.sport },
                select: {
                  playingRole: true,
                  battingStyle: true,
                  bowlingStyle: true,
                  statsJson: true,
                },
              },
            },
          })
        : Promise.resolve([]),
      prisma.team.findMany({
        where: {
          OR: [
            ...(teamIds.length > 0 ? [{ id: { in: teamIds } }] : []),
            ...(teamNames.length > 0 ? [{ name: { in: teamNames }, sport: match.sport }] : []),
          ],
        },
        select: { id: true, name: true, shortCode: true, logoUrl: true, motto: true, themeColor: true },
      }),
      match.tournamentId
        ? prisma.tournament.findUnique({
            where: { id: match.tournamentId },
            select: { id: true, title: true, slug: true, logoUrl: true, logoConfigJson: true },
          })
        : Promise.resolve(null),
      match.tournamentId
        ? prisma.tournamentTeam.findMany({
            where: { tournamentId: match.tournamentId },
            select: { id: true, nameEn: true, logoUrl: true, jerseyColor: true },
          })
        : Promise.resolve([]),
    ]);

    const byId = new Map<string, any>();
    const byName = new Map<string, any>();
    for (const p of profiles) {
      byId.set(p.id, p);
      byName.set(String(p.displayName).trim().toLowerCase(), p);
    }

    const enrichPlayer = (rawEntry: any) => {
      const { usernameOrPhone, ...entry } = rawEntry || {};
      const prof =
        (entry.athleteProfileId ? byId.get(entry.athleteProfileId) : null) ||
        byName.get(String(entry.playerName || '').trim().toLowerCase());
      if (!prof) return { ...entry, hasPhoneInvite: Boolean(usernameOrPhone) };
      const sp = prof.sportProfiles?.[0];
      let spStats: Record<string, any> = {};
      try { spStats = JSON.parse(sp?.statsJson || '{}'); } catch {}
      return {
        ...entry,
        hasPhoneInvite: Boolean(usernameOrPhone),
        athleteProfileId: entry.athleteProfileId || prof.id,
        photoUrl: entry.photoUrl || prof.photoUrl || null,
        shareSlug: entry.shareSlug || prof.shareSlug || null,
        athleteCode: entry.athleteCode || prof.athleteCode || null,
        city: prof.city || null,
        playerRegion: prof.playerRegion || null,
        playingRole: sp?.playingRole || entry.role || null,
        battingStyle: sp?.battingStyle || null,
        bowlingStyle: sp?.bowlingStyle || null,
        isVerified: Boolean(prof.isVerified),
        jerseyNumber: entry.jerseyNumber ?? prof.jerseyNumber ?? null,
        matchesPlayed: Number(spStats.matchesPlayed || 0),
        mvpCount: Number(spStats.mvpCount || 0),
      };
    };

    const enrichedLineups = match.lineups.map(enrichPlayer);
    rulesConfig.team1Roster = roster1.map(enrichPlayer);
    rulesConfig.team2Roster = roster2.map(enrichPlayer);

    const findTeamMeta = (teamId?: string | null, teamName?: string | null) => {
      if (teamId) {
        const byIdHit = linkedTeams.find((t) => t.id === teamId);
        if (byIdHit) return byIdHit;
      }
      const norm = String(teamName || '').trim().toLowerCase();
      return linkedTeams.find((t) => t.name.trim().toLowerCase() === norm) || null;
    };
    const findTTeam = (teamName?: string | null) => {
      const norm = String(teamName || '').trim().toLowerCase();
      return tournamentTeams.find((t) => t.nameEn.trim().toLowerCase() === norm) || null;
    };

    const team1Meta = findTeamMeta(match.team1Id, match.team1Name);
    const team2Meta = findTeamMeta(match.team2Id, match.team2Name);
    const tTeam1 = findTTeam(match.team1Name);
    const tTeam2 = findTTeam(match.team2Name);

    const reports = await prisma.matchReport.findMany({
      where: { matchId: id },
      orderBy: { createdAt: 'desc' },
    });

    return {
      ...match,
      lineups: enrichedLineups,
      team1Meta,
      team2Meta,
      team1Logo: team1Meta?.logoUrl || tTeam1?.logoUrl || null,
      team2Logo: team2Meta?.logoUrl || tTeam2?.logoUrl || null,
      team1Short: team1Meta?.shortCode || null,
      team2Short: team2Meta?.shortCode || null,
      team1Color: team1Meta?.themeColor || tTeam1?.jerseyColor || null,
      team2Color: team2Meta?.themeColor || tTeam2?.jerseyColor || null,
      tournament: tournamentRecord,
      reports,
      rulesConfig,
      ruleSnapshot,
      state: JSON.parse(match.stateJson || '{}'),
      events: match.events.map((e) => ({
        ...e,
        payload: JSON.parse(e.payloadJson || '{}'),
      })),
    };
  }

  getRuleDefaults(sport: string, format = 'Standard', profileType?: string) {
    const engine = getSportEngine(sport);
    const prof = normalizeRuleProfileType(profileType);
    if (!engine) {
      return { sport, format, profileType: prof, rules: {} };
    }
    return {
      sport: engine.sport,
      version: engine.version,
      format,
      profileType: prof,
      rules: engine.getDefaultRules(format, prof),
    };
  }

  private async loadTeamEligibilityMap(match: { team1Id?: string | null; team2Id?: string | null }, db: any = prisma): Promise<Map<string, string>> {
    const map = new Map<string, string>();
    const teamIds = [match.team1Id, match.team2Id].filter(Boolean) as string[];
    if (teamIds.length === 0) return map;

    const members = await db.teamMember.findMany({
      where: { teamId: { in: teamIds } },
      select: { teamId: true, athleteProfileId: true, playerName: true, eligibilityStatus: true, isActive: true },
    });
    for (const mem of members) {
      const status = mem.isActive === false ? 'INACTIVE' : mem.eligibilityStatus || 'ELIGIBLE';
      const side = mem.teamId === match.team1Id ? 'TEAM1' : mem.teamId === match.team2Id ? 'TEAM2' : '';
      if (!side) continue;
      if (mem.athleteProfileId) map.set(`${side}:ATH:${mem.athleteProfileId}`, status);
      map.set(`${side}:NAME:${String(mem.playerName || '').trim().toLowerCase()}`, status);
    }
    return map;
  }

  private buildContext(match: any, lineups: any[] = [], eligibilityMap?: Map<string, string>): MatchEngineContext {
    const rulesConfig = JSON.parse(match.rulesConfigJson || '{}');
    const ruleSnapshot = JSON.parse(match.ruleSnapshotJson || '{}');
    const prof = normalizeRuleProfileType(match.ruleProfileType || rulesConfig.ruleProfileType);
    const toLineup = (side: string, _teamName: string): LineupPlayerInput[] => {
      const dbRows = lineups.filter((l) => l.teamSide === side);
      if (dbRows.length > 0) {
        return dbRows.map((r) => {
          const teamElig =
            (r.athleteProfileId && eligibilityMap?.get(`${side}:ATH:${r.athleteProfileId}`)) ||
            eligibilityMap?.get(`${side}:NAME:${String(r.playerName || '').trim().toLowerCase()}`);
          const resolvedElig = r.lineupStatus === 'INELIGIBLE' ? 'INELIGIBLE' : teamElig || 'ELIGIBLE';
          return {
            playerName: r.playerName,
            athleteProfileId: r.athleteProfileId,
            userId: r.userId,
            usernameOrPhone: r.usernameOrPhone,
            jerseyNumber: r.jerseyNumber,
            role: r.role,
            isCaptain: Boolean(r.isCaptain),
            isViceCaptain: Boolean(r.isViceCaptain),
            isWicketkeeper: Boolean(r.isWicketkeeper),
            isLibero: Boolean(r.isLibero),
            lineupStatus: r.lineupStatus,
            positionOrder: r.positionOrder,
            eligibilityStatus: resolvedElig,
          };
        });
      }
      return [];
    };

    return {
      matchId: match.id,
      sport: match.sport,
      format: match.format,
      status: match.status,
      team1Name: match.team1Name,
      team2Name: match.team2Name,
      rulesConfig,
      ruleProfileType: prof,
      ruleSnapshot: Object.keys(ruleSnapshot).length > 0 ? ruleSnapshot : (getSportEngine(match.sport)?.getDefaultRules(match.format, prof, rulesConfig) || rulesConfig),
      team1Lineup: toLineup('TEAM1', match.team1Name),
      team2Lineup: toLineup('TEAM2', match.team2Name),
      events: match.events || [],
      state: JSON.parse(match.stateJson || '{}'),
      stateVersion: match.stateVersion || 1,
      lineupConfirmed: Boolean(match.lineupConfirmed),
      tossWinner: match.tossWinner ?? rulesConfig.tossWinner ?? null,
      tossDecision: match.tossDecision ?? rulesConfig.tossDecision ?? null,
    };
  }

  async createMatch(userId: string, data: any) {
    const rulesConfig = {
      ...(data.rulesConfig || (data.sport === 'Cricket' ? { overs: data.format === 'T10' ? 10 : data.format === 'ODI' ? 50 : 20 } : {})),
    };
    const ruleProfileType = normalizeRuleProfileType(data.ruleProfileType || rulesConfig.ruleProfileType);
    const engine = getSportEngine(data.sport);
    if (!engine) {
      throw Object.assign(
        new Error(`Scoring matches are only supported for: Cricket, Football, Basketball, Volleyball, Kabaddi, Badminton, Tennis. "${data.sport}" has no scoring engine.`),
        { statusCode: 400, code: 'UNSUPPORTED_SPORT' }
      );
    }
    const ruleSnapshot = engine.getDefaultRules(data.format || 'T20', ruleProfileType, rulesConfig);

    // Duplicate-fixture guard (SG-UI-04): the same fixture (sport + both teams
    // + scheduled slot) can only be created once. Scoped to real matches:
    // test/E2E fixtures reuse fixed slots on every QA run by design.
    const incomingIsTest =
      isTestMatchRecord({ title: data.title, team1Name: data.team1Name, team2Name: data.team2Name });
    if (!incomingIsTest && data.team1Name && data.team2Name && data.scheduledAt) {
      const duplicate = await prisma.scoringMatch.findFirst({
        where: {
          sport: data.sport,
          scheduledAt: String(data.scheduledAt),
          team1Name: { equals: String(data.team1Name), mode: 'insensitive' },
          team2Name: { equals: String(data.team2Name), mode: 'insensitive' },
        },
        select: { id: true },
      });
      if (duplicate) {
        throw Object.assign(
          new Error('A match with these teams is already scheduled at this time. Open the existing fixture instead of creating a duplicate.'),
          { statusCode: 409, code: 'DUPLICATE_MATCH' }
        );
      }
    }

    // Registered-team sport integrity: a Kabaddi match can never be played by
    // cricket teams (and vice versa), whether or not the caller set
    // requireRegisteredTeams. IDs are authoritative when present.
    if (data.team1Id || data.team2Id) {
      const presentIds = [data.team1Id, data.team2Id].filter(Boolean) as string[];
      const foundTeams = await prisma.team.findMany({
        where: { id: { in: presentIds } },
        select: { id: true, name: true, sport: true, logoUrl: true, shortCode: true, captainName: true, viceCaptainName: true },
      });
      const byId = new Map(foundTeams.map((t) => [t.id, t]));
      for (const id of presentIds) {
        const team = byId.get(id);
        if (!team) {
          throw Object.assign(new Error('Selected registered team could not be found.'), { statusCode: 404, code: 'TEAM_NOT_FOUND' });
        }
        if (team.sport.trim().toLowerCase() !== String(data.sport).trim().toLowerCase()) {
          throw Object.assign(
            new Error(`"${team.name}" is a ${team.sport} team and cannot play in a ${data.sport} match. Select ${data.sport} teams only.`),
            { statusCode: 400, code: 'SPORT_TEAM_MISMATCH' }
          );
        }
      }
      const t1 = data.team1Id ? byId.get(data.team1Id) : undefined;
      const t2 = data.team2Id ? byId.get(data.team2Id) : undefined;
      if (t1) {
        data.team1Name = data.team1Name || t1.name;
        rulesConfig.team1Logo = rulesConfig.team1Logo || t1.logoUrl || null;
        rulesConfig.team1Short = rulesConfig.team1Short || t1.shortCode;
        rulesConfig.team1Captain = rulesConfig.team1Captain || t1.captainName;
        rulesConfig.team1ViceCaptain = rulesConfig.team1ViceCaptain || t1.viceCaptainName;
      }
      if (t2) {
        data.team2Name = data.team2Name || t2.name;
        rulesConfig.team2Logo = rulesConfig.team2Logo || t2.logoUrl || null;
        rulesConfig.team2Short = rulesConfig.team2Short || t2.shortCode;
        rulesConfig.team2Captain = rulesConfig.team2Captain || t2.captainName;
        rulesConfig.team2ViceCaptain = rulesConfig.team2ViceCaptain || t2.viceCaptainName;
      }
    }

    if (data.requireRegisteredTeams) {
      if (!data.team1Id || !data.team2Id) {
        throw Object.assign(new Error('Both Home and Away teams must be registered Sports Ghuru teams.'), {
          statusCode: 400,
          code: 'REGISTERED_TEAMS_REQUIRED',
        });
      }
      if (data.team1Id === data.team2Id) {
        throw Object.assign(new Error('Home and Away teams must be different registered teams.'), {
          statusCode: 400,
          code: 'SAME_TEAMS',
        });
      }
      const [t1, t2] = await Promise.all([
        prisma.team.findUnique({ where: { id: data.team1Id }, include: { members: true } }),
        prisma.team.findUnique({ where: { id: data.team2Id }, include: { members: true } }),
      ]);
      if (!t1 || !t2) {
        throw Object.assign(new Error('Selected registered team could not be found.'), { statusCode: 404 });
      }
      rulesConfig.team1Logo = t1.logoUrl || null;
      rulesConfig.team2Logo = t2.logoUrl || null;
      rulesConfig.team1Short = t1.shortCode;
      rulesConfig.team2Short = t2.shortCode;
      rulesConfig.team1Captain = rulesConfig.team1Captain || t1.captainName;
      rulesConfig.team2Captain = rulesConfig.team2Captain || t2.captainName;
      rulesConfig.team1ViceCaptain = rulesConfig.team1ViceCaptain || t1.viceCaptainName;
      rulesConfig.team2ViceCaptain = rulesConfig.team2ViceCaptain || t2.viceCaptainName;
      if (!Array.isArray(rulesConfig.team1Roster) || rulesConfig.team1Roster.length === 0) {
        rulesConfig.team1Roster = JSON.parse(t1.rosterJson || '[]');
      }
      if (!Array.isArray(rulesConfig.team2Roster) || rulesConfig.team2Roster.length === 0) {
        rulesConfig.team2Roster = JSON.parse(t2.rosterJson || '[]');
      }
    }

    let targetInitialStatus: string = data.status === MATCH_STATUS.DRAFT ? MATCH_STATUS.DRAFT : MATCH_STATUS.SCHEDULED;
    const initialComputed = computeMatchState(
      data.sport,
      data.team1Name,
      data.team2Name,
      data.format || 'T20',
      rulesConfig,
      [],
      targetInitialStatus,
      {
        ruleProfileType,
        ruleSnapshot,
        tossWinner: data.tossWinner ?? rulesConfig.tossWinner ?? null,
        tossDecision: data.tossDecision ?? rulesConfig.tossDecision ?? null,
      }
    );

    const buildLineupRows = (rosterArr: any[], side: 'TEAM1' | 'TEAM2', teamName: string, capName?: string | null, vcName?: string | null) =>
      (Array.isArray(rosterArr) ? rosterArr : []).map((r: any, idx: number) => ({
        teamSide: side,
        teamName,
        playerName: r.playerName,
        athleteProfileId: r.athleteProfileId || null,
        userId: r.userId || null,
        usernameOrPhone: r.usernameOrPhone || null,
        jerseyNumber: r.jerseyNumber ? Number(r.jerseyNumber) : null,
        role: r.role || 'Player',
        isCaptain: Boolean(r.isCaptain) || (capName ? r.playerName === capName : idx === 0),
        isViceCaptain: Boolean(r.isViceCaptain) || (vcName ? r.playerName === vcName : false),
        isWicketkeeper: Boolean(r.isWicketkeeper) || String(r.role || '').toLowerCase().includes('keeper'),
        isLibero: Boolean(r.isLibero) || String(r.role || '').toLowerCase().includes('libero'),
        lineupStatus: r.isSub ? 'SUBSTITUTE' : 'STARTING',
        positionOrder: idx,
      }));

    const t1Rows = buildLineupRows(rulesConfig.team1Roster, 'TEAM1', data.team1Name, rulesConfig.team1Captain, rulesConfig.team1ViceCaptain);
    const t2Rows = buildLineupRows(rulesConfig.team2Roster, 'TEAM2', data.team2Name, rulesConfig.team2Captain, rulesConfig.team2ViceCaptain);

    // A match is only "lineup confirmed" when BOTH supplied rosters pass the
    // sport engine's starting-lineup rules (exact starters, captain, keeper…).
    // Partial/incomplete rosters downgrade the match to SETUP so it cannot be
    // started until lineups are properly confirmed via /lineup/confirm.
    const hasAnyRosterRows = t1Rows.length > 0 || t2Rows.length > 0;
    let computedLineupConfirmed = false;
    if (engine && hasAnyRosterRows) {
      const v1 = engine.validateStartingLineup(t1Rows as any, ruleSnapshot, data.team1Name);
      const v2 = engine.validateStartingLineup(t2Rows as any, ruleSnapshot, data.team2Name);
      computedLineupConfirmed = v1.valid && v2.valid;
      if (!computedLineupConfirmed && targetInitialStatus !== MATCH_STATUS.DRAFT) {
        targetInitialStatus = MATCH_STATUS.SETUP;
      }
    }

    const created = await prisma.scoringMatch.create({
      data: {
        title: data.title,
        sport: data.sport,
        format: data.format || 'T20',
        competitionCategory: data.competitionCategory || 'Open',
        venue: data.venue,
        city: data.city || 'Chennai',
        scheduledAt: data.scheduledAt,
        status: targetInitialStatus,
        tournamentId: data.tournamentId || null,
        tournamentFixtureId: data.tournamentFixtureId || null,
        academyId: data.academyId || null,
        createdByUserId: userId,
        scorerUserId: data.scorerUserId || userId,
        refereeName: data.refereeName || rulesConfig.refereeName || null,
        umpire1Name: data.umpire1Name || rulesConfig.umpire1Name || null,
        umpire2Name: data.umpire2Name || rulesConfig.umpire2Name || null,
        scorerName: data.scorerName || rulesConfig.scorerName || null,
        team1Id: data.team1Id || null,
        team2Id: data.team2Id || null,
        team1Name: data.team1Name,
        team2Name: data.team2Name,
        team1ScoreDisplay: initialComputed.team1ScoreDisplay,
        team2ScoreDisplay: initialComputed.team2ScoreDisplay,
        rulesConfigJson: JSON.stringify(rulesConfig),
        ruleProfileType,
        ruleSnapshotJson: JSON.stringify(ruleSnapshot),
        stateJson: JSON.stringify(initialComputed.state),
        stateVersion: 1,
        lineupConfirmed: computedLineupConfirmed,
        tossWinner: data.tossWinner ?? rulesConfig.tossWinner ?? null,
        tossDecision: data.tossDecision ?? rulesConfig.tossDecision ?? null,
        lineups: (t1Rows.length + t2Rows.length) > 0 ? { create: [...t1Rows, ...t2Rows] } : undefined,
      },
      include: { lineups: true },
    });

    return {
      ...created,
      rulesConfig,
      ruleSnapshot,
      state: initialComputed.state,
    };
  }

  async confirmMatchLineup(
    matchId: string,
    userId: string,
    userRole: string,
    payload: {
      team1Lineup: LineupPlayerInput[];
      team2Lineup: LineupPlayerInput[];
      tossWinner?: string | null;
      tossDecision?: string | null;
    }
  ) {
    const updatedId = await prisma.$transaction(async (tx) => {
      const match = await tx.scoringMatch.findUnique({
        where: { id: matchId },
        include: { events: true, lineups: true },
      });
      if (!match) throw Object.assign(new Error('Match not found'), { statusCode: 404 });
      await this.assertCanScoreMatch(match, userId, userRole);

      const eligibilityMap = await this.loadTeamEligibilityMap(match, tx);
      const t1AthleteIds = new Set(payload.team1Lineup.map((p) => p.athleteProfileId).filter(Boolean) as string[]);
      for (const p of payload.team2Lineup) {
        if (p.athleteProfileId && t1AthleteIds.has(p.athleteProfileId)) {
          throw Object.assign(
            new Error(`Player "${p.playerName}" cannot appear in both ${match.team1Name} and ${match.team2Name} lineups.`),
            { statusCode: 400, code: 'DUPLICATE_CROSS_TEAM_PLAYER' }
          );
        }
      }

      const enrichLineupEligibility = (side: 'TEAM1' | 'TEAM2', arr: LineupPlayerInput[]) =>
        arr.map((p) => {
          const teamElig =
            (p.athleteProfileId && eligibilityMap.get(`${side}:ATH:${p.athleteProfileId}`)) ||
            eligibilityMap.get(`${side}:NAME:${p.playerName.trim().toLowerCase()}`);
          return {
            ...p,
            eligibilityStatus: p.lineupStatus === 'INELIGIBLE' ? 'INELIGIBLE' : teamElig || p.eligibilityStatus || 'ELIGIBLE',
          };
        });

      const t1Enriched = enrichLineupEligibility('TEAM1', payload.team1Lineup);
      const t2Enriched = enrichLineupEligibility('TEAM2', payload.team2Lineup);

      // Verify athleteProfileIds exist if provided
      const allAthIds = Array.from(
        new Set([...t1Enriched, ...t2Enriched].map((p) => p.athleteProfileId).filter(Boolean) as string[])
      );
      if (allAthIds.length > 0) {
        const foundAthletes = await tx.athleteProfile.findMany({
          where: { id: { in: allAthIds } },
          select: { id: true },
        });
        if (foundAthletes.length !== allAthIds.length) {
          throw Object.assign(new Error('One or more referenced Sports Ghuru athlete IDs do not exist.'), {
            statusCode: 400,
            code: 'INVALID_ATHLETE_REFERENCE',
          });
        }
      }

      const engine = getSportEngine(match.sport);
      const rulesConfig = JSON.parse(match.rulesConfigJson || '{}');
      const snapshot = JSON.parse(match.ruleSnapshotJson || '{}');
      const rules = Object.keys(snapshot).length > 0 ? snapshot : rulesConfig;

      if (engine) {
        const v1 = engine.validateStartingLineup(t1Enriched, rules, match.team1Name);
        if (!v1.valid) throw Object.assign(new Error(v1.message), { statusCode: 400, code: v1.code });
        const v2 = engine.validateStartingLineup(t2Enriched, rules, match.team2Name);
        if (!v2.valid) throw Object.assign(new Error(v2.message), { statusCode: 400, code: v2.code });
      }

      await tx.matchLineupPlayer.deleteMany({ where: { matchId } });
      await tx.matchLineupPlayer.createMany({
        data: [
          ...payload.team1Lineup.map((p, idx) => ({
            matchId,
            teamSide: 'TEAM1',
            teamName: match.team1Name,
            playerName: p.playerName,
            athleteProfileId: p.athleteProfileId || null,
            userId: p.userId || null,
            usernameOrPhone: p.usernameOrPhone || null,
            jerseyNumber: p.jerseyNumber ? Number(p.jerseyNumber) : null,
            role: p.role || 'Player',
            isCaptain: Boolean(p.isCaptain),
            isViceCaptain: Boolean(p.isViceCaptain),
            isWicketkeeper: Boolean(p.isWicketkeeper),
            isLibero: Boolean(p.isLibero),
            lineupStatus: p.lineupStatus || 'STARTING',
            positionOrder: p.positionOrder ?? idx,
          })),
          ...payload.team2Lineup.map((p, idx) => ({
            matchId,
            teamSide: 'TEAM2',
            teamName: match.team2Name,
            playerName: p.playerName,
            athleteProfileId: p.athleteProfileId || null,
            userId: p.userId || null,
            usernameOrPhone: p.usernameOrPhone || null,
            jerseyNumber: p.jerseyNumber ? Number(p.jerseyNumber) : null,
            role: p.role || 'Player',
            isCaptain: Boolean(p.isCaptain),
            isViceCaptain: Boolean(p.isViceCaptain),
            isWicketkeeper: Boolean(p.isWicketkeeper),
            isLibero: Boolean(p.isLibero),
            lineupStatus: p.lineupStatus || 'STARTING',
            positionOrder: p.positionOrder ?? idx,
          })),
        ],
      });

      const computed = computeMatchState(
        match.sport,
        match.team1Name,
        match.team2Name,
        match.format,
        rulesConfig,
        match.events,
        match.status === MATCH_STATUS.DRAFT || match.status === MATCH_STATUS.SETUP ? MATCH_STATUS.LINEUP_CONFIRMED : match.status,
        {
          matchId: match.id,
          ruleProfileType: normalizeRuleProfileType(match.ruleProfileType),
          ruleSnapshot: rules,
          team1Lineup: t1Enriched,
          team2Lineup: t2Enriched,
          lineupConfirmed: true,
          tossWinner: payload.tossWinner ?? match.tossWinner,
          tossDecision: payload.tossDecision ?? match.tossDecision,
          stateVersion: (match.stateVersion || 1) + 1,
        }
      );

      await tx.scoringMatch.update({
        where: { id: matchId },
        data: {
          lineupConfirmed: true,
          tossWinner: payload.tossWinner ?? match.tossWinner,
          tossDecision: payload.tossDecision ?? match.tossDecision,
          status: match.status === MATCH_STATUS.DRAFT || match.status === MATCH_STATUS.SETUP ? MATCH_STATUS.LINEUP_CONFIRMED : match.status,
          stateJson: JSON.stringify(computed.state),
          team1ScoreDisplay: computed.team1ScoreDisplay,
          team2ScoreDisplay: computed.team2ScoreDisplay,
          stateVersion: (match.stateVersion || 1) + 1,
        },
      });
      return matchId;
    });

    const latest = await this.getMatchById(updatedId);
    matchStreamEmitter.emit(`match:${updatedId}`, latest);
    return latest;
  }

  /** Server-authoritative random coin flip (Phase 2 benchmark toss). */
  async flipToss(
    matchId: string,
    userId: string,
    userRole: string,
    payload: {
      callingTeam: 'TEAM1' | 'TEAM2';
      callChoice: CoinFace;
      correctionReason?: string;
    }
  ) {
    if (payload.callingTeam !== 'TEAM1' && payload.callingTeam !== 'TEAM2') {
      throw Object.assign(new Error('Calling team must be TEAM1 or TEAM2.'), {
        statusCode: 400,
        code: 'INVALID_CALLING_TEAM',
      });
    }
    if (payload.callChoice !== 'heads' && payload.callChoice !== 'tails') {
      throw Object.assign(new Error('Call choice must be heads or tails.'), {
        statusCode: 400,
        code: 'INVALID_CALL_CHOICE',
      });
    }

    return prisma.$transaction(async (tx) => {
      const match = await tx.scoringMatch.findUnique({
        where: { id: matchId },
        include: { events: { orderBy: { sequenceNo: 'asc' } } },
      });
      if (!match) throw Object.assign(new Error('Match not found'), { statusCode: 404 });
      await this.assertCanScoreMatch(match, userId, userRole);

      const nonSetupEvents = match.events.filter(
        (e) => !e.isReverted && !['SET_PLAYERS', 'TOSS'].includes(e.eventType)
      );
      if (nonSetupEvents.length > 0) {
        throw Object.assign(
          new Error('Cannot re-flip the toss after live scoring has already begun.'),
          { statusCode: 400, code: 'TOSS_LOCKED' }
        );
      }

      const rulesConfig = JSON.parse(match.rulesConfigJson || '{}');
      const prevToss = rulesConfig.serverToss || null;
      const isCorrection = Boolean(prevToss || rulesConfig.tossWinner);
      const reason = String(payload.correctionReason || '').trim();
      if (isCorrection && reason.length < 5) {
        throw Object.assign(
          new Error('Please enter a short reason (at least 5 characters) to re-flip the toss.'),
          { statusCode: 400, code: 'TOSS_CORRECTION_REASON_REQUIRED' }
        );
      }

      const result = computeServerTossResult({
        callingTeam: payload.callingTeam,
        callChoice: payload.callChoice,
        team1Name: match.team1Name,
        team2Name: match.team2Name,
      });

      const flippedAt = new Date().toISOString();
      const serverToss = {
        mode: 'DIGITAL',
        callingTeam: payload.callingTeam,
        callChoice: payload.callChoice,
        landedSide: result.landedSide,
        winnerSide: result.winnerSide,
        tossWinner: result.tossWinner,
        proofCode: result.proofCode,
        flippedAt,
        flippedByUserId: userId,
        isCorrection,
        correctionReason: isCorrection ? reason : null,
      };
      rulesConfig.serverToss = serverToss;
      rulesConfig.tossWinner = result.tossWinner;

      await tx.scoringMatch.update({
        where: { id: matchId },
        data: { rulesConfigJson: JSON.stringify(rulesConfig) },
      });

      await recordAuditLog({
        userId,
        action: isCorrection ? 'TOSS_REFLIPPED_CORRECTION' : 'TOSS_FLIPPED',
        resourceType: 'ScoringMatch',
        resourceId: matchId,
        details: {
          previous: prevToss,
          next: serverToss,
          reason: isCorrection ? reason : 'Initial server coin flip',
        },
      });

      return serverToss;
    });
  }

  async recordToss(
    matchId: string,
    userId: string,
    userRole: string,
    payload: {
      tossWinner: string;
      tossDecision: string;
      striker?: string;
      nonStriker?: string;
      bowler?: string;
      mode?: 'DIGITAL' | 'PHYSICAL';
      proofCode?: string;
      correctionReason?: string;
    }
  ) {
    await prisma.$transaction(async (tx) => {
      const match = await tx.scoringMatch.findUnique({
        where: { id: matchId },
        include: { events: { orderBy: { sequenceNo: 'asc' } }, lineups: true },
      });
      if (!match) throw Object.assign(new Error('Match not found'), { statusCode: 404 });
      await this.assertCanScoreMatch(match, userId, userRole);

      const nonSetupEvents = match.events.filter(
        (e) => !e.isReverted && !['SET_PLAYERS', 'TOSS'].includes(e.eventType)
      );
      if (nonSetupEvents.length > 0) {
        throw Object.assign(
          new Error('Cannot change toss winner/decision after live scoring has already begun.'),
          { statusCode: 400, code: 'TOSS_LOCKED' }
        );
      }

      if (payload.tossWinner !== match.team1Name && payload.tossWinner !== match.team2Name) {
        throw Object.assign(new Error('Toss winner must be one of the competing teams.'), {
          statusCode: 400,
          code: 'INVALID_TOSS_WINNER',
        });
      }

      // Sport-specific toss decisions for ALL sports (canonical stored values;
      // legacy free-text labels like "Bat First" / "Raid First" are accepted
      // via aliases so older clients keep working).
      const TOSS_ALIASES: Record<string, Record<string, string>> = {
        cricket: { bat: 'bat', batfirst: 'bat', bowl: 'bowl', bowlfirst: 'bowl', field: 'bowl', fieldfirst: 'bowl' },
        football: { kickoff: 'kickoff', takekickoff: 'kickoff', firstkickoff: 'kickoff', ends: 'ends', chooseends: 'ends', choosends: 'ends' },
        basketball: { possession: 'possession', firstpossession: 'possession', defer: 'defer', ends: 'defer' },
        volleyball: { serve: 'serve', servefirst: 'serve', receive: 'receive', receiving: 'receive' },
        kabaddi: { raid: 'raid', raidfirst: 'raid', firstraid: 'raid', court: 'court', choosecourt: 'court', defendfirst: 'court', defend: 'court' },
        badminton: { serve: 'serve', servefirst: 'serve', ends: 'ends', chooseends: 'ends' },
        tennis: { serve: 'serve', servefirst: 'serve', receive: 'receive', return: 'receive', receiving: 'receive' },
      };
      const sportKey = Object.keys(TOSS_ALIASES).find((k) => k === match.sport.trim().toLowerCase()) || '';
      const aliasMap = TOSS_ALIASES[sportKey];
      const normalizedDecision = String(payload.tossDecision || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const tossDecision = aliasMap ? aliasMap[normalizedDecision] : payload.tossDecision;
      if (aliasMap && !tossDecision) {
        throw Object.assign(
          new Error(
            `Invalid toss decision for ${match.sport}. Valid choices: ${[...new Set(Object.values(aliasMap))].join(', ')}.`
          ),
          { statusCode: 400, code: 'INVALID_TOSS_DECISION' }
        );
      }

      const rulesConfig = JSON.parse(match.rulesConfigJson || '{}');
      const prevTossWinner = rulesConfig.tossWinner || null;
      const prevTossDecision = rulesConfig.tossDecision || null;
      const changedExisting =
        Boolean(prevTossWinner && prevTossWinner !== payload.tossWinner) ||
        Boolean(prevTossDecision && prevTossDecision !== tossDecision);
      const correctionReason = String(payload.correctionReason || '').trim();
      if (changedExisting && correctionReason.length < 5) {
        throw Object.assign(
          new Error('Please enter a short reason (at least 5 characters) to update an existing toss.'),
          { statusCode: 400, code: 'TOSS_CORRECTION_REASON_REQUIRED' }
        );
      }

      rulesConfig.tossWinner = payload.tossWinner;
      rulesConfig.tossDecision = tossDecision;
      if (!rulesConfig.serverToss || payload.mode === 'PHYSICAL') {
        rulesConfig.serverToss = {
          ...(rulesConfig.serverToss || {}),
          mode: payload.mode === 'PHYSICAL' ? 'PHYSICAL' : rulesConfig.serverToss?.mode || 'DIGITAL',
          tossWinner: payload.tossWinner,
          tossDecision,
          proofCode:
            rulesConfig.serverToss?.proofCode ||
            payload.proofCode ||
            generateTossProofCode(payload.mode === 'PHYSICAL' ? 'PHYSICAL' : 'DIGITAL'),
          recordedAt: new Date().toISOString(),
          recordedByUserId: userId,
        };
      } else {
        rulesConfig.serverToss = {
          ...rulesConfig.serverToss,
          tossDecision,
          recordedAt: new Date().toISOString(),
        };
      }

      if (changedExisting) {
        await recordAuditLog({
          userId,
          action: 'TOSS_CORRECTED',
          resourceType: 'ScoringMatch',
          resourceId: matchId,
          details: {
            previous: { tossWinner: prevTossWinner, tossDecision: prevTossDecision },
            next: { tossWinner: payload.tossWinner, tossDecision },
            reason: correctionReason,
          },
        });
      }

      const updatedEvents = [...match.events];
      // Opening-player assignment is a cricket-only concept; other sports
      // record just the toss winner + decision.
      if (sportKey === 'cricket' && (payload.striker || payload.nonStriker || payload.bowler)) {
        const nextSeq = (match.events[match.events.length - 1]?.sequenceNo || 0) + 1;
        const openerEv = await tx.matchEvent.create({
          data: {
            matchId,
            sequenceNo: nextSeq,
            sport: match.sport,
            eventType: 'SET_PLAYERS',
            actorName: payload.striker || null,
            secondaryActorName: payload.bowler || null,
            teamName: null,
            value: 0,
            payloadJson: JSON.stringify({
              striker: payload.striker,
              nonStriker: payload.nonStriker,
              bowler: payload.bowler,
            }),
            commentary: `Toss: ${payload.tossWinner} elected to ${tossDecision}. Openers: ${payload.striker || ''} & ${payload.nonStriker || ''}, Bowler: ${payload.bowler || ''}`,
            recordedByUserId: userId,
          },
        });
        updatedEvents.push(openerEv);
      }

      const snapshot = JSON.parse(match.ruleSnapshotJson || '{}');
      const rules = Object.keys(snapshot).length > 0 ? snapshot : rulesConfig;
      const computed = computeMatchState(
        match.sport,
        match.team1Name,
        match.team2Name,
        match.format,
        rulesConfig,
        updatedEvents,
        match.status,
        {
          matchId: match.id,
          ruleProfileType: normalizeRuleProfileType(match.ruleProfileType),
          ruleSnapshot: rules,
          team1Lineup: match.lineups.filter((l) => l.teamSide === 'TEAM1') as any,
          team2Lineup: match.lineups.filter((l) => l.teamSide === 'TEAM2') as any,
          lineupConfirmed: match.lineupConfirmed,
          tossWinner: payload.tossWinner,
          tossDecision,
          stateVersion: (match.stateVersion || 1) + 1,
        }
      );

      await tx.scoringMatch.update({
        where: { id: matchId },
        data: {
          tossWinner: payload.tossWinner,
          tossDecision,
          rulesConfigJson: JSON.stringify(rulesConfig),
          stateJson: JSON.stringify(computed.state),
          team1ScoreDisplay: computed.team1ScoreDisplay,
          team2ScoreDisplay: computed.team2ScoreDisplay,
          resultSummary: computed.resultSummary,
          stateVersion: (match.stateVersion || 1) + 1,
        },
      });
    });

    await syncScoringMatchToTournamentFixture(matchId).catch(() => {});
    const latest = await this.getMatchById(matchId);
    broadcastMatchAndTournamentUpdate(matchId, latest);
    return latest;
  }

  private getAdditionalScorerIds(match: { rulesConfigJson?: string | null }): Set<string> {
    try {
      const rc = JSON.parse(match.rulesConfigJson || '{}');
      const arr = Array.isArray(rc.additionalScorerUserIds) ? rc.additionalScorerUserIds : [];
      return new Set(arr.filter((x: any) => typeof x === 'string' && x));
    } catch {
      return new Set();
    }
  }

  private async assertCanScoreMatch(
    match: {
      createdByUserId?: string | null;
      scorerUserId?: string | null;
      rulesConfigJson?: string | null;
      tournamentId?: string | null;
      tournamentFixtureId?: string | null;
    },
    userId: string,
    userRole?: string
  ) {
    if (['SUPER_ADMIN', 'SPORTS_ADMIN'].includes(userRole || '')) return;

    const isOwnerOrScorer =
      match.createdByUserId === userId ||
      match.scorerUserId === userId ||
      this.getAdditionalScorerIds(match).has(userId);
    if (isOwnerOrScorer) return;

    if (match.tournamentId) {
      const allowed = await canUserScoreTournamentMatch(
        match.tournamentId,
        match.tournamentFixtureId,
        userId,
        userRole
      );
      if (allowed) return;
      throw Object.assign(
        new Error('Only the tournament creator, assigned scorer for this match, or a main admin can score this fixture.'),
        { statusCode: 403, code: 'SCORER_ACCESS_DENIED' }
      );
    }

    const standalonePrivileged = ['TOURNAMENT_ORGANISER', 'OFFICIAL'];
    if (!standalonePrivileged.includes(userRole || '')) {
      throw Object.assign(
        new Error('Only the match creator, assigned scorer, or an official/admin can score or manage this match.'),
        { statusCode: 403, code: 'SCORER_ACCESS_DENIED' }
      );
    }
  }

  /** Creator/admin grants or revokes who may score this match (primary + shared scorers). */
  async setMatchScorerAccess(
    matchId: string,
    actorId: string,
    actorRole: string,
    payload: { scorerUserId?: string | null; additionalScorerUserIds?: string[] }
  ) {
    const match = await prisma.scoringMatch.findUnique({ where: { id: matchId } });
    if (!match) throw Object.assign(new Error('Match not found'), { statusCode: 404 });
    const isCreator = match.createdByUserId === actorId;
    const isAdmin = ['SUPER_ADMIN', 'SPORTS_ADMIN'].includes(actorRole || '');
    if (!isCreator && !isAdmin) {
      throw Object.assign(
        new Error('Only the match creator or a platform admin can grant scorer access for this match.'),
        { statusCode: 403, code: 'SCORER_ACCESS_FORBIDDEN' }
      );
    }

    const rulesConfig = JSON.parse(match.rulesConfigJson || '{}');
    const previousAdditional = this.getAdditionalScorerIds(match);

    let scorerUserId: string | null = match.scorerUserId || null;
    if (payload.scorerUserId !== undefined) {
      scorerUserId = payload.scorerUserId || match.createdByUserId || null;
    }
    let additional: string[] =
      payload.additionalScorerUserIds !== undefined
        ? [...new Set((payload.additionalScorerUserIds || []).filter((id) => typeof id === 'string' && id))]
        : [...previousAdditional];
    additional = additional.filter((id) => id !== match.createdByUserId && id !== scorerUserId).slice(0, 10);

    const targetIds = [...new Set([scorerUserId, ...additional].filter(Boolean) as string[])];
    if (targetIds.length > 0) {
      const users = await prisma.user.findMany({ where: { id: { in: targetIds } }, select: { id: true } });
      if (users.length !== targetIds.length) {
        throw Object.assign(new Error('One or more scorer users do not exist on Sports Ghuru.'), {
          statusCode: 400,
          code: 'SCORER_USER_NOT_FOUND',
        });
      }
    }

    rulesConfig.additionalScorerUserIds = additional;
    const updated = await prisma.scoringMatch.update({
      where: { id: matchId },
      data: { scorerUserId, rulesConfigJson: JSON.stringify(rulesConfig) },
    });

    const newlyGranted = additional.filter((id) => !previousAdditional.has(id));
    for (const uid of newlyGranted) {
      await prisma.notification.create({
        data: {
          userId: uid,
          type: 'MATCH_REMINDER',
          title: 'Scorer access granted',
          message: `You were added as a scorer for ${match.title}.`,
          linkUrl: `/matches/${match.id}/score`,
        },
      }).catch(() => undefined);
    }
    return updated;
  }

  /**
   * Phase 8: Mid-match scorer handover — transfers primary scorer ownership
   * to another registered user while preserving every existing MatchEvent and
   * recording an immutable AuditLog entry + notification.
   */
  async handoverMatchScorer(
    matchId: string,
    actorId: string,
    actorRole: string,
    payload: { toUserId?: string; toEmailOrPhone?: string; reason?: string }
  ) {
    const match = await prisma.scoringMatch.findUnique({ where: { id: matchId } });
    if (!match) throw Object.assign(new Error('Match not found'), { statusCode: 404 });

    const isAdmin = ['SUPER_ADMIN', 'SPORTS_ADMIN'].includes(actorRole || '');
    const isCreator = match.createdByUserId === actorId;
    const isCurrentScorer = match.scorerUserId === actorId || this.getAdditionalScorerIds(match).has(actorId);
    if (!isAdmin && !isCreator && !isCurrentScorer) {
      throw Object.assign(new Error('Only the active scorer, match creator, or admin can hand over scoring.'), {
        statusCode: 403,
        code: 'HANDOVER_FORBIDDEN',
      });
    }

    let targetUser: { id: string; fullName: string; email: string | null } | null = null;
    if (payload.toUserId) {
      targetUser = await prisma.user.findUnique({
        where: { id: String(payload.toUserId).trim() },
        select: { id: true, fullName: true, email: true },
      });
    } else if (payload.toEmailOrPhone) {
      const q = String(payload.toEmailOrPhone).trim();
      targetUser = await prisma.user.findFirst({
        where: { OR: [{ email: q }, { phone: q }] },
        select: { id: true, fullName: true, email: true },
      });
    }
    if (!targetUser) {
      throw Object.assign(new Error('Incoming scorer account not found.'), { statusCode: 404, code: 'TARGET_USER_NOT_FOUND' });
    }

    const eventsCountAtHandover = await prisma.matchEvent.count({ where: { matchId } });
    const previousScorerId = match.scorerUserId || match.createdByUserId || actorId;

    const updated = await prisma.scoringMatch.update({
      where: { id: matchId },
      data: { scorerUserId: targetUser.id },
      select: { id: true, title: true, scorerUserId: true },
    });

    await prisma.auditLog.create({
      data: {
        userId: actorId,
        action: 'MATCH_SCORER_HANDOVER',
        resourceType: 'ScoringMatch',
        resourceId: matchId,
        detailsJson: JSON.stringify({
          fromUserId: previousScorerId,
          toUserId: targetUser.id,
          toUserName: targetUser.fullName,
          reason: payload.reason ? String(payload.reason).slice(0, 300) : 'Mid-match handover',
          eventsCountAtHandover,
        }),
      },
    });

    await prisma.notification.create({
      data: {
        userId: targetUser.id,
        type: 'MATCH_REMINDER',
        title: 'Mid-match scoring handed over to you',
        message: `You are now the active scorer for ${match.title} (${eventsCountAtHandover} event(s) preserved).`,
        linkUrl: `/matches/${match.id}/score`,
      },
    }).catch(() => undefined);

    return {
      matchId: updated.id,
      fromUserId: previousScorerId,
      toUserId: targetUser.id,
      toUserName: targetUser.fullName,
      eventsCountAtHandover,
      handoverAt: new Date().toISOString(),
    };
  }

  async updateMatchStatus(id: string, status: string, userId?: string, userRole?: string, notes?: string) {
    const { updatedMatch } = await prisma.$transaction(async (tx) => {
      const match = await tx.scoringMatch.findUnique({
        where: { id },
        include: { events: true, lineups: true },
      });
      if (!match) {
        throw Object.assign(new Error('Match not found'), { statusCode: 404 });
      }
      if (userId) {
        await this.assertCanScoreMatch(match, userId, userRole);
      }

      const trans = validateMatchStatusTransition(match.status, status);
      if (!trans.valid) {
        throw Object.assign(new Error(trans.message), { statusCode: 400, code: trans.code });
      }

      if (status === MATCH_STATUS.COMPLETED && match.scheduledAt) {
        const schedTs = Date.parse(match.scheduledAt);
        if (Number.isFinite(schedTs) && schedTs > Date.now() + 2 * 60 * 60 * 1000) {
          throw Object.assign(
            new Error('Cannot mark a future-dated match as COMPLETED before its scheduled start time.'),
            { statusCode: 400, code: 'FUTURE_MATCH_CANNOT_COMPLETE' }
          );
        }
      }

      const eligibilityMap = await this.loadTeamEligibilityMap(match, tx);
      const ctx = this.buildContext(match, match.lineups, eligibilityMap);
      const engine = getSportEngine(match.sport);
      if (engine && status === MATCH_STATUS.LIVE) {
        // Starting a match explicitly always requires confirmed, complete
        // lineups (and a recorded toss where the sport engine requires one).
        if (!match.lineupConfirmed) {
          throw Object.assign(
            new Error('Cannot start this match yet: confirm complete playing lineups for both teams first (Lineups → Confirm).'),
            { statusCode: 400, code: 'LINEUP_NOT_CONFIRMED' }
          );
        }
        const startCheck = engine.validateMatchStart(ctx);
        if (!startCheck.valid) {
          throw Object.assign(new Error(startCheck.message), { statusCode: 400, code: startCheck.code });
        }
      }
      if (engine && status === MATCH_STATUS.COMPLETED && match.lineupConfirmed) {
        const compCheck = engine.validateMatchCompletion(ctx);
        if (!compCheck.valid) {
          throw Object.assign(new Error(compCheck.message), { statusCode: 400, code: compCheck.code });
        }
      }

      const computed = computeMatchState(
        match.sport,
        match.team1Name,
        match.team2Name,
        match.format,
        ctx.rulesConfig,
        match.events,
        status,
        ctx
      );

      const updateData: any = {
        status,
        team1ScoreDisplay: computed.team1ScoreDisplay,
        team2ScoreDisplay: computed.team2ScoreDisplay,
        winnerName: computed.winnerName,
        resultSummary: computed.resultSummary,
        stateJson: JSON.stringify(computed.state),
        stateVersion: (match.stateVersion || 1) + 1,
      };
      if (status === MATCH_STATUS.RESULT_PENDING_APPROVAL) {
        updateData.submittedByUserId = userId || null;
        updateData.submittedAt = new Date();
        if (notes) updateData.verificationNotes = notes;
      }
      if (status === MATCH_STATUS.ABANDONED || status === MATCH_STATUS.LIVE) {
        updateData.isVerified = false;
      }

      const updated = await tx.scoringMatch.update({
        where: { id },
        data: updateData,
      });
      return { updatedMatch: updated };
    });

    if (
      status === MATCH_STATUS.COMPLETED ||
      status === MATCH_STATUS.RESULT_PENDING_APPROVAL ||
      status === MATCH_STATUS.VERIFIED ||
      status === MATCH_STATUS.ABANDONED
    ) {
      await this.syncCompletedMatchToAthletes(id);
      await syncScoringMatchToTournamentFixture(id);
    }

    if (status === MATCH_STATUS.COMPLETED || status === MATCH_STATUS.RESULT_PENDING_APPROVAL) {
      const notifyTargets = Array.from(
        new Set([updatedMatch.createdByUserId, updatedMatch.scorerUserId].filter(Boolean) as string[])
      );
      for (const uid of notifyTargets) {
        await createNotification({
          userId: uid,
          type: 'TOURNAMENT',
          title:
            status === MATCH_STATUS.RESULT_PENDING_APPROVAL
              ? `Result Submitted for Verification: ${updatedMatch.title}`
              : `Match Completed: ${updatedMatch.title}`,
          message: updatedMatch.resultSummary || `${updatedMatch.team1Name} vs ${updatedMatch.team2Name} updated.`,
          linkUrl: `/matches/${id}`,
        });
      }
    }

    const latest = await this.getMatchById(id);
    broadcastMatchAndTournamentUpdate(id, latest);
    return latest;
  }

  async recordEvent(
    matchId: string,
    userId: string,
    userRole: string,
    eventData: {
      eventType: string;
      actorName?: string;
      secondaryActorName?: string;
      teamName?: string;
      value?: number;
      payload?: Record<string, any>;
      commentary?: string;
      commentaryTa?: string;
      manualNote?: string;
      idempotencyKey?: string;
      reason?: string;
      expectedStateVersion?: number;
    }
  ) {
    const idempotencyHit = await prisma.$transaction(async (tx) => {
      const match = await tx.scoringMatch.findUnique({
        where: { id: matchId },
        include: { events: true, lineups: true },
      });
      if (!match) {
        throw Object.assign(new Error('Match not found'), { statusCode: 404 });
      }
      await this.assertCanScoreMatch(match, userId, userRole);

      if (eventData.idempotencyKey) {
        const existingEvent = match.events.find((e) => e.idempotencyKey === eventData.idempotencyKey);
        if (existingEvent) {
          return true;
        }
      }

      if (
        eventData.expectedStateVersion !== undefined &&
        eventData.expectedStateVersion !== (match.stateVersion || 1)
      ) {
        throw Object.assign(
          new Error(
            `Match state version conflict (expected ${eventData.expectedStateVersion}, current ${match.stateVersion || 1}). Reload latest scorecard and retry.`
          ),
          { statusCode: 409, code: 'STATE_VERSION_CONFLICT' }
        );
      }

      if (
        match.status === MATCH_STATUS.COMPLETED ||
        match.status === MATCH_STATUS.RESULT_PENDING_APPROVAL ||
        match.status === MATCH_STATUS.VERIFIED ||
        match.status === MATCH_STATUS.ABANDONED
      ) {
        throw Object.assign(new Error('Match is finalized or verified; scoring is locked.'), {
          statusCode: 400,
          code: 'MATCH_FINALIZED',
        });
      }

      // Matches carrying registered lineups must confirm complete squads
      // before any scoring event (setup events exempt). Quick-entry matches
      // with no lineup rows keep the free-form scorer flow.
      const SETUP_EVENT_TYPES = ['SET_PLAYERS', 'TOSS'];
      if (match.lineups.length > 0 && !match.lineupConfirmed && !SETUP_EVENT_TYPES.includes(eventData.eventType)) {
        throw Object.assign(
          new Error('Playing lineups are not confirmed yet. Confirm complete lineups for both teams before scoring.'),
          { statusCode: 400, code: 'LINEUP_NOT_CONFIRMED' }
        );
      }

      const eligibilityMap = await this.loadTeamEligibilityMap(match, tx);
      const ctx = this.buildContext(match, match.lineups, eligibilityMap);
      const engine = getSportEngine(match.sport);
      if (engine) {
        const validation = engine.validateScoringAction(ctx, eventData);
        if (!validation.valid) {
          throw Object.assign(new Error(validation.message || 'Invalid scoring action for current match rules.'), {
            statusCode: 400,
            code: validation.code || 'RULE_VIOLATION',
          });
        }
      }

      const nextSeq = match.events.length + 1;
      const autoStatus =
        match.status === MATCH_STATUS.SCHEDULED ||
        match.status === MATCH_STATUS.DRAFT ||
        match.status === MATCH_STATUS.SETUP ||
        match.status === MATCH_STATUS.LINEUP_CONFIRMED ||
        match.status === MATCH_STATUS.READY
          ? MATCH_STATUS.LIVE
          : match.status;

      const prevVer = match.stateVersion || 1;
      const nextVer = prevVer + 1;

      const generatedCom = generateBilingualEventCommentary({
        sport: match.sport,
        eventType: eventData.eventType,
        sequenceNo: nextSeq,
        actorName: eventData.actorName,
        secondaryActorName: eventData.secondaryActorName,
        teamName: eventData.teamName,
        value: eventData.value,
        payload: eventData.payload,
        customCommentary: eventData.commentary,
      });

      const newEvent = await tx.matchEvent.create({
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
          commentary: generatedCom.commentaryEn,
          commentaryTa: eventData.commentaryTa || generatedCom.commentaryTa,
          manualNote: eventData.manualNote || null,
          stateVersionBefore: prevVer,
          stateVersionAfter: nextVer,
          idempotencyKey: eventData.idempotencyKey || null,
          reason: eventData.reason || null,
          recordedByUserId: userId,
        },
      });

      const allEvents = [...match.events, newEvent];
      const computed = computeMatchState(
        match.sport,
        match.team1Name,
        match.team2Name,
        match.format,
        ctx.rulesConfig,
        allEvents,
        autoStatus,
        ctx
      );

      await tx.scoringMatch.update({
        where: { id: matchId },
        data: {
          status: autoStatus,
          team1ScoreDisplay: computed.team1ScoreDisplay,
          team2ScoreDisplay: computed.team2ScoreDisplay,
          winnerName: computed.winnerName,
          resultSummary: computed.resultSummary,
          stateJson: JSON.stringify(computed.state),
          stateVersion: nextVer,
        },
      });

      return false;
    });

    if (!idempotencyHit) {
      await syncScoringMatchToTournamentFixture(matchId).catch(() => {});
    }
    const latest = await this.getMatchById(matchId);
    if (!idempotencyHit) {
      broadcastMatchAndTournamentUpdate(matchId, latest);
    }
    return latest;
  }

  async undoLastEvent(matchId: string, userId?: string, userRole?: string, reason?: string) {
    await prisma.$transaction(async (tx) => {
      const match = await tx.scoringMatch.findUnique({
        where: { id: matchId },
        include: {
          events: { orderBy: { sequenceNo: 'asc' } },
          lineups: true,
        },
      });
      if (!match) {
        throw Object.assign(new Error('Match not found'), { statusCode: 404 });
      }
      if (userId) {
        await this.assertCanScoreMatch(match, userId, userRole);
      }
      if (
        match.status === MATCH_STATUS.COMPLETED ||
        match.status === MATCH_STATUS.RESULT_PENDING_APPROVAL ||
        match.status === MATCH_STATUS.VERIFIED ||
        match.status === MATCH_STATUS.ABANDONED
      ) {
        throw Object.assign(new Error('Cannot undo events on a finalized or pending-verification match.'), {
          statusCode: 400,
          code: 'MATCH_FINALIZED',
        });
      }

      const lastActive = [...match.events].reverse().find((e) => !e.isReverted);
      if (!lastActive) {
        throw Object.assign(new Error('No active events to undo'), { statusCode: 400, code: 'NOTHING_TO_UNDO' });
      }

      await tx.matchEvent.update({
        where: { id: lastActive.id },
        data: { isReverted: true, reason: reason || 'Scorer undo' },
      });

      const remainingEvents = match.events.map((e) =>
        e.id === lastActive.id ? { ...e, isReverted: true } : e
      );

      const eligibilityMap = await this.loadTeamEligibilityMap(match, tx);
      const ctx = this.buildContext(match, match.lineups, eligibilityMap);
      const computed = computeMatchState(
        match.sport,
        match.team1Name,
        match.team2Name,
        match.format,
        ctx.rulesConfig,
        remainingEvents,
        match.status,
        ctx
      );

      await tx.matchCorrection.create({
        data: {
          matchId,
          originalEventId: lastActive.id,
          actionType: 'UNDO',
          reason: reason || 'Scorer undid latest event',
          correctedByUserId: userId || 'system',
          previousStateJson: match.stateJson || '{}',
          newStateJson: JSON.stringify(computed.state),
        },
      });

      await tx.scoringMatch.update({
        where: { id: matchId },
        data: {
          team1ScoreDisplay: computed.team1ScoreDisplay,
          team2ScoreDisplay: computed.team2ScoreDisplay,
          winnerName: computed.winnerName,
          resultSummary: computed.resultSummary,
          stateJson: JSON.stringify(computed.state),
          stateVersion: (match.stateVersion || 1) + 1,
        },
      });
    });

    await syncScoringMatchToTournamentFixture(matchId).catch(() => {});
    const latest = await this.getMatchById(matchId);
    broadcastMatchAndTournamentUpdate(matchId, latest);
    return latest;
  }

  async correctEvent(
    matchId: string,
    userId: string,
    userRole: string,
    data: {
      originalEventId: string;
      reason: string;
      replacementEvent?: {
        eventType: string;
        actorName?: string | null;
        secondaryActorName?: string | null;
        teamName?: string | null;
        value: number;
        payload: Record<string, any>;
        commentary: string;
      };
    }
  ) {
    await prisma.$transaction(async (tx) => {
      const match = await tx.scoringMatch.findUnique({
        where: { id: matchId },
        include: { events: { orderBy: { sequenceNo: 'asc' } }, lineups: true },
      });
      if (!match) throw Object.assign(new Error('Match not found'), { statusCode: 404 });
      await this.assertCanScoreMatch(match, userId, userRole);

      if (!data.reason || data.reason.trim().length < 3) {
        throw Object.assign(new Error('A correction reason (min 3 chars) is required for audit trail.'), {
          statusCode: 400,
          code: 'REASON_REQUIRED',
        });
      }

      if ((match.status === MATCH_STATUS.VERIFIED || match.isVerified) && !['SUPER_ADMIN', 'SPORTS_ADMIN'].includes(userRole || '')) {
        throw Object.assign(
          new Error('Verified match results are locked. Only a Sports Admin can execute an approved post-verification correction.'),
          { statusCode: 403, code: 'VERIFIED_MATCH_LOCKED' }
        );
      }

      if (
        (match.status === MATCH_STATUS.COMPLETED || match.status === MATCH_STATUS.RESULT_PENDING_APPROVAL) &&
        !['SUPER_ADMIN', 'SPORTS_ADMIN', 'TOURNAMENT_ORGANISER', 'OFFICIAL'].includes(userRole || '')
      ) {
        throw Object.assign(
          new Error('Finalized match corrections require Official, Organiser, or Admin approval.'),
          { statusCode: 403, code: 'FINALIZED_MATCH_REQUIRES_APPROVAL' }
        );
      }

      const orig = match.events.find((e) => e.id === data.originalEventId && !e.isReverted);
      if (!orig) throw Object.assign(new Error('Original active event not found'), { statusCode: 404 });

      await tx.matchEvent.update({
        where: { id: orig.id },
        data: { isReverted: true, reason: data.reason },
      });

      let replacementId: string | null = null;
      let nextEvents = match.events.map((e) => (e.id === orig.id ? { ...e, isReverted: true } : e));

      if (data.replacementEvent) {
        const rep = await tx.matchEvent.create({
          data: {
            matchId,
            sequenceNo: orig.sequenceNo,
            sport: match.sport,
            eventType: data.replacementEvent.eventType,
            actorName: data.replacementEvent.actorName || null,
            secondaryActorName: data.replacementEvent.secondaryActorName || null,
            teamName: data.replacementEvent.teamName || null,
            value: data.replacementEvent.value || 0,
            payloadJson: JSON.stringify(data.replacementEvent.payload || {}),
            commentary: data.replacementEvent.commentary,
            reason: `Corrected: ${data.reason}`,
            recordedByUserId: userId,
          },
        });
        replacementId = rep.id;
        nextEvents.push(rep);
        nextEvents.sort((a, b) => a.sequenceNo - b.sequenceNo);
      }

      const eligibilityMap = await this.loadTeamEligibilityMap(match, tx);
      const ctx = this.buildContext(match, match.lineups, eligibilityMap);
      const computed = computeMatchState(
        match.sport,
        match.team1Name,
        match.team2Name,
        match.format,
        ctx.rulesConfig,
        nextEvents,
        match.status,
        ctx
      );

      await tx.matchCorrection.create({
        data: {
          matchId,
          originalEventId: orig.id,
          replacementEventId: replacementId,
          actionType: 'EDIT',
          reason: data.reason,
          correctedByUserId: userId,
          previousStateJson: match.stateJson || '{}',
          newStateJson: JSON.stringify(computed.state),
        },
      });

      await tx.scoringMatch.update({
        where: { id: matchId },
        data: {
          team1ScoreDisplay: computed.team1ScoreDisplay,
          team2ScoreDisplay: computed.team2ScoreDisplay,
          winnerName: computed.winnerName,
          resultSummary: computed.resultSummary,
          stateJson: JSON.stringify(computed.state),
          stateVersion: (match.stateVersion || 1) + 1,
        },
      });
    });

    await recordAuditLog({
      userId,
      action: 'MATCH_EVENT_CORRECTED',
      resourceType: 'ScoringMatch',
      resourceId: matchId,
      details: { originalEventId: data.originalEventId, reason: data.reason },
    });

    await this.syncCompletedMatchToAthletes(matchId);
    await syncScoringMatchToTournamentFixture(matchId);

    const latest = await this.getMatchById(matchId);
    broadcastMatchAndTournamentUpdate(matchId, latest);
    return latest;
  }

  async updateEventCommentary(
    matchId: string,
    eventId: string,
    userId: string,
    userRole: string,
    data: { commentary: string; commentaryTa?: string | null; manualNote?: string | null }
  ) {
    const match = await prisma.scoringMatch.findUnique({ where: { id: matchId } });
    if (!match) throw Object.assign(new Error('Match not found'), { statusCode: 404 });
    await this.assertCanScoreMatch(match, userId, userRole);

    const existing = await prisma.matchEvent.findUnique({ where: { id: eventId } });
    if (!existing || existing.matchId !== matchId) {
      throw Object.assign(new Error('Event not found on this match'), { statusCode: 404 });
    }

    await prisma.matchEvent.update({
      where: { id: eventId },
      data: {
        commentary: data.commentary.trim(),
        ...(data.commentaryTa !== undefined ? { commentaryTa: data.commentaryTa?.trim() || null } : {}),
        ...(data.manualNote !== undefined ? { manualNote: data.manualNote?.trim() || null } : {}),
      },
    });

    await recordAuditLog({
      userId,
      action: 'MATCH_COMMENTARY_EDITED',
      resourceType: 'MatchEvent',
      resourceId: eventId,
      details: { matchId, oldCommentary: existing.commentary, newCommentary: data.commentary.trim() },
    });

    const latest = await this.getMatchById(matchId);
    broadcastMatchAndTournamentUpdate(matchId, latest);
    return latest;
  }

  async getVerificationQueue(statusFilter?: string) {
    const statuses = statusFilter && statusFilter !== 'ALL'
      ? [statusFilter]
      : [MATCH_STATUS.RESULT_PENDING_APPROVAL, MATCH_STATUS.COMPLETED, MATCH_STATUS.VERIFIED];

    const matches = await prisma.scoringMatch.findMany({
      where: { status: { in: statuses } },
      include: {
        events: { where: { isReverted: false }, orderBy: { sequenceNo: 'desc' }, take: 8 },
        corrections: { orderBy: { createdAt: 'desc' } },
        _count: { select: { events: true, corrections: true, lineups: true } },
      },
      orderBy: [{ isVerified: 'asc' }, { updatedAt: 'desc' }],
    });

    const matchIds = matches.map((m) => m.id);
    const reports = matchIds.length
      ? await prisma.matchReport.findMany({
          where: { matchId: { in: matchIds } },
          orderBy: { createdAt: 'desc' },
        })
      : [];
    const reportsByMatch = new Map<string, any[]>();
    for (const r of reports) {
      const list = reportsByMatch.get(r.matchId) || [];
      list.push(r);
      reportsByMatch.set(r.matchId, list);
    }

    return matches.map((m) => ({
      ...m,
      reports: reportsByMatch.get(m.id) || [],
      state: (() => { try { return JSON.parse(m.stateJson || '{}'); } catch { return {}; } })(),
      rulesConfig: (() => { try { return JSON.parse(m.rulesConfigJson || '{}'); } catch { return {}; } })(),
    }));
  }

  async assignMatchOfficials(
    matchId: string,
    userId: string,
    userRole: string,
    payload: { refereeName?: string | null; umpire1Name?: string | null; umpire2Name?: string | null; scorerName?: string | null; scorerUserId?: string | null }
  ) {
    const match = await prisma.scoringMatch.findUnique({ where: { id: matchId } });
    if (!match) throw Object.assign(new Error('Match not found'), { statusCode: 404 });
    await this.assertCanScoreMatch(match, userId, userRole);

    await prisma.scoringMatch.update({
      where: { id: matchId },
      data: {
        ...(payload.refereeName !== undefined ? { refereeName: payload.refereeName || null } : {}),
        ...(payload.umpire1Name !== undefined ? { umpire1Name: payload.umpire1Name || null } : {}),
        ...(payload.umpire2Name !== undefined ? { umpire2Name: payload.umpire2Name || null } : {}),
        ...(payload.scorerName !== undefined ? { scorerName: payload.scorerName || null } : {}),
        ...(payload.scorerUserId !== undefined ? { scorerUserId: payload.scorerUserId || match.scorerUserId } : {}),
      },
    });
    return this.getMatchById(matchId);
  }

  async submitMatchReport(
    matchId: string,
    userId: string,
    userRole: string,
    payload: { reportType?: 'OFFICIAL_REPORT' | 'DISPUTE' | 'PROTEST'; summary: string }
  ) {
    const match = await prisma.scoringMatch.findUnique({ where: { id: matchId } });
    if (!match) throw Object.assign(new Error('Match not found'), { statusCode: 404 });
    const summary = String(payload.summary || '').trim();
    if (summary.length < 5) {
      throw Object.assign(new Error('Report or dispute summary must be at least 5 characters.'), {
        statusCode: 400,
        code: 'REPORT_SUMMARY_REQUIRED',
      });
    }

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { fullName: true } });
    const report = await prisma.matchReport.create({
      data: {
        matchId,
        reporterUserId: userId,
        reporterName: user?.fullName || 'Sports Ghuru User',
        reporterRole: userRole,
        reportType: payload.reportType || 'OFFICIAL_REPORT',
        summary,
        status: 'OPEN',
      },
    });

    const targets = Array.from(new Set([match.createdByUserId, match.scorerUserId].filter((id): id is string => Boolean(id) && id !== userId)));
    for (const tid of targets) {
      await createNotification({
        userId: tid,
        type: 'VERIFICATION',
        title: `New ${report.reportType.replace(/_/g, ' ')}: ${match.title}`,
        message: `${report.reporterName}: ${summary}`,
        linkUrl: `/matches/${matchId}`,
      });
    }

    return report;
  }

  async resolveMatchReport(
    reportId: string,
    userId: string,
    status: 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED',
    resolutionNotes?: string
  ) {
    const existing = await prisma.matchReport.findUnique({ where: { id: reportId } });
    if (!existing) throw Object.assign(new Error('Report not found'), { statusCode: 404 });

    return prisma.matchReport.update({
      where: { id: reportId },
      data: {
        status,
        resolutionNotes: resolutionNotes || existing.resolutionNotes,
        resolvedByUserId: userId,
        resolvedAt: new Date(),
      },
    });
  }

  async verifyMatch(
    id: string,
    isVerifiedOrOpts: boolean | { isVerified?: boolean; action?: 'APPROVE' | 'REJECT'; reason?: string; notes?: string },
    reviewerUserId?: string
  ) {
    const opts = typeof isVerifiedOrOpts === 'boolean' ? { isVerified: isVerifiedOrOpts } : isVerifiedOrOpts || {};
    const isReject = opts.action === 'REJECT' || opts.isVerified === false;
    const isApprove = !isReject;
    const reason = (opts.notes || opts.reason || '').trim();

    const existing = await prisma.scoringMatch.findUnique({ where: { id } });
    if (!existing) throw Object.assign(new Error('Match not found'), { statusCode: 404 });

    if (isReject && reason.length < 3) {
      throw Object.assign(new Error('A rejection reason is required when returning a match result.'), {
        statusCode: 400,
        code: 'REJECTION_REASON_REQUIRED',
      });
    }

    if (
      isApprove &&
      ![
        MATCH_STATUS.LIVE,
        MATCH_STATUS.COMPLETED,
        MATCH_STATUS.RESULT_PENDING_APPROVAL,
        MATCH_STATUS.VERIFIED,
      ].includes(existing.status as any)
    ) {
      throw Object.assign(
        new Error(`Cannot verify match from status ${existing.status}. Match must be completed or live with events.`),
        { statusCode: 400, code: 'INVALID_VERIFICATION_STATE' }
      );
    }

    const updated = await prisma.scoringMatch.update({
      where: { id },
      data: {
        isVerified: isApprove,
        status: isApprove ? MATCH_STATUS.VERIFIED : MATCH_STATUS.LIVE,
        verifiedByUserId: reviewerUserId || null,
        verifiedAt: new Date(),
        verificationNotes: reason || (isApprove ? 'Approved by Match Official / Admin' : 'Returned for score correction'),
      },
    });

    await recordAuditLog({
      userId: reviewerUserId || null,
      action: isApprove ? 'MATCH_RESULT_VERIFIED' : 'MATCH_RESULT_REJECTED',
      resourceType: 'ScoringMatch',
      resourceId: id,
      details: { reason: updated.verificationNotes },
    });

    await this.syncCompletedMatchToAthletes(id);
    await syncScoringMatchToTournamentFixture(id);

    const notifyTargets = Array.from(
      new Set([updated.createdByUserId, updated.scorerUserId].filter(Boolean) as string[])
    );
    for (const uid of notifyTargets) {
      await createNotification({
        userId: uid,
        type: 'VERIFICATION',
        title: isApprove ? `Match Officially Verified` : `Match Returned for Correction`,
        message: isApprove
          ? `${updated.title} has been approved & verified on Sports Ghuru.`
          : `${updated.title} was returned by review: ${updated.verificationNotes}`,
        linkUrl: isApprove ? `/matches/${id}` : `/matches/${id}/score`,
      });
    }

    const latest = await this.getMatchById(id);
    matchStreamEmitter.emit(`match:${id}`, latest);
    return latest;
  }

  async syncCompletedMatchToAthletes(matchId: string) {
    const match = await prisma.scoringMatch.findUnique({
      where: { id: matchId },
      include: {
        events: { where: { isReverted: false }, orderBy: { sequenceNo: 'asc' } },
        lineups: true,
      },
    });
    if (!match) return;

    const existingSnapshots = await prisma.playerMatchStat.findMany({ where: { matchId } });
    const shouldHaveStats =
      match.status === MATCH_STATUS.COMPLETED ||
      match.status === MATCH_STATUS.RESULT_PENDING_APPROVAL ||
      match.status === MATCH_STATUS.VERIFIED;

    const newStatsByAthlete = new Map<
      string,
      { athlete: any; role: string; playerName: string; stats: Record<string, any> }
    >();

    if (shouldHaveStats) {
      const eligibilityMap = await this.loadTeamEligibilityMap(match);
      const ctx = this.buildContext(match, match.lineups, eligibilityMap);
      const computed = computeMatchState(
        match.sport,
        match.team1Name,
        match.team2Name,
        match.format,
        ctx.rulesConfig,
        match.events,
        match.status,
        ctx
      );

      const lineupByName = new Map(
        match.lineups.map((l) => [String(l.playerName || '').trim().toLowerCase(), l])
      );

      for (const [name, rawStat] of Object.entries(computed.playerStats || {})) {
        const cleanRaw = { ...(rawStat as Record<string, any>) };
        const lp = lineupByName.get(name.trim().toLowerCase());
        const explicitId = cleanRaw.athleteProfileId || lp?.athleteProfileId || null;
        delete cleanRaw.athleteProfileId;

        const athlete = explicitId
          ? await prisma.athleteProfile.findUnique({ where: { id: explicitId }, include: { sportProfiles: true } })
          : await prisma.athleteProfile.findFirst({
              where: { displayName: { equals: name, mode: 'insensitive' } },
              include: { sportProfiles: true },
            });
        if (!athlete) continue;

        newStatsByAthlete.set(athlete.id, {
          athlete,
          role: lp?.role || 'Player',
          playerName: athlete.displayName,
          stats: cleanRaw,
        });
      }
    }

    await prisma.$transaction(async (tx) => {
      const snapByAthlete = new Map(existingSnapshots.map((s) => [s.athleteProfileId, s]));

      const applyCareerDelta = async (
        athleteId: string,
        sportProfile: any | undefined,
        roleFallback: string,
        prevStatObj: Record<string, any>,
        nextStatObj: Record<string, any>,
        matchesDelta: number
      ) => {
        const sp =
          sportProfile ||
          (await tx.athleteSportProfile.create({
            data: {
              athleteProfileId: athleteId,
              sport: match.sport,
              playingRole: roleFallback || 'Player',
              statsJson: JSON.stringify({}),
            },
          }));
        const prevCareer: Record<string, any> = (() => {
          try { return JSON.parse(sp.statsJson || '{}'); } catch { return {}; }
        })();

        const updatedCareer: Record<string, any> = {
          ...prevCareer,
          matches: Math.max(0, (Number(prevCareer.matches) || 0) + matchesDelta),
        };

        const allKeys = new Set([...Object.keys(prevStatObj), ...Object.keys(nextStatObj)]);
        for (const k of allKeys) {
          if (k === 'highestScore' || k === 'shotZones' || k === 'strikeRate' || k === 'average' || k === 'economy') {
            continue;
          }
          const prevVal = typeof prevStatObj[k] === 'number' ? prevStatObj[k] : 0;
          const nextVal = typeof nextStatObj[k] === 'number' ? nextStatObj[k] : 0;
          if (prevVal !== 0 || nextVal !== 0) {
            updatedCareer[k] = Math.max(0, (Number(prevCareer[k]) || 0) + (nextVal - prevVal));
          }
        }

        if (match.sport === 'Cricket') {
          const runs = Number(updatedCareer.runs) || 0;
          const balls = Number(updatedCareer.balls) || 0;
          const dismissals = Number(updatedCareer.dismissals) || 0;
          const ballsBowled = Number(updatedCareer.ballsBowled) || 0;
          const runsConceded = Number(updatedCareer.runsConceded) || 0;

          updatedCareer.strikeRate = balls > 0 ? Number(((runs / balls) * 100).toFixed(2)) : 0;
          updatedCareer.average = dismissals > 0 ? Number((runs / dismissals).toFixed(2)) : runs;
          updatedCareer.economy = ballsBowled > 0 ? Number((runsConceded / (ballsBowled / 6)).toFixed(2)) : 0;

          const newRuns = Number(nextStatObj.runs) || 0;
          const prevRuns = Number(prevStatObj.runs) || 0;
          if (newRuns >= (Number(prevCareer.highestScore) || 0)) {
            updatedCareer.highestScore = newRuns;
          } else if (prevRuns >= (Number(prevCareer.highestScore) || 0) && newRuns < prevRuns) {
            const otherSnaps = await tx.playerMatchStat.findMany({
              where: { athleteProfileId: athleteId, sport: match.sport, matchId: { not: matchId } },
            });
            const otherMax = otherSnaps.reduce((mx, row) => {
              try { return Math.max(mx, Number(JSON.parse(row.statsJson || '{}').runs) || 0); } catch { return mx; }
            }, 0);
            updatedCareer.highestScore = Math.max(otherMax, newRuns);
          } else {
            updatedCareer.highestScore = Math.max(Number(prevCareer.highestScore) || 0, newRuns);
          }
        }

        await tx.athleteSportProfile.update({
          where: { id: sp.id },
          data: { statsJson: JSON.stringify(updatedCareer) },
        });
      };

      // Upsert active athlete match stats
      for (const [athleteId, entry] of newStatsByAthlete.entries()) {
        const existingSnap = snapByAthlete.get(athleteId);
        const prevMatchStat = existingSnap ? JSON.parse(existingSnap.statsJson || '{}') : {};
        const matchesDelta = existingSnap ? 0 : 1;
        const sp = entry.athlete.sportProfiles?.find((s: any) => s.sport === match.sport);

        await applyCareerDelta(athleteId, sp, entry.role, prevMatchStat, entry.stats, matchesDelta);

        await tx.playerMatchStat.upsert({
          where: { matchId_athleteProfileId: { matchId, athleteProfileId: athleteId } },
          create: {
            matchId,
            sport: match.sport,
            athleteProfileId: athleteId,
            playerName: entry.playerName,
            statsJson: JSON.stringify(entry.stats),
            isVerified: Boolean(match.isVerified),
          },
          update: {
            statsJson: JSON.stringify(entry.stats),
            isVerified: Boolean(match.isVerified),
            playerName: entry.playerName,
          },
        });
      }

      // Subtract obsolete snapshots (e.g., match reverted/corrected/abandoned)
      for (const oldSnap of existingSnapshots) {
        if (newStatsByAthlete.has(oldSnap.athleteProfileId)) continue;
        const oldStatObj = JSON.parse(oldSnap.statsJson || '{}');
        const sp = await tx.athleteSportProfile.findFirst({
          where: { athleteProfileId: oldSnap.athleteProfileId, sport: match.sport },
        });
        if (sp) {
          await applyCareerDelta(oldSnap.athleteProfileId, sp, 'Player', oldStatObj, {}, -1);
        }
        await tx.playerMatchStat.delete({ where: { id: oldSnap.id } });
      }
    });
  }

  async updateMatchOvers(
    matchId: string,
    userId: string,
    userRole: string,
    payload: {
      overs?: number;
      ballsPerOver?: number;
      maxOversPerBowler?: number;
      powerplayOvers?: number;
      reason?: string;
      isRainReduction?: boolean;
    }
  ) {
    const match = await prisma.scoringMatch.findUnique({
      where: { id: matchId },
      include: { events: { where: { isReverted: false } } },
    });
    if (!match) throw Object.assign(new Error('Match not found'), { statusCode: 404, code: 'NOT_FOUND' });
    if (match.sport !== 'Cricket') {
      throw Object.assign(new Error('Overs settings only apply to Cricket matches.'), { statusCode: 400, code: 'NOT_CRICKET' });
    }
    await this.assertCanScoreMatch(match, userId, userRole);

    const rulesConfig = (() => {
      try { return JSON.parse(match.rulesConfigJson || '{}'); } catch { return {}; }
    })();
    const ruleSnapshot = (() => {
      try { return JSON.parse(match.ruleSnapshotJson || '{}'); } catch { return {}; }
    })();
    const currentOvers = Number(ruleSnapshot.overs ?? rulesConfig.overs ?? rulesConfig.oversPerInnings ?? 20);
    const hasBallEvents = match.events.some((e) => e.eventType === 'BALL');
    const lockState = computeOversLockState({
      status: match.status,
      tossWinner: match.tossWinner || rulesConfig.tossWinner,
      hasBallEvents,
    });

    const nextOvers = Number(payload.overs);
    const nextBpo = payload.ballsPerOver !== undefined ? Number(payload.ballsPerOver) : Number(ruleSnapshot.ballsPerOver ?? 6);
    const nextMaxBw = payload.maxOversPerBowler !== undefined ? Number(payload.maxOversPerBowler) : recommendMaxOversPerBowler(nextOvers);
    const nextPp = payload.powerplayOvers !== undefined ? Number(payload.powerplayOvers) : Number(ruleSnapshot.powerplayOvers ?? Math.min(6, nextOvers));

    const check = validateCustomOvers({
      overs: nextOvers,
      ballsPerOver: nextBpo,
      maxOversPerBowler: nextMaxBw,
      powerplayOvers: nextPp,
    });
    if (!check.valid) {
      throw Object.assign(new Error(check.errors[0]), { statusCode: 400, code: 'INVALID_OVERS' });
    }

    const reason = String(payload.reason || '').trim();
    const isOrganiserOrAdmin = ['SUPER_ADMIN', 'SPORTS_ADMIN', 'TOURNAMENT_ORGANISER', 'OFFICIAL'].includes(String(userRole || '').toUpperCase());

    if (lockState === 'toss') {
      if (!isOrganiserOrAdmin && match.createdByUserId !== userId) {
        throw Object.assign(new Error('Overs are locked after toss. Only the organiser or admin can change them.'), { statusCode: 403, code: 'OVERS_LOCKED_TOSS' });
      }
      if (!reason) {
        throw Object.assign(new Error('A reason is required to change overs after the toss.'), { statusCode: 400, code: 'REASON_REQUIRED' });
      }
    } else if (lockState === 'live') {
      if (!payload.isRainReduction) {
        throw Object.assign(new Error('Overs are locked after the 1st ball. Only rain reductions are allowed during play.'), { statusCode: 400, code: 'OVERS_LOCKED_LIVE' });
      }
      if (nextOvers >= currentOvers) {
        throw Object.assign(new Error(`Rain reduction must be fewer than ${currentOvers} overs.`), { statusCode: 400, code: 'RAIN_OVERS_MUST_REDUCE' });
      }
      if (!reason) {
        throw Object.assign(new Error('Record the rain interruption reason before reducing overs.'), { statusCode: 400, code: 'REASON_REQUIRED' });
      }
    }

    const nextRules = {
      ...rulesConfig,
      overs: nextOvers,
      oversPerInnings: nextOvers,
      ballsPerOver: nextBpo,
      maxOversPerBowler: nextMaxBw,
      powerplayOvers: nextPp,
    };
    const nextSnapshot = {
      ...ruleSnapshot,
      overs: nextOvers,
      oversPerInnings: nextOvers,
      ballsPerOver: nextBpo,
      maxOversPerBowler: nextMaxBw,
      powerplayOvers: nextPp,
    };

    const updated = await prisma.$transaction(async (tx) => {
      const m = await tx.scoringMatch.update({
        where: { id: matchId },
        data: {
          rulesConfigJson: JSON.stringify(nextRules),
          ruleSnapshotJson: JSON.stringify(nextSnapshot),
        },
      });
      if (lockState !== 'draft') {
        await tx.matchCorrection.create({
          data: {
            matchId,
            originalEventId: matchId,
            actionType: lockState === 'live' ? 'RAIN_OVERS_REDUCED' : 'OVERS_UPDATED_AFTER_TOSS',
            reason,
            correctedByUserId: userId,
            previousStateJson: JSON.stringify({ overs: currentOvers }),
            newStateJson: JSON.stringify({ overs: nextOvers, maxOversPerBowler: nextMaxBw, powerplayOvers: nextPp }),
          },
        });
      }
      return m;
    });

    return {
      matchId: updated.id,
      overs: nextOvers,
      ballsPerOver: nextBpo,
      maxOversPerBowler: nextMaxBw,
      powerplayOvers: nextPp,
      lockState,
    };
  }
}
