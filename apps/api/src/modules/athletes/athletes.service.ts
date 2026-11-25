import { prisma } from '../../utils/prisma.js';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') + '-' + Math.random().toString(36).substring(2, 6);
}

export class AthletesService {
  async getPublicAthletes(filters: {
    sport?: string;
    city?: string;
    gender?: string;
    search?: string;
    verifiedOnly?: boolean;
  }) {
    const where: any = {
      isPublic: true,
      isMinor: false, // Minor privacy: private by default in public directory
    };

    if (filters.city) where.city = { contains: filters.city };
    if (filters.gender && filters.gender !== 'ALL') where.gender = filters.gender;
    if (filters.verifiedOnly) where.isVerified = true;
    if (filters.search) {
      where.OR = [
        { displayName: { contains: filters.search } },
        { bio: { contains: filters.search } },
        { locality: { contains: filters.search } },
      ];
    }
    if (filters.sport && filters.sport !== 'ALL') {
      where.sportProfiles = {
        some: { sport: filters.sport },
      };
    }

    const athletes = await prisma.athleteProfile.findMany({
      where,
      include: { sportProfiles: true },
      orderBy: [{ isVerified: 'desc' }, { updatedAt: 'desc' }],
    });

    return athletes.map((a) => this.formatAthlete(a));
  }

  async getAthleteBySlug(slug: string, viewerUserId?: string, viewerRole?: string) {
    const athlete = await prisma.athleteProfile.findUnique({
      where: { shareSlug: slug },
      include: { sportProfiles: true },
    });

    if (!athlete) {
      throw Object.assign(new Error('Athlete profile not found'), { statusCode: 404 });
    }

    const isOwnerOrAdmin =
      (viewerUserId && athlete.userId === viewerUserId) ||
      viewerRole === 'SUPER_ADMIN' ||
      viewerRole === 'SPORTS_ADMIN' ||
      viewerRole === 'COACH';

    if ((!athlete.isPublic || athlete.isMinor) && !isOwnerOrAdmin) {
      throw Object.assign(new Error('This athlete profile is private'), { statusCode: 403 });
    }

    const matchHistory = await this.getAthleteMatchHistory(athlete.displayName);

    return {
      ...this.formatAthlete(athlete),
      matchHistory,
    };
  }

  async getMyDashboard(userId: string) {
    let athlete = await prisma.athleteProfile.findFirst({
      where: { userId },
      include: { sportProfiles: true },
    });

    if (!athlete) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });

      athlete = await prisma.athleteProfile.create({
        data: {
          userId,
          shareSlug: slugify(user.fullName),
          displayName: user.fullName,
          ageCategory: 'Open',
          city: 'Chennai',
          bio: 'Sports Ghuru Athlete Profile',
          isPublic: true,
          isMinor: false,
        },
        include: { sportProfiles: true },
      });
    }

    const matchHistory = await this.getAthleteMatchHistory(athlete.displayName);

    return {
      profile: this.formatAthlete(athlete),
      matchHistory,
    };
  }

  async upsertMyProfile(userId: string, data: any) {
    const existing = await prisma.athleteProfile.findFirst({ where: { userId } });
    // Enforce minor privacy default if isMinor is true and isPublic wasn't explicitly forced
    const isPublic = data.isMinor ? Boolean(data.isPublic && false) : data.isPublic ?? true;

    if (existing) {
      const updated = await prisma.athleteProfile.update({
        where: { id: existing.id },
        data: {
          displayName: data.displayName ?? existing.displayName,
          photoUrl: data.photoUrl ?? existing.photoUrl,
          ageCategory: data.ageCategory ?? existing.ageCategory,
          gender: data.gender ?? existing.gender,
          city: data.city ?? existing.city,
          locality: data.locality ?? existing.locality,
          bio: data.bio ?? existing.bio,
          isMinor: data.isMinor ?? existing.isMinor,
          isPublic: data.isMinor ? Boolean(data.isPublic) : data.isPublic ?? existing.isPublic,
          academyId: data.academyId !== undefined ? data.academyId : existing.academyId,
          coachName: data.coachName !== undefined ? data.coachName : existing.coachName,
        },
        include: { sportProfiles: true },
      });
      return this.formatAthlete(updated);
    }

    const created = await prisma.athleteProfile.create({
      data: {
        userId,
        shareSlug: slugify(data.displayName),
        displayName: data.displayName,
        photoUrl: data.photoUrl,
        ageCategory: data.ageCategory || 'Open',
        gender: data.gender || 'Male',
        city: data.city || 'Chennai',
        locality: data.locality,
        bio: data.bio,
        isMinor: Boolean(data.isMinor),
        isPublic: data.isMinor ? false : isPublic,
        academyId: data.academyId || null,
        coachName: data.coachName || null,
      },
      include: { sportProfiles: true },
    });
    return this.formatAthlete(created);
  }

  async upsertSportProfile(userId: string, data: any) {
    const dashboard = await this.getMyDashboard(userId);
    const athleteId = dashboard.profile.id;

    const existing = await prisma.athleteSportProfile.findFirst({
      where: { athleteProfileId: athleteId, sport: data.sport },
    });

    if (existing) {
      const updated = await prisma.athleteSportProfile.update({
        where: { id: existing.id },
        data: {
          playingRole: data.playingRole,
          battingStyle: data.battingStyle,
          bowlingStyle: data.bowlingStyle,
          preferredFoot: data.preferredFoot,
          playingHand: data.playingHand,
          eventDiscipline: data.eventDiscipline,
          personalBest: data.personalBest,
          experienceYears: data.experienceYears ?? existing.experienceYears,
          achievementsJson: JSON.stringify(data.achievements || []),
        },
      });
      return {
        ...updated,
        achievements: JSON.parse(updated.achievementsJson || '[]'),
        stats: JSON.parse(updated.statsJson || '{}'),
      };
    }

    const created = await prisma.athleteSportProfile.create({
      data: {
        athleteProfileId: athleteId,
        sport: data.sport,
        playingRole: data.playingRole,
        battingStyle: data.battingStyle,
        bowlingStyle: data.bowlingStyle,
        preferredFoot: data.preferredFoot,
        playingHand: data.playingHand,
        eventDiscipline: data.eventDiscipline,
        personalBest: data.personalBest,
        experienceYears: data.experienceYears || 1,
        achievementsJson: JSON.stringify(data.achievements || []),
        statsJson: JSON.stringify({}),
      },
    });
    return {
      ...created,
      achievements: JSON.parse(created.achievementsJson || '[]'),
      stats: JSON.parse(created.statsJson || '{}'),
    };
  }

  async verifyAthlete(id: string, isVerified: boolean) {
    const updated = await prisma.athleteProfile.update({
      where: { id },
      data: { isVerified },
      include: { sportProfiles: true },
    });
    await prisma.athleteSportProfile.updateMany({
      where: { athleteProfileId: id },
      data: { isVerified },
    });
    return this.formatAthlete(updated);
  }

  async getAthleteMatchHistory(athleteName: string) {
    const events = await prisma.matchEvent.findMany({
      where: {
        isReverted: false,
        OR: [
          { actorName: athleteName },
          { secondaryActorName: athleteName },
        ],
      },
      include: { match: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    const matchMap = new Map<string, any>();
    for (const ev of events) {
      if (!matchMap.has(ev.matchId)) {
        matchMap.set(ev.matchId, {
          id: ev.match.id,
          title: ev.match.title,
          sport: ev.match.sport,
          format: ev.match.format,
          venue: ev.match.venue,
          scheduledAt: ev.match.scheduledAt,
          status: ev.match.status,
          team1Name: ev.match.team1Name,
          team2Name: ev.match.team2Name,
          team1ScoreDisplay: ev.match.team1ScoreDisplay,
          team2ScoreDisplay: ev.match.team2ScoreDisplay,
          resultSummary: ev.match.resultSummary,
          isVerified: ev.match.isVerified,
          eventsRecorded: 0,
          pointsOrRuns: 0,
        });
      }
      const m = matchMap.get(ev.matchId);
      m.eventsRecorded += 1;
      if (ev.actorName === athleteName) {
        m.pointsOrRuns += ev.value || 0;
      }
    }

    return Array.from(matchMap.values());
  }

  async getLeaderboard(sport?: string, gender?: string) {
    const where: any = {
      isPublic: true,
      isMinor: false,
    };
    if (gender && gender !== 'ALL') where.gender = gender;
    if (sport && sport !== 'ALL') {
      where.sportProfiles = { some: { sport } };
    }

    const athletes = await prisma.athleteProfile.findMany({
      where,
      include: { sportProfiles: true },
    });

    const formatted = athletes.map((a) => {
      const f = this.formatAthlete(a);
      const targetSp =
        sport && sport !== 'ALL'
          ? f.sportProfiles.find((sp: any) => sp.sport === sport) || f.sportProfiles[0]
          : f.sportProfiles[0];
      const st = targetSp?.stats || {};
      const scoreMetric =
        (st.runs || 0) +
        (st.wickets || 0) * 20 +
        (st.wins || 0) * 15 +
        (st.goals || 0) * 25 +
        (st.raidPoints || 0) * 2 +
        (st.matches || 0) * 5;
      return {
        ...f,
        primarySport: targetSp?.sport || 'Multi-Sport',
        primaryStats: st,
        scoreMetric,
      };
    });

    formatted.sort((a, b) => b.scoreMetric - a.scoreMetric);

    return {
      playerOfTheWeek: formatted[0] || null,
      leaders: formatted,
    };
  }

  private computeBadges(a: any, sportProfiles: any[]): string[] {
    const badges: string[] = [];
    if (a.isVerified) badges.push('Verified Pro');
    if (a.gender === 'Female') badges.push('Women in Sports');
    for (const sp of sportProfiles) {
      const st = sp.stats || {};
      if ((st.matches || 0) >= 30) badges.push('30+ Matches');
      if ((st.runs || 0) >= 1000) badges.push('1000+ Runs Club');
      if ((st.wickets || 0) >= 30) badges.push('30+ Wickets');
      if ((st.winPercentage || 0) >= 75) badges.push('75%+ Win Rate');
    }
    return Array.from(new Set(badges));
  }

  private formatAthlete(a: any) {
    const sportProfiles = (a.sportProfiles || []).map((sp: any) => ({
      ...sp,
      achievements: JSON.parse(sp.achievementsJson || '[]'),
      stats: JSON.parse(sp.statsJson || '{}'),
    }));
    return {
      ...a,
      sportProfiles,
      badges: this.computeBadges(a, sportProfiles),
    };
  }
}
