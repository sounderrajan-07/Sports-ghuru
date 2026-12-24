import { prisma } from '../../utils/prisma.js';
import {
  computePlayerDna,
  computeFormAndMomentum,
  computeProfileCompleteness,
} from './athlete-intelligence.js';
import { trustByAthleteIds, matchTrustLevel, TRUST_META } from '../../utils/trust.js';

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') +
    '-' +
    Math.random().toString(36).substring(2, 6)
  );
}

function buildRandomAthleteCode(digits = 4): string {
  const min = Math.pow(10, digits - 1);
  const span = 9 * min;
  return `SG-ATH-${Math.floor(min + Math.random() * span)}`;
}

async function generateUniqueAthleteCode(): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = buildRandomAthleteCode(attempt >= 5 ? 6 : 4);
    const existing = await prisma.athleteProfile.findUnique({
      where: { athleteCode: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }
  return `SG-ATH-${Date.now().toString().slice(-6)}`;
}

export class AthletesService {
  async getPublicAthletes(filters: {
    sport?: string;
    city?: string;
    gender?: string;
    search?: string;
    verifiedOnly?: boolean;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.min(60, Math.max(1, Number(filters.limit) || 24));
    const where: any = {
      isPublic: true,
      isMinor: false,
      NOT: {
        OR: [
          { displayName: { contains: 'Test Athlete', mode: 'insensitive' } },
          { displayName: { contains: 'Pathway Test', mode: 'insensitive' } },
          { displayName: { contains: 'Security Test', mode: 'insensitive' } },
        ],
      },
    };

    if (filters.city) where.city = { contains: filters.city, mode: 'insensitive' };
    if (filters.gender && filters.gender !== 'ALL') where.gender = filters.gender;
    if (filters.verifiedOnly) where.isVerified = true;
    if (filters.search) {
      where.OR = [
        { displayName: { contains: filters.search, mode: 'insensitive' } },
        { bio: { contains: filters.search, mode: 'insensitive' } },
        { locality: { contains: filters.search, mode: 'insensitive' } },
      ];
    }
    if (filters.sport && filters.sport !== 'ALL') {
      where.sportProfiles = { some: { sport: filters.sport } };
    }

    const [total, athletes] = await Promise.all([
      prisma.athleteProfile.count({ where }),
      prisma.athleteProfile.findMany({
        where,
        include: {
          sportProfiles: true,
          achievements: true,
        },
        orderBy: [{ isVerified: 'desc' }, { updatedAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    // Verified Stats headline: attach each athlete's trust summary (highest
    // level + per-level counts) so directory cards can show it without N+1 calls.
    const formatted = athletes.map((a) => this.formatAthlete(a));
    const trustMap = await trustByAthleteIds(formatted.map((a: any) => a.id));
    return {
      items: formatted.map((a: any) => ({ ...a, trust: trustMap.get(a.id) || null })),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async resolvePassportCode(rawInput: string, viewerUserId?: string, viewerRole?: string) {
    let token = String(rawInput || '').trim();
    if (!token) throw Object.assign(new Error('QR or athlete code required'), { statusCode: 400 });

    const matchUrl = token.match(/\/athletes\/([^/?#]+)/i);
    if (matchUrl?.[1]) token = decodeURIComponent(matchUrl[1]);

    const athlete = await prisma.athleteProfile.findFirst({
      where: {
        OR: [
          { athleteCode: { equals: token, mode: 'insensitive' } },
          { shareSlug: { equals: token, mode: 'insensitive' } },
        ],
      },
      include: { sportProfiles: true },
    });
    if (!athlete) {
      throw Object.assign(new Error(`No athlete passport matches "${token}".`), { statusCode: 404 });
    }

    // Privacy: only the athlete themselves, a platform admin, or a coach with an
    // accepted link to this athlete may view a private/minor passport. A blanket
    // COACH exemption was enumerable because athlete codes are sequential.
    const isOwnerOrAdmin = await this.canViewPrivateAthlete(viewerUserId, viewerRole, athlete);

    if ((!athlete.isPublic || athlete.isMinor) && !isOwnerOrAdmin) {
      throw Object.assign(new Error('This athlete passport is private'), { statusCode: 403 });
    }

    return {
      id: athlete.id,
      athleteCode: athlete.athleteCode,
      shareSlug: athlete.shareSlug,
      displayName: athlete.displayName,
      city: athlete.city,
      photoUrl: athlete.photoUrl,
      isVerified: athlete.isVerified,
      sports: athlete.sportProfiles.map((s) => s.sport),
    };
  }

  async getAthleteBySlug(slug: string, viewerUserId?: string, viewerRole?: string) {
    const athlete = await prisma.athleteProfile.findUnique({
      where: { shareSlug: slug },
      include: {
        sportProfiles: true,
        careerEntries: { orderBy: { createdAt: 'desc' } },
        achievements: { orderBy: { createdAt: 'desc' } },
        mediaMoments: {
          where: { moderationStatus: 'APPROVED' },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!athlete) {
      throw Object.assign(new Error('Athlete profile not found'), { statusCode: 404 });
    }

    const isOwnerOrAdmin = await this.canViewPrivateAthlete(viewerUserId, viewerRole, athlete);

    if ((!athlete.isPublic || athlete.isMinor) && !isOwnerOrAdmin) {
      throw Object.assign(new Error('This athlete profile is private'), { statusCode: 403 });
    }

    const [matchHistory, ecosystem] = await Promise.all([
      this.getAthleteMatchHistory(athlete.displayName, athlete.id),
      this.getAthleteEcosystem(athlete, isOwnerOrAdmin),
    ]);
    const formatted = this.formatAthlete(athlete, isOwnerOrAdmin);
    await this.enrichLiveTrends(formatted.id, formatted.sportProfiles, matchHistory);
    const trust = (await trustByAthleteIds([athlete.id])).get(athlete.id) || null;
    const statsProvenance = {
      verifiedMatchCount: matchHistory.filter((m) => m.isVerified).length,
      recordedMatchCount: matchHistory.length,
      totalEventsLogged: matchHistory.reduce((s, m) => s + (m.eventsRecorded || 0), 0),
      verifiedStatsProfile: Boolean(athlete.statsVerified),
      trust,
    };

    return {
      ...formatted,
      matchHistory,
      ...ecosystem,
      statsProvenance,
      trust,
      completeness: computeProfileCompleteness(formatted),
    };
  }

  async compareAthletes(ids: string[], sport?: string) {
    if (ids.length < 2) {
      throw Object.assign(new Error('Select at least 2 athletes to compare'), { statusCode: 400 });
    }

    const athletes = await prisma.athleteProfile.findMany({
      where: {
        id: { in: ids },
        isPublic: true,
        isMinor: false,
      },
      include: {
        sportProfiles: true,
        achievements: true,
      },
    });

    if (athletes.length < 2) {
      throw Object.assign(new Error('Two public athletes are required for comparison'), { statusCode: 404 });
    }

    const formatted = athletes.map((a) => this.formatAthlete(a));
    const targetSport = sport || formatted[0].sportProfiles?.[0]?.sport || 'Cricket';
    const sameSport = formatted.every((a) =>
      a.sportProfiles?.some((sp: any) => sp.sport === targetSport)
    );

    const trustMap = await trustByAthleteIds(formatted.map((a: any) => a.id));
    const compared = formatted.map((a) => {
      const sp = a.sportProfiles?.find((s: any) => s.sport === targetSport) || a.sportProfiles?.[0];
      return {
        id: a.id,
        shareSlug: a.shareSlug,
        displayName: a.displayName,
        photoUrl: a.photoUrl,
        city: a.city,
        ageCategory: a.ageCategory,
        isVerified: a.isVerified,
        trust: trustMap.get(a.id) || null,
        sport: sp?.sport || 'Multi-Sport',
        playingRole: sp?.playingRole || 'Athlete',
        stats: sp?.stats || {},
        playerDna: sp?.playerDna || null,
        achievementCount: a.achievements?.length || 0,
      };
    });

    return {
      targetSport,
      sameSport,
      warning: sameSport
        ? null
        : 'Cross-sport comparison is exploratory only — raw metrics across different sports are not directly equivalent.',
      athletes: compared,
    };
  }

  async getMyDashboard(userId: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });

    let athlete = await prisma.athleteProfile.findFirst({
      where: { userId },
      include: {
        sportProfiles: true,
        careerEntries: { orderBy: { createdAt: 'desc' } },
        achievements: { orderBy: { createdAt: 'desc' } },
        mediaMoments: { orderBy: { createdAt: 'desc' } },
        goals: { orderBy: { createdAt: 'desc' } },
        claims: { orderBy: { createdAt: 'desc' } },
      },
    });

    // Prevent legacy minor/child profiles from hijacking the logged-in adult's own athlete dashboard.
    if (athlete && athlete.isMinor && athlete.displayName.toLowerCase() !== user.fullName.toLowerCase()) {
      await prisma.athleteProfile.update({
        where: { id: athlete.id },
        data: { userId: null },
      });
      athlete = null;
    }

    if (!athlete) {
      let baseSlug = slugify(user.fullName) || `athlete-${userId.slice(0, 6)}`;
      const existingSlug = await prisma.athleteProfile.findUnique({ where: { shareSlug: baseSlug } });
      if (existingSlug) baseSlug = `${baseSlug}-${userId.slice(0, 4)}`;

      athlete = await prisma.athleteProfile.create({
        data: {
          userId,
          shareSlug: baseSlug,
          athleteCode: await generateUniqueAthleteCode(),
          displayName: user.fullName,
          ageCategory: 'Open',
          city: 'Chennai',
          country: 'India',
          contactPhone: user.phone,
          contactEmail: user.email,
          profileTheme: 'EMERALD_STRIKER',
          bio: 'Sports Ghuru Athlete Universe Profile',
          isPublic: true,
          isMinor: false,
        },
        include: {
          sportProfiles: true,
          careerEntries: true,
          achievements: true,
          mediaMoments: true,
          goals: true,
          claims: true,
        },
      });
      await this.claimInvitedTeamMemberships(userId, athlete.id, user.phone);
    }

    const [matchHistory, ecosystem] = await Promise.all([
      this.getAthleteMatchHistory(athlete.displayName, athlete.id),
      this.getAthleteEcosystem(athlete, true),
    ]);
    const formatted = this.formatAthlete(athlete, true);
    await this.enrichLiveTrends(formatted.id, formatted.sportProfiles, matchHistory);
    // Keep sport-profile match counters consistent with verified recorded matchHistory.
    if (Array.isArray(formatted.sportProfiles)) {
      formatted.sportProfiles = formatted.sportProfiles.map((sp: any) => {
        const sportMatches = matchHistory.filter(
          (m) => String(m.sport || '').toLowerCase() === String(sp.sport || '').toLowerCase()
        );
        return {
          ...sp,
          stats: {
            ...(sp.stats || {}),
            matches: sportMatches.length,
          },
        };
      });
    }
    const trust = (await trustByAthleteIds([athlete.id])).get(athlete.id) || null;
    const statsProvenance = {
      verifiedMatchCount: matchHistory.filter((m) => m.isVerified).length,
      recordedMatchCount: matchHistory.length,
      totalEventsLogged: matchHistory.reduce((s, m) => s + (m.eventsRecorded || 0), 0),
      verifiedStatsProfile: Boolean(athlete.statsVerified),
      trust,
    };

    return {
      profile: formatted,
      goals: athlete.goals,
      claims: athlete.claims,
      matchHistory,
      ...ecosystem,
      statsProvenance,
      trust,
      completeness: computeProfileCompleteness(formatted),
    };
  }

  /**
   * Monthly Pathway Report (Player DNA → pathway).
   * Turns raw scoring + attendance into a parent/coach-readable monthly
   * summary: form trend, strengths/weaknesses, attendance consistency, one
   * recommended focus drill, one recommended course, and an explainable
   * trial-readiness score. Available in English and Tamil; always free for
   * the athlete (player stats are never paywalled).
   */
  async getPathwayReport(userId: string, opts: { month?: string; sport?: string } = {}) {
    let athlete = await prisma.athleteProfile.findFirst({
      where: { userId },
      include: { sportProfiles: true },
    });
    if (!athlete) {
      // Mirror the dashboard: athlete profiles are lazily created on first
      // visit, so a newly registered user may not have one yet.
      await this.getMyDashboard(userId).catch(() => null);
      athlete = await prisma.athleteProfile.findFirst({
        where: { userId },
        include: { sportProfiles: true },
      });
    }
    if (!athlete) {
      throw Object.assign(new Error('Athlete profile not found. Open your athlete dashboard first.'), { statusCode: 404 });
    }

    const monthMatch = /^(\d{4})-(\d{2})$/.exec(opts.month || '');
    const now = new Date();
    const year = monthMatch ? Number(monthMatch[1]) : now.getFullYear();
    const monthNum = monthMatch ? Number(monthMatch[2]) : now.getMonth() + 1;
    if (monthNum < 1 || monthNum > 12) {
      throw Object.assign(new Error('Invalid month, expected YYYY-MM'), { statusCode: 400 });
    }
    const month = `${year}-${String(monthNum).padStart(2, '0')}`;
    const monthStart = `${month}-01`;
    const nextMonthDate = new Date(Date.UTC(year, monthNum, 1));
    const monthEnd = nextMonthDate.toISOString().slice(0, 10); // exclusive

    const primarySportProfile =
      athlete.sportProfiles.find((sp) => sp.sport === opts.sport) || athlete.sportProfiles[0];
    const primarySport = primarySportProfile?.sport || opts.sport || 'Cricket';

    let stats: Record<string, any> = {};
    try { stats = JSON.parse(primarySportProfile?.statsJson || '{}'); } catch { stats = {}; }

    const dna = primarySportProfile
      ? computePlayerDna(primarySport, stats, primarySportProfile.experienceYears || 1, Boolean(primarySportProfile.isVerified))
      : null;

    const strengths = (dna?.dimensions || [])
      .filter((d) => d.score >= 70)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((d) => ({ label: d.label, score: d.score, detail: d.rawValue }));
    const weaknesses = (dna?.dimensions || [])
      .filter((d) => d.score < 60)
      .sort((a, b) => a.score - b.score)
      .slice(0, 3)
      .map((d) => ({ label: d.label, score: d.score, detail: d.rawValue, explanation: d.explanation }));

    // Match volume + form from synced per-match stat rows.
    const statRows = await prisma.playerMatchStat.findMany({
      where: { athleteProfileId: athlete.id },
      select: { matchId: true, statsJson: true, isVerified: true, syncedAt: true },
      orderBy: { syncedAt: 'asc' },
      take: 300,
    });
    let matchesThisMonth = 0;
    let matchesLast90Days = 0;
    const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    const monthShort = `${month}`;
    const primaryMetricKey =
      primarySport === 'Cricket' ? 'runs'
      : primarySport === 'Football' ? 'goals'
      : primarySport === 'Kabaddi' ? 'raidPoints'
      : 'points';
    let valueThisMonth = 0;
    const byMonth = new Map<string, { month: string; matches: number; value: number }>();
    for (const row of statRows) {
      const d = new Date(row.syncedAt);
      if (Number.isNaN(d.getTime())) continue;
      const key = d.toISOString().slice(0, 7);
      let parsed: Record<string, any> = {};
      try { parsed = JSON.parse(row.statsJson || '{}'); } catch {}
      const value = Number(parsed[primaryMetricKey] ?? parsed.points ?? parsed.runs ?? 0) || 0;
      const bucket = byMonth.get(key) || { month: key, matches: 0, value: 0 };
      bucket.matches += 1;
      bucket.value += value;
      byMonth.set(key, bucket);
      if (key === monthShort) { matchesThisMonth += 1; valueThisMonth += value; }
      if (d >= ninetyDaysAgo) matchesLast90Days += 1;
    }
    const formTrend = [...byMonth.values()].slice(-6);

    // Attendance consistency via the linked academy student record.
    const academyStudent = await prisma.academyStudent.findFirst({
      where: { athleteProfileId: athlete.id },
      select: { id: true, academyId: true },
    });
    let attendance: { sessions: number; presentRate: number | null; label: string } = {
      sessions: 0,
      presentRate: null,
      label: 'No academy attendance linked yet',
    };
    if (academyStudent) {
      const rows = await prisma.academyAttendance.findMany({
        where: {
          studentId: academyStudent.id,
          sessionDate: { gte: monthStart, lt: monthEnd },
        },
        select: { status: true },
      });
      const attended = rows.filter((r) => ['PRESENT', 'LATE'].includes(r.status)).length;
      const rate = rows.length ? Math.round((attended / rows.length) * 100) : null;
      attendance = {
        sessions: rows.length,
        presentRate: rate,
        label:
          rate === null ? 'No sessions recorded this month'
          : rate >= 85 ? 'Excellent consistency'
          : rate >= 65 ? 'Regular attendance'
          : 'Attendance needs attention',
      };
    }

    const trust = (await trustByAthleteIds([athlete.id])).get(athlete.id) || null;

    // Trial readiness: explainable points, never a black box.
    const dnaAvg = dna?.dimensions?.length
      ? dna.dimensions.reduce((s, d) => s + d.score, 0) / dna.dimensions.length
      : 0;
    const readinessFactors = [
      {
        label: 'Match exposure (last 90 days)',
        points: Math.min(30, matchesLast90Days * 5),
        max: 30,
        detail: `${matchesLast90Days} recorded matches`,
      },
      {
        label: 'Verified matches share',
        points: trust ? Math.round((trust.verifiedShare / 100) * 30) : 0,
        max: 30,
        detail: trust ? `${trust.verifiedMatches} of ${trust.totalMatches} matches independently verified` : 'No completed matches yet',
      },
      {
        label: 'Academy attendance consistency',
        points: attendance.presentRate !== null ? Math.round((attendance.presentRate / 100) * 25) : 0,
        max: 25,
        detail: attendance.presentRate !== null ? `${attendance.presentRate}% this month (${attendance.sessions} sessions)` : attendance.label,
      },
      {
        label: 'Performance level (Player DNA)',
        points: dna?.available ? Math.round(Math.min(15, (dnaAvg / 100) * 15)) : (Number(stats.matches || 0) >= 5 ? 8 : 0),
        max: 15,
        detail: dna?.available ? `Average DNA score ${Math.round(dnaAvg)} across ${dna.dimensions.length} dimensions` : 'Needs 5+ matches for DNA',
      },
    ];
    const trialReadiness = Math.max(0, Math.min(100, readinessFactors.reduce((s, f) => s + f.points, 0)));
    const readinessBand =
      trialReadiness >= 75 ? 'Ready for competitive trials'
      : trialReadiness >= 50 ? 'Almost there — a few more verified matches will help'
      : trialReadiness >= 30 ? 'Building match exposure'
      : 'Early development — keep playing regular matches';

    const weakestKey = weaknesses[0]?.label || '';
    const drillFor = (label: string): { focusEn: string; focusTa: string } => {
      const l = label.toLowerCase();
      if (l.includes('raid')) return { focusEn: 'Bonus-line raid practice + toe-touch ladders (15 min daily)', focusTa: 'போனஸ்-லைன் ரெய்டு பயிற்சி + கால்விரல் தொடுதல் பயிற்சி (தினமும் 15 நிமிடம்)' };
      if (l.includes('tackl') || l.includes('defen')) return { focusEn: 'Ankle-hold and thigh-hold chain drills with a partner', focusTa: 'பார்ட்னருடன் கணுக்கால் / தொடை பிடிப்பு பயிற்சி' };
      if (l.includes('bowl') || l.includes('wicket') || l.includes('econom')) return { focusEn: 'Yorker and slower-ball block: 24 balls at a target, twice a week', focusTa: 'யார்க்கர் + மெதுவான பந்து பயிற்சி: இலக்கை நோக்கி 24 பந்துகள், வாரத்திற்கு இருமுறை' };
      if (l.includes('goal') || l.includes('finish')) return { focusEn: 'One-touch finishing: 20 shots from cut-backs per session', focusTa: 'ஒரே தொடுதலில் முடித்தல்: ஒரு பயிற்சிக்கு 20 ஷாட்கள்' };
      if (l.includes('batt') || l.includes('strike') || l.includes('scor')) return { focusEn: 'Scenario batting: 30 balls chasing a set strike-rate target', focusTa: 'சூழ்நிலை பேட்டிங்: நிர்ணயித்த ஸ்ட்ரைக்-ரேட்டை நோக்கி 30 பந்துகள்' };
      return { focusEn: 'Small-sided games with a coach-set scoring target', focusTa: 'பயிற்சியாளர் நிர்ணயித்த இலக்குடன் சிறிய அணி போட்டிகள்' };
    };
    const recommendedDrill = drillFor(weakestKey);

    const recommendedCourseRow = await prisma.trainingCourse.findFirst({
      where: { sport: primarySport, status: 'PUBLISHED' },
      orderBy: [{ feeInr: 'asc' }, { createdAt: 'desc' }],
      select: { id: true, title: true, level: true, feeInr: true, durationWeeks: true, sessionsCount: true },
    });

    const firstName = athlete.displayName.split(' ')[0];
    const summaryEn = `${firstName} played ${matchesThisMonth} recorded match(es) in ${month} (${valueThisMonth} ${primaryMetricKey} contributions). Strongest area: ${strengths[0]?.label || 'match temperament'}. Focus area: ${weaknesses[0]?.label || 'all-round consistency'}. Trial readiness: ${trialReadiness}/100 — ${readinessBand}.`;
    const summaryTa = `${firstName} இந்த மாதம் ${matchesThisMonth} போட்டிகளில் விளையாடினார். பலமான பகுதி: ${strengths[0]?.label || 'போட்டி மனப்பான்மை'}. கவனம் தேவை: ${weaknesses[0]?.label || 'நிலைத்தன்மை'}. டிரையல் தயார்நிலை: ${trialReadiness}/100.`;

    return {
      athleteId: athlete.id,
      displayName: athlete.displayName,
      shareSlug: athlete.shareSlug,
      sport: primarySport,
      month,
      matchesThisMonth,
      valueThisMonth,
      primaryMetric: primaryMetricKey,
      formTrend,
      strengths,
      weaknesses,
      attendance,
      trust,
      trialReadiness,
      readinessBand,
      readinessFactors,
      recommendedDrill,
      recommendedCourse: recommendedCourseRow
        ? { ...recommendedCourseRow, url: `/courses/${recommendedCourseRow.id}` }
        : null,
      summaryEn,
      summaryTa,
    };
  }

  private async claimInvitedTeamMemberships(userId: string, athleteProfileId: string, phone?: string | null) {
    const orClauses: any[] = [{ userId }];
    if (phone && phone.trim().length >= 8) {
      orClauses.push({ usernameOrPhone: phone.trim() });
    }
    await prisma.teamMember.updateMany({
      where: {
        OR: orClauses,
        athleteProfileId: null,
      },
      data: {
        userId,
        athleteProfileId,
      },
    });
  }

  async upsertMyProfile(userId: string, data: any) {
    const existing = await prisma.athleteProfile.findFirst({ where: { userId } });
    const isPublic = data.isMinor ? false : data.isPublic ?? true;
    const interestedSportsJson = Array.isArray(data.interestedSports)
      ? JSON.stringify(data.interestedSports)
      : existing?.interestedSportsJson || '[]';

    // Duplicate athlete identity check by normalized phone (10 digits) or email
    const cleanPhoneDigits = String(data.contactPhone || '').replace(/\D/g, '').slice(-10);
    const cleanEmail = String(data.contactEmail || '').trim().toLowerCase();
    const dupOr: any[] = [];
    if (cleanPhoneDigits.length === 10) {
      dupOr.push({ contactPhone: { endsWith: cleanPhoneDigits } });
    }
    if (cleanEmail.includes('@')) {
      dupOr.push({ contactEmail: { equals: cleanEmail, mode: 'insensitive' } });
    }
    if (dupOr.length > 0) {
      const duplicate = await prisma.athleteProfile.findFirst({
        where: {
          OR: dupOr,
          userId: { not: userId },
          ...(existing ? { id: { not: existing.id } } : {}),
        },
        select: { id: true, athleteCode: true, displayName: true },
      });
      if (duplicate) {
        throw Object.assign(
          new Error(
            `An athlete passport (${duplicate.displayName} • ${duplicate.athleteCode}) already exists with this phone number or email.`
          ),
          { statusCode: 409, code: 'DUPLICATE_ATHLETE_CONTACT' }
        );
      }
    }

    if (existing) {
      const updated = await prisma.athleteProfile.update({
        where: { id: existing.id },
        data: {
          displayName: data.displayName ?? existing.displayName,
          photoUrl: data.photoUrl !== undefined ? data.photoUrl : existing.photoUrl,
          coverImageUrl: data.coverImageUrl !== undefined ? data.coverImageUrl : existing.coverImageUrl,
          ageCategory: data.ageCategory ?? existing.ageCategory,
          gender: data.gender ?? existing.gender,
          country: data.country ?? existing.country,
          city: data.city ?? existing.city,
          locality: data.locality !== undefined ? data.locality : existing.locality,
          playerRegion: data.playerRegion !== undefined ? data.playerRegion : existing.playerRegion,
          contactPhone: data.contactPhone !== undefined ? data.contactPhone : existing.contactPhone,
          contactEmail: data.contactEmail !== undefined ? data.contactEmail : existing.contactEmail,
          avatarPreset: data.avatarPreset !== undefined ? data.avatarPreset : existing.avatarPreset,
          profileTheme: data.profileTheme ?? existing.profileTheme,
          jerseyNumber: data.jerseyNumber !== undefined ? (data.jerseyNumber ? Number(data.jerseyNumber) : null) : existing.jerseyNumber,
          interestedSportsJson,
          dominantSide: data.dominantSide !== undefined ? data.dominantSide : existing.dominantSide,
          fitnessLevel: data.fitnessLevel ?? existing.fitnessLevel,
          playingMotto: data.playingMotto !== undefined ? data.playingMotto : existing.playingMotto,
          bio: data.bio !== undefined ? data.bio : existing.bio,
          careerStatus: data.careerStatus ?? existing.careerStatus,
          isMinor: data.isMinor ?? existing.isMinor,
          isPublic: data.isMinor ? Boolean(data.isPublic) : data.isPublic ?? existing.isPublic,
          academyId: data.academyId !== undefined ? data.academyId : existing.academyId,
          coachName: data.coachName !== undefined ? data.coachName : existing.coachName,
        },
        include: { sportProfiles: true },
      });
      await this.claimInvitedTeamMemberships(userId, updated.id, updated.contactPhone);
      return this.formatAthlete(updated, true);
    }

    const created = await prisma.athleteProfile.create({
      data: {
        userId,
        shareSlug: slugify(data.displayName),
        athleteCode: await generateUniqueAthleteCode(),
        displayName: data.displayName,
        photoUrl: data.photoUrl || null,
        coverImageUrl: data.coverImageUrl || null,
        ageCategory: data.ageCategory || 'Open',
        gender: data.gender || 'Male',
        country: data.country || 'India',
        city: data.city || 'Chennai',
        locality: data.locality || null,
        playerRegion: data.playerRegion || null,
        contactPhone: data.contactPhone || null,
        contactEmail: data.contactEmail || null,
        avatarPreset: data.avatarPreset || null,
        profileTheme: data.profileTheme || 'EMERALD_STRIKER',
        jerseyNumber: data.jerseyNumber ? Number(data.jerseyNumber) : null,
        interestedSportsJson,
        dominantSide: data.dominantSide || null,
        fitnessLevel: data.fitnessLevel || 'Club Level',
        playingMotto: data.playingMotto || null,
        bio: data.bio || null,
        careerStatus: data.careerStatus || 'ACTIVE',
        isMinor: Boolean(data.isMinor),
        isPublic,
        academyId: data.academyId || null,
        coachName: data.coachName || null,
      },
      include: { sportProfiles: true },
    });
    await this.claimInvitedTeamMemberships(userId, created.id, created.contactPhone);
    return this.formatAthlete(created, true);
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

  async addCareerEntry(userId: string, data: any) {
    const dashboard = await this.getMyDashboard(userId);
    return prisma.athleteCareerEntry.create({
      data: {
        athleteProfileId: dashboard.profile.id,
        eventType: data.eventType || 'COMPETITION',
        title: data.title,
        organization: data.organization || null,
        sport: data.sport || 'Cricket',
        season: data.season || '2026',
        dateRange: data.dateRange || '2026',
        description: data.description || null,
        sourceLabel: 'SELF_REPORTED',
        verificationStatus: 'PENDING_REVIEW',
      },
    });
  }

  async addAchievement(userId: string, data: any) {
    const dashboard = await this.getMyDashboard(userId);
    return prisma.athleteAchievement.create({
      data: {
        athleteProfileId: dashboard.profile.id,
        title: data.title,
        event: data.event,
        sport: data.sport || 'Cricket',
        date: data.date || '2026',
        category: data.category || 'COMPETITION',
        tier: data.tier || 'GOLD',
        description: data.description || null,
        sourceLabel: 'SELF_REPORTED',
        verificationStatus: 'PENDING_REVIEW',
      },
    });
  }

  async addMediaMoment(userId: string, data: any) {
    const dashboard = await this.getMyDashboard(userId);
    if (!data.rightsConfirmed) {
      throw Object.assign(new Error('Media rights and consent confirmation is required'), { statusCode: 400 });
    }
    return prisma.athleteMedia.create({
      data: {
        athleteProfileId: dashboard.profile.id,
        mediaType: data.mediaType || 'PHOTO',
        url: data.url,
        title: data.title,
        momentType: data.momentType || 'HIGHLIGHT',
        sport: data.sport || 'Cricket',
        matchTag: data.matchTag || null,
        competitionTag: data.competitionTag || null,
        rightsConfirmed: true,
        moderationStatus: 'APPROVED',
      },
    });
  }

  async addGoal(userId: string, data: any) {
    const dashboard = await this.getMyDashboard(userId);
    return prisma.athleteGoal.create({
      data: {
        athleteProfileId: dashboard.profile.id,
        title: data.title,
        sport: data.sport || 'Cricket',
        targetValue: data.targetValue,
        currentValue: data.currentValue || 'In Progress',
        targetDate: data.targetDate || null,
        reflectionNotes: data.reflectionNotes || null,
        isPrivate: true,
      },
    });
  }

  async submitClaimOrReport(athleteProfileId: string, userId: string | undefined, data: any) {
    return prisma.athleteClaimOrReport.create({
      data: {
        athleteProfileId,
        submittedByUserId: userId || null,
        requestType: data.requestType || 'CORRECTION',
        targetField: data.targetField || null,
        details: data.details,
        evidenceUrl: data.evidenceUrl || null,
        status: 'PENDING',
      },
    });
  }

  async getPendingClaims() {
    return prisma.athleteClaimOrReport.findMany({
      include: { athleteProfile: { select: { id: true, displayName: true, shareSlug: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async resolveClaimOrReport(claimId: string, status: 'APPROVED' | 'REJECTED', reviewNotes?: string) {
    const claim = await prisma.athleteClaimOrReport.update({
      where: { id: claimId },
      data: { status, reviewNotes: reviewNotes || null },
    });
    if (status === 'APPROVED' && claim.requestType === 'CLAIM' && claim.submittedByUserId) {
      await prisma.athleteProfile.update({
        where: { id: claim.athleteProfileId },
        data: { userId: claim.submittedByUserId, claimStatus: 'CLAIMED', identityVerified: true },
      });
    }
    return claim;
  }

  async verifyAthlete(id: string, isVerified: boolean) {
    const updated = await prisma.athleteProfile.update({
      where: { id },
      data: { isVerified, identityVerified: isVerified, statsVerified: isVerified },
      include: { sportProfiles: true },
    });
    await prisma.athleteSportProfile.updateMany({
      where: { athleteProfileId: id },
      data: { isVerified },
    });
    return this.formatAthlete(updated);
  }

  async getAthleteMatchHistory(athleteName: string, athleteProfileId?: string) {
    const [events, lineupEntries] = await Promise.all([
      prisma.matchEvent.findMany({
        where: {
          isReverted: false,
          OR: [{ actorName: athleteName }, { secondaryActorName: athleteName }],
        },
        include: { match: true },
        orderBy: { createdAt: 'desc' },
        take: 150,
      }),
      athleteProfileId
        ? prisma.matchLineupPlayer.findMany({
            where: {
              OR: [{ athleteProfileId }, { playerName: athleteName }],
            },
            include: { match: true },
            orderBy: { createdAt: 'desc' },
            take: 50,
          })
        : Promise.resolve([]),
    ]);

    const matchMap = new Map<string, any>();
    for (const lp of lineupEntries) {
      if (!lp.match) continue;
      if (!matchMap.has(lp.matchId)) {
        matchMap.set(lp.matchId, {
          id: lp.match.id,
          title: lp.match.title,
          sport: lp.match.sport,
          format: lp.match.format,
          tournamentId: lp.match.tournamentId,
          tournamentName: (() => {
            try {
              return JSON.parse(lp.match.rulesConfigJson || '{}').tournamentName || null;
            } catch {
              return null;
            }
          })(),
          venue: lp.match.venue,
          scheduledAt: lp.match.scheduledAt,
          status: lp.match.status,
          team1Name: lp.match.team1Name,
          team2Name: lp.match.team2Name,
          team1ScoreDisplay: lp.match.team1ScoreDisplay,
          team2ScoreDisplay: lp.match.team2ScoreDisplay,
          resultSummary: lp.match.resultSummary,
          winnerName: lp.match.winnerName,
          isVerified: lp.match.isVerified,
          trustLevel: matchTrustLevel(lp.match),
          trustLabel: TRUST_META[matchTrustLevel(lp.match)].label,
          eventsRecorded: 0,
          pointsOrRuns: 0,
          roleInMatch: lp.role,
          lineupStatus: lp.lineupStatus,
        });
      }
    }

    for (const ev of events) {
      if (!matchMap.has(ev.matchId)) {
        matchMap.set(ev.matchId, {
          id: ev.match.id,
          title: ev.match.title,
          sport: ev.match.sport,
          format: ev.match.format,
          tournamentId: ev.match.tournamentId,
          tournamentName: (() => {
            try {
              return JSON.parse(ev.match.rulesConfigJson || '{}').tournamentName || null;
            } catch {
              return null;
            }
          })(),
          venue: ev.match.venue,
          scheduledAt: ev.match.scheduledAt,
          status: ev.match.status,
          team1Name: ev.match.team1Name,
          team2Name: ev.match.team2Name,
          team1ScoreDisplay: ev.match.team1ScoreDisplay,
          team2ScoreDisplay: ev.match.team2ScoreDisplay,
          resultSummary: ev.match.resultSummary,
          winnerName: ev.match.winnerName,
          isVerified: ev.match.isVerified,
          trustLevel: matchTrustLevel(ev.match),
          trustLabel: TRUST_META[matchTrustLevel(ev.match)].label,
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

  private async getAthleteEcosystem(athlete: any, includePrivate = false) {
    const teamOrFilters: any[] = [{ athleteProfileId: athlete.id }, { playerName: athlete.displayName }];
    if (athlete.userId) teamOrFilters.push({ userId: athlete.userId });

    const [teamMembers, coachLinks, trainingAssignments, assessments, academyStudents, courseEnrolments] = await Promise.all([
      prisma.teamMember.findMany({
        where: { OR: teamOrFilters },
        include: {
          team: {
            include: { _count: { select: { members: true } } },
          },
        },
        orderBy: [{ isActive: 'desc' }, { joinedAt: 'desc' }],
      }),
      prisma.coachAthleteLink.findMany({
        where: { athleteProfileId: athlete.id },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.trainingPlanAssignment.findMany({
        where: { athleteProfileId: athlete.id },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.coachAssessment.findMany({
        where: { athleteProfileId: athlete.id },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.academyStudent.findMany({
        where: { athleteProfileId: athlete.id },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.courseEnrolment.findMany({
        where: {
          OR: [
            { athleteProfileId: athlete.id },
            ...(athlete.userId ? [{ userId: athlete.userId }] : []),
          ],
        },
        include: { course: true },
        orderBy: { enrolledAt: 'desc' },
      }),
    ]);

    const seenTeams = new Set<string>();
    const teams: any[] = [];
    const teamHistory: any[] = [];
    for (const tm of teamMembers) {
      if (!tm.team) continue;
      teamHistory.push({
        id: tm.id,
        teamId: tm.team.id,
        teamName: tm.team.name,
        shortCode: tm.team.shortCode,
        sport: tm.team.sport,
        city: tm.team.city,
        logoUrl: tm.team.logoUrl,
        playerRole: tm.role,
        jerseyNumber: tm.jerseyNumber,
        isActive: tm.isActive,
        eligibilityStatus: tm.eligibilityStatus,
        isCaptain: tm.team.captainName === athlete.displayName,
        isViceCaptain: tm.team.viceCaptainName === athlete.displayName,
        joinedAt: tm.joinedAt,
        leftAt: tm.leftAt,
      });
      if (!tm.isActive || seenTeams.has(tm.team.id)) continue;
      seenTeams.add(tm.team.id);
      teams.push({
        id: tm.team.id,
        name: tm.team.name,
        shortCode: tm.team.shortCode,
        sport: tm.team.sport,
        city: tm.team.city,
        logoUrl: tm.team.logoUrl,
        captainName: tm.team.captainName,
        coachName: tm.team.coachName,
        memberCount: tm.team._count?.members || 0,
        playerRole: tm.role,
        jerseyNumber: tm.jerseyNumber,
        eligibilityStatus: tm.eligibilityStatus,
        joinedAt: tm.joinedAt,
      });
    }

    const teamNames = teams.map((t) => t.name);
    const coachIds = Array.from(
      new Set([
        ...coachLinks.map((c) => c.coachProfileId),
        ...trainingAssignments.map((t) => t.coachProfileId),
        ...assessments.map((a) => a.coachProfileId),
      ])
    );
    const planIds = Array.from(new Set(trainingAssignments.map((t) => t.trainingPlanId)));
    const academyIds = Array.from(
      new Set([athlete.academyId, ...academyStudents.map((s) => s.academyId)].filter(Boolean) as string[])
    );

    const regOrFilters: any[] = [{ teamOrParticipantName: athlete.displayName }];
    if (athlete.userId) regOrFilters.push({ userId: athlete.userId });
    if (teamNames.length > 0) regOrFilters.push({ teamOrParticipantName: { in: teamNames } });

    const [coachesList, plansList, academiesList, tournamentRegs] = await Promise.all([
      coachIds.length > 0 ? prisma.coachProfile.findMany({ where: { id: { in: coachIds } } }) : Promise.resolve([]),
      planIds.length > 0 ? prisma.trainingPlan.findMany({ where: { id: { in: planIds } } }) : Promise.resolve([]),
      academyIds.length > 0
        ? prisma.academy.findMany({ where: { id: { in: academyIds } }, include: { locations: { take: 1 } } })
        : Promise.resolve([]),
      prisma.tournamentRegistration.findMany({
        where: { OR: regOrFilters },
        include: { tournament: true },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const coachMap = new Map(coachesList.map((c) => [c.id, c]));
    const planMap = new Map(plansList.map((p) => [p.id, p]));
    const academyMap = new Map(academiesList.map((a) => [a.id, a]));

    const coachRelationships = coachLinks.map((link) => {
      const c = coachMap.get(link.coachProfileId);
      return {
        id: link.id,
        coachProfileId: link.coachProfileId,
        coachName: c?.fullName || 'Verified Coach',
        sport: c?.sport || 'Multi-Sport',
        specialisation: c?.specialisation || '',
        city: c?.city || '',
        isVerified: Boolean(c?.isVerified),
        rating: c?.rating || 4.8,
        photoUrl: c?.photoUrl || null,
        status: link.status,
        goalsSummary: link.goalsSummary,
        privateNotes: includePrivate ? link.privateNotes : null,
        startedAt: link.startedAt,
      };
    });

    const trainingRecords = trainingAssignments.map((ta) => {
      const plan = planMap.get(ta.trainingPlanId);
      const c = coachMap.get(ta.coachProfileId);
      return {
        id: ta.id,
        title: plan?.title || 'Training Plan',
        sport: plan?.sport || 'Multi-Sport',
        objective: plan?.objective || '',
        level: plan?.level || 'Intermediate',
        durationWeeks: plan?.durationWeeks || 4,
        coachName: c?.fullName || null,
        status: ta.status,
        dueDate: ta.dueDate,
        completionNotes: ta.completionNotes,
        completedAt: ta.completedAt,
      };
    });

    const formattedAssessments = assessments.map((a) => ({
      id: a.id,
      sport: a.sport,
      assessmentTitle: a.assessmentTitle,
      assessedAt: a.assessedAt,
      metrics: (() => {
        try {
          return JSON.parse(a.metricsJson || '[]');
        } catch {
          return [];
        }
      })(),
      coachName: coachMap.get(a.coachProfileId)?.fullName || null,
      observations: includePrivate ? a.observations : null,
    }));

    const academies = academyIds.map((id) => {
      const acad = academyMap.get(id);
      const studentRec = academyStudents.find((s) => s.academyId === id);
      return {
        id,
        name: acad?.name || 'Academy',
        slug: acad?.slug || '',
        tagline: acad?.tagline || '',
        logoUrl: acad?.logoUrl || null,
        verificationStatus: acad?.verificationStatus || 'DRAFT',
        rating: acad?.rating || 4.8,
        city: acad?.locations?.[0]?.city || 'India',
        studentSport: studentRec?.sport || null,
        skillLevel: studentRec?.skillLevel || null,
        admissionDate: studentRec?.admissionDate || null,
        studentStatus: studentRec?.status || null,
      };
    });

    const seenTournaments = new Set<string>();
    const tournaments: any[] = [];
    for (const reg of tournamentRegs) {
      if (!reg.tournament || seenTournaments.has(reg.tournament.id)) continue;
      seenTournaments.add(reg.tournament.id);
      tournaments.push({
        id: reg.tournament.id,
        slug: reg.tournament.slug,
        title: reg.tournament.title,
        sport: reg.tournament.sport,
        city: reg.tournament.city,
        startDate: reg.tournament.startDate,
        endDate: reg.tournament.endDate,
        status: reg.tournament.status,
        entryName: reg.teamOrParticipantName,
        category: reg.category,
        registrationStatus: reg.status,
      });
    }

    const courses = courseEnrolments.map((ce: any) => ({
      id: ce.id,
      courseId: ce.courseId,
      title: ce.course?.title || 'Training Course',
      sport: ce.course?.sport || 'Multi-Sport',
      level: ce.course?.level || 'All Levels',
      scheduleSummary: ce.course?.scheduleSummary || '',
      feeInr: ce.course?.feeInr ?? 0,
      progressPct: ce.progressPct,
      attendanceCount: ce.attendanceCount,
      sessionsCount: ce.course?.sessionsCount ?? 12,
      paymentStatus: ce.paymentStatus,
      amountPaidInr: ce.amountPaidInr,
      certificateCode: ce.certificateCode || null,
      completedAt: ce.completedAt || null,
      status: ce.status,
      enrolledAt: ce.enrolledAt,
    }));

    return {
      teams,
      teamHistory,
      coachRelationships,
      trainingRecords,
      assessments: formattedAssessments,
      academies,
      tournaments,
      courses,
    };
  }

  async getLeaderboard(sport?: string, gender?: string, verifiedOnly = false) {
    const where: any = {
      isPublic: true,
      isMinor: false,
    };
    if (gender && gender !== 'ALL') where.gender = gender;
    if (verifiedOnly) where.isVerified = true;
    if (sport && sport !== 'ALL') {
      where.sportProfiles = { some: { sport } };
    }

    const athletes = await prisma.athleteProfile.findMany({
      where,
      include: { sportProfiles: true, achievements: true },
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
        (st.points || 0) * 1.5 +
        (st.rebounds || 0) * 2 +
        (st.assists || 0) * 2 +
        (st.attackPoints || 0) * 2 +
        (st.aces || 0) * 3 +
        (st.blocks || 0) * 3 +
        (st.matches || 0) * 5;
      return {
        ...f,
        primarySport: targetSp?.sport || 'Multi-Sport',
        primaryStats: st,
        scoreMetric: Math.round(scoreMetric),
      };
    });

    formatted.sort((a, b) => b.scoreMetric - a.scoreMetric);

    return {
      playerOfTheWeek: formatted[0] || null,
      leaders: formatted,
      methodology: {
        formula:
          'Runs (1x) + Wickets (20x) + Wins (15x) + Goals (25x) + Raid Pts (2x) + Basketball Pts/Reb/Ast (1.5x/2x) + Volleyball Att/Ace/Blk (2x/3x) + Matches (5x)',
        verifiedCount: formatted.filter((a) => a.isVerified).length,
        totalRanked: formatted.length,
      },
    };
  }

  /**
   * Detailed sport-wise athlete leaderboard computed from per-match stats
   * (PlayerMatchStat rows synced by the scoring engines), sliced by
   * category (batting/bowling/fielding, raid/defence, …), match format,
   * ball type (cricket), athlete region, and season.
   */
  async getDetailedLeaderboard(opts: {
    sport?: string;
    category?: string;
    format?: string;
    ballType?: string;
    region?: string;
    locality?: string;
    season?: string;
    limit?: number;
  }) {
    const CATEGORIES: Record<string, Array<{ id: string; label: string; primary: string; columns: Array<{ key: string; label: string }> }>> = {
      Cricket: [
        { id: 'batting', label: 'Batting', primary: 'runs', columns: [
          { key: 'runs', label: 'Runs' }, { key: 'balls', label: 'Balls' }, { key: 'average', label: 'Average' },
          { key: 'strikeRate', label: 'Strike Rate' }, { key: 'fours', label: '4s' }, { key: 'sixes', label: '6s' },
          { key: 'hundreds', label: '100s' }, { key: 'fifties', label: '50s' }, { key: 'highestScore', label: 'Highest' },
        ]},
        { id: 'bowling', label: 'Bowling', primary: 'wickets', columns: [
          { key: 'wickets', label: 'Wickets' }, { key: 'ballsBowled', label: 'Balls' }, { key: 'runsConceded', label: 'Runs Conc.' },
          { key: 'bowlingAverage', label: 'Average' }, { key: 'economy', label: 'Economy' }, { key: 'maidens', label: 'Maidens' },
          { key: 'dotBalls', label: 'Dot Balls' }, { key: 'fiveWicketHauls', label: '5-Wkt Hauls' },
        ]},
        { id: 'fielding', label: 'Fielding', primary: 'fieldingDismissals', columns: [
          { key: 'fieldingDismissals', label: 'Dismissals Involved' }, { key: 'catches', label: 'Catches' },
          { key: 'runOuts', label: 'Run Outs' }, { key: 'stumpings', label: 'Stumpings' },
        ]},
        { id: 'milestones', label: 'Milestones (100s/50s/5w)', primary: 'milestonePoints', columns: [
          { key: 'milestonePoints', label: 'Milestone Pts' }, { key: 'hundreds', label: '100s' }, { key: 'fifties', label: '50s' },
          { key: 'fiveWicketHauls', label: '5-Wkt Hauls' }, { key: 'highestScore', label: 'Highest Score' }, { key: 'runs', label: 'Runs' }, { key: 'wickets', label: 'Wickets' },
        ]},
        { id: 'allround', label: 'All-Round', primary: 'allroundPoints', columns: [
          { key: 'allroundPoints', label: 'All-Round Pts' }, { key: 'runs', label: 'Runs' }, { key: 'wickets', label: 'Wickets' },
          { key: 'catches', label: 'Catches' }, { key: 'matches', label: 'Matches' },
        ]},
      ],
      Kabaddi: [
        { id: 'raid', label: 'Raiding', primary: 'raidPoints', columns: [
          { key: 'raidPoints', label: 'Raid Points' }, { key: 'super10s', label: 'Super 10s' }, { key: 'superRaids', label: 'Super Raids' }, { key: 'bonusPoints', label: 'Bonus Pts' }, { key: 'raidSuccessPct', label: 'Raid %' },
        ]},
        { id: 'defence', label: 'Defence', primary: 'tacklePoints', columns: [
          { key: 'tacklePoints', label: 'Tackle Points' }, { key: 'high5s', label: 'High 5s' }, { key: 'superTackles', label: 'Super Tackles' },
        ]},
        { id: 'do_or_die', label: 'Do-or-Die Kings', primary: 'doOrDieSuccess', columns: [
          { key: 'doOrDieSuccess', label: 'Do-or-Die Wins' }, { key: 'doOrDieRaids', label: 'Attempts' }, { key: 'raidPoints', label: 'Raid Pts' },
        ]},
        { id: 'mvp_milestones', label: 'MVP & Milestones', primary: 'mvpScore', columns: [
          { key: 'mvpScore', label: 'MVP Score' }, { key: 'super10s', label: 'Super 10s' }, { key: 'high5s', label: 'High 5s' }, { key: 'superRaids', label: 'Super Raids' }, { key: 'superTackles', label: 'Super Tackles' },
        ]},
        { id: 'allround', label: 'All-Round', primary: 'totalPoints', columns: [
          { key: 'totalPoints', label: 'Total Points' }, { key: 'raidPoints', label: 'Raid Pts' }, { key: 'tacklePoints', label: 'Tackle Pts' },
          { key: 'bonusPoints', label: 'Bonus Pts' }, { key: 'super10s', label: 'Super 10s' }, { key: 'high5s', label: 'High 5s' },
        ]},
      ],
      Football: [
        { id: 'goals', label: 'Goals', primary: 'goals', columns: [
          { key: 'goals', label: 'Goals' }, { key: 'assists', label: 'Assists' }, { key: 'goalContributions', label: 'G+A' }, { key: 'shotsOnTarget', label: 'On Target' },
        ]},
        { id: 'assists', label: 'Assists', primary: 'assists', columns: [
          { key: 'assists', label: 'Assists' }, { key: 'goals', label: 'Goals' }, { key: 'goalContributions', label: 'G+A' },
        ]},
        { id: 'saves', label: 'Goalkeeping (Saves)', primary: 'saves', columns: [
          { key: 'saves', label: 'Saves' }, { key: 'matches', label: 'Matches' },
        ]},
      ],
      Basketball: [
        { id: 'points', label: 'Points', primary: 'pts', columns: [
          { key: 'pts', label: 'Points' }, { key: 'reb', label: 'Rebounds' }, { key: 'ast', label: 'Assists' }, { key: 'fg3m', label: '3PT Made' }, { key: 'ftm', label: 'FT Made' }, { key: 'doubleDoubles', label: 'Double-Doubles' },
        ]},
        { id: 'rebounds', label: 'Rebounds', primary: 'reb', columns: [
          { key: 'reb', label: 'Rebounds' }, { key: 'pts', label: 'Points' }, { key: 'blk', label: 'Blocks' },
        ]},
        { id: 'assists', label: 'Assists', primary: 'ast', columns: [
          { key: 'ast', label: 'Assists' }, { key: 'pts', label: 'Points' }, { key: 'stl', label: 'Steals' },
        ]},
        { id: 'defence', label: 'Defence (Stocks)', primary: 'defensiveStocks', columns: [
          { key: 'defensiveStocks', label: 'Stl+Blk' }, { key: 'stl', label: 'Steals' }, { key: 'blk', label: 'Blocks' }, { key: 'pf', label: 'Fouls' },
        ]},
      ],
      Volleyball: [
        { id: 'attack', label: 'Attack (Spikes)', primary: 'kills', columns: [
          { key: 'kills', label: 'Kills' }, { key: 'points', label: 'Points' }, { key: 'blocks', label: 'Blocks' }, { key: 'aces', label: 'Aces' },
        ]},
        { id: 'blocks', label: 'Blocks', primary: 'blocks', columns: [
          { key: 'blocks', label: 'Blocks' }, { key: 'kills', label: 'Kills' }, { key: 'points', label: 'Points' },
        ]},
        { id: 'serve', label: 'Serve (Aces)', primary: 'aces', columns: [
          { key: 'aces', label: 'Aces' }, { key: 'points', label: 'Points' },
        ]},
        { id: 'digs', label: 'Digging', primary: 'digs', columns: [
          { key: 'digs', label: 'Digs' }, { key: 'points', label: 'Points' },
        ]},
      ],
      Badminton: [
        { id: 'overall', label: 'Points Won', primary: 'pointsWon', columns: [
          { key: 'pointsWon', label: 'Points Won' }, { key: 'matches', label: 'Matches' }, { key: 'wins', label: 'Wins' }, { key: 'aces', label: 'Aces' }, { key: 'winners', label: 'Winners' },
        ]},
      ],
      Tennis: [
        { id: 'overall', label: 'Points Won', primary: 'pointsWon', columns: [
          { key: 'pointsWon', label: 'Points Won' }, { key: 'matches', label: 'Matches' }, { key: 'wins', label: 'Wins' }, { key: 'aces', label: 'Aces' }, { key: 'winners', label: 'Winners' }, { key: 'doubleFaults', label: 'Double Faults' },
        ]},
        { id: 'aces', label: 'Aces', primary: 'aces', columns: [
          { key: 'aces', label: 'Aces' }, { key: 'pointsWon', label: 'Points Won' }, { key: 'winners', label: 'Winners' },
        ]},
      ],
    };

    const sportKeys = Object.keys(CATEGORIES);
    const sport = sportKeys.find((k) => k.toLowerCase() === String(opts.sport || '').trim().toLowerCase()) || 'Cricket';
    const categories = CATEGORIES[sport];
    const category = categories.find((c) => c.id === opts.category) || categories[0];

    const canonicalBallType = (raw?: string | null): string => {
      const n = String(raw || '').toLowerCase().replace(/[^a-z]/g, '');
      if (['whiteleather', 'white', 'limitedovers'].includes(n)) return 'whiteleather';
      if (['redleather', 'red', 'redball'].includes(n)) return 'redleather';
      if (['pinkball', 'pink'].includes(n)) return 'pinkball';
      if (['hardtennis', 'hard'].includes(n)) return 'hardtennis';
      if (['softtennis', 'lighttennis', 'tennislight', 'soft'].includes(n)) return 'softtennis';
      return n;
    };

    const baseWhere: any = { status: { in: ['COMPLETED', 'VERIFIED'] }, sport };
    if (opts.season && /^\d{4}$/.test(opts.season)) baseWhere.scheduledAt = { startsWith: opts.season };

    const scopedMatches = await prisma.scoringMatch.findMany({
      where: baseWhere,
      select: { id: true, format: true, city: true, scheduledAt: true, rulesConfigJson: true, winnerName: true },
      orderBy: { updatedAt: 'asc' },
    });

    const ballTypeOf = (m: (typeof scopedMatches)[number]): string => {
      try { return String(JSON.parse(m.rulesConfigJson || '{}').ballType || ''); } catch { return ''; }
    };

    // Facets describe what's available for this sport (+season), before format/ball filters.
    const facets = {
      formats: [...new Set(scopedMatches.map((m) => m.format).filter(Boolean))].sort(),
      ballTypes: [...new Set(scopedMatches.map(ballTypeOf).filter(Boolean))].sort(),
      matchRegions: [...new Set(scopedMatches.map((m) => m.city).filter(Boolean))].sort(),
      seasons: [...new Set(scopedMatches.map((m) => String(m.scheduledAt || '').match(/^\d{4}/)?.[0]).filter(Boolean) as string[])].sort().reverse(),
    };

    let filteredMatches = scopedMatches;
    if (opts.format && opts.format !== 'ALL') {
      filteredMatches = filteredMatches.filter((m) => m.format === opts.format);
    }
    if (opts.ballType && opts.ballType !== 'ALL') {
      const want = canonicalBallType(opts.ballType);
      filteredMatches = filteredMatches.filter((m) => canonicalBallType(ballTypeOf(m)) === want);
    }

    const matchIds = filteredMatches.map((m) => m.id);
    const matchById = new Map(filteredMatches.map((m) => [m.id, m]));

    const statRows = matchIds.length
      ? await prisma.playerMatchStat.findMany({ where: { matchId: { in: matchIds }, sport } })
      : [];
    const athleteIds = [...new Set(statRows.map((r) => r.athleteProfileId))];

    const athletes = athleteIds.length
      ? await prisma.athleteProfile.findMany({
          where: { id: { in: athleteIds }, isPublic: true, isMinor: false },
          select: {
            id: true, displayName: true, shareSlug: true, photoUrl: true, city: true, locality: true,
            playerRegion: true, gender: true, isVerified: true,
            sportProfiles: { where: { sport }, select: { playingRole: true } },
          },
        })
      : [];
    const athleteById = new Map(athletes.map((a) => [a.id, a]));

    const regionOf = (a: (typeof athletes)[number]) => a.locality || a.playerRegion || a.city || '';
    const athleteRegions = [...new Set(athletes.map(regionOf).filter(Boolean))].sort();
    const athleteLocalities = [...new Set(athletes.map((a) => a.locality).filter(Boolean) as string[])].sort();

    const regionNeedle = opts.region && opts.region !== 'ALL' ? opts.region.trim().toLowerCase() : '';
    const localityNeedle = opts.locality && opts.locality !== 'ALL' ? opts.locality.trim().toLowerCase() : '';
    const visibleAthletes = new Map(
      athletes
        .filter((a) => !regionNeedle || regionOf(a).toLowerCase().includes(regionNeedle))
        .filter(
          (a) =>
            !localityNeedle ||
            String(a.locality || '').toLowerCase().includes(localityNeedle) ||
            regionOf(a).toLowerCase().includes(localityNeedle)
        )
        .map((a) => [a.id, a])
    );

    // Wins per athlete via lineup rows in scoped matches.
    const lineupRows = matchIds.length && visibleAthletes.size
      ? await prisma.matchLineupPlayer.findMany({
          where: { matchId: { in: matchIds }, athleteProfileId: { in: [...visibleAthletes.keys()] } },
          select: { matchId: true, athleteProfileId: true, teamName: true },
        })
      : [];
    const winsByAthlete = new Map<string, number>();
    for (const l of lineupRows) {
      const m = matchById.get(l.matchId);
      if (m && m.winnerName && m.winnerName === l.teamName && l.athleteProfileId) {
        winsByAthlete.set(l.athleteProfileId, (winsByAthlete.get(l.athleteProfileId) || 0) + 1);
      }
    }

    interface Agg { athlete: (typeof athletes)[number]; matches: number; wins: number; metrics: Record<string, number> }
    const agg = new Map<string, Agg>();
    for (const row of statRows) {
      const athlete = visibleAthletes.get(row.athleteProfileId);
      if (!athlete) continue;
      let stats: Record<string, any> = {};
      try { stats = JSON.parse(row.statsJson || '{}'); } catch { stats = {}; }
      let entry = agg.get(athlete.id);
      if (!entry) {
        entry = { athlete, matches: 0, wins: winsByAthlete.get(athlete.id) || 0, metrics: {} };
        agg.set(athlete.id, entry);
      }
      entry.matches += 1;
      for (const [k, v] of Object.entries(stats)) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          entry.metrics[k] = (entry.metrics[k] || 0) + v;
        }
      }
      const num = (k: string) => Number(stats[k]) || 0;
      if (sport === 'Cricket') {
        entry.metrics.highestScore = Math.max(entry.metrics.highestScore || 0, num('runs'));
        if (num('wickets') >= 5) entry.metrics.fiveWicketHauls = (entry.metrics.fiveWicketHauls || 0) + 1;
      }
      if (sport === 'Kabaddi') {
        if (num('raidPoints') >= 10) entry.metrics.super10s = (entry.metrics.super10s || 0) + 1;
        if (num('tacklePoints') >= 5) entry.metrics.high5s = (entry.metrics.high5s || 0) + 1;
      }
      if (sport === 'Basketball') {
        if (num('pts') >= 10 && num('reb') >= 10) entry.metrics.doubleDoubles = (entry.metrics.doubleDoubles || 0) + 1;
      }
    }

    const round2 = (n: number) => Math.round(n * 100) / 100;
    const leadersAll = [...agg.values()].map((e) => {
      const m = { ...e.metrics };
      if (sport === 'Cricket') {
        m.average = m.dismissals ? round2((m.runs || 0) / m.dismissals) : (m.runs || 0);
        m.strikeRate = m.balls ? round2(((m.runs || 0) / m.balls) * 100) : 0;
        m.bowlingAverage = m.wickets ? round2((m.runsConceded || 0) / m.wickets) : 0;
        m.economy = m.ballsBowled ? round2((m.runsConceded || 0) / (m.ballsBowled / 6)) : 0;
        m.fieldingDismissals = (m.catches || 0) + (m.runOuts || 0) + (m.stumpings || 0);
        m.milestonePoints = (m.hundreds || 0) * 3 + (m.fifties || 0) + (m.fiveWicketHauls || 0) * 3;
        m.allroundPoints = (m.runs || 0) + (m.wickets || 0) * 20 + (m.catches || 0) * 10 + (m.runOuts || 0) * 15;
      }
      if (sport === 'Kabaddi') {
        m.defencePoints = m.tacklePoints || 0;
        // raidPoints already includes bonusPoints in PKL rules (do not double-count!)
        m.totalPoints = (m.raidPoints || 0) + (m.tacklePoints || 0);
        m.raidSuccessPct = m.raids ? round2(((m.successfulRaids || 0) / m.raids) * 100) : 0;
        m.mvpScore = round2(
          (m.raidPoints || 0) * 1 +
            (m.tacklePoints || 0) * 1.5 +
            (m.superRaids || 0) * 2 +
            (m.superTackles || 0) * 2 +
            (m.bonusPoints || 0) * 0.5
        );
      }
      if (sport === 'Football') m.goalContributions = (m.goals || 0) + (m.assists || 0);
      if (sport === 'Basketball') m.defensiveStocks = (m.stl || 0) + (m.blk || 0);
      m.matches = e.matches;
      m.wins = e.wins;
      return {
        athleteId: e.athlete.id,
        displayName: e.athlete.displayName,
        shareSlug: e.athlete.shareSlug,
        photoUrl: e.athlete.photoUrl,
        region: regionOf(e.athlete),
        city: e.athlete.city,
        gender: e.athlete.gender,
        isVerified: e.athlete.isVerified,
        playingRole: e.athlete.sportProfiles?.[0]?.playingRole || null,
        matches: e.matches,
        wins: e.wins,
        metrics: m,
        primaryValue: Number(m[category.primary]) || 0,
      };
    });

    leadersAll.sort((a, b) =>
      b.primaryValue - a.primaryValue || b.wins - a.wins || b.matches - a.matches || a.displayName.localeCompare(b.displayName)
    );

    const limit = Math.min(100, Math.max(1, Number(opts.limit) || 50));
    const sliced = leadersAll.slice(0, limit);
    // Verified Stats: badge every ranked row with the athlete's trust summary.
    const trustMap = await trustByAthleteIds(sliced.map((r) => r.athleteId));
    const leaders = sliced.map((r, idx) => ({ rank: idx + 1, ...r, trust: trustMap.get(r.athleteId) || null }));

    return {
      sport,
      category: category.id,
      categories,
      primaryMetric: category.primary,
      columns: category.columns,
      filters: { ...facets, athleteRegions, athleteLocalities },
      leaders,
      totalRanked: leadersAll.length,
    };
  }

  private async enrichLiveTrends(athleteProfileId: string, sportProfiles: any[], matchHistory: any[]) {
    if (!Array.isArray(sportProfiles) || sportProfiles.length === 0) return;
    const matchStatsRows = await prisma.playerMatchStat.findMany({
      where: { athleteProfileId },
      orderBy: { syncedAt: 'asc' },
    });
    const statByMatchId = new Map(matchStatsRows.map((r) => [r.matchId, r]));

    for (const sp of sportProfiles) {
      if (Array.isArray(sp.stats?.monthlyTrend) && sp.stats.monthlyTrend.length > 0) continue;
      const relevant = matchHistory.filter((m) => m.sport === sp.sport);
      if (relevant.length === 0) continue;

      const byMonth = new Map<string, { month: string; value: number; matches: number }>();
      for (const m of [...relevant].reverse()) {
        const d = m.scheduledAt ? new Date(m.scheduledAt) : new Date();
        const label = Number.isNaN(d.getTime())
          ? 'Recent'
          : d.toLocaleString('en-US', { month: 'short', year: '2-digit' });
        const snap = statByMatchId.get(m.id);
        let val = Number(m.pointsOrRuns || 0);
        if (snap) {
          try {
            const parsed = JSON.parse(snap.statsJson || '{}');
            val = Number(
              parsed.runs ?? parsed.points ?? parsed.goals ?? parsed.raidPoints ?? parsed.attackPoints ?? val
            );
          } catch {}
        }
        const cur = byMonth.get(label) || { month: label, value: 0, matches: 0 };
        cur.value += val;
        cur.matches += 1;
        byMonth.set(label, cur);
      }

      const metricKey =
        sp.sport === 'Cricket'
          ? 'runs'
          : sp.sport === 'Football'
            ? 'goals'
            : sp.sport === 'Basketball'
              ? 'points'
              : 'score';
      sp.stats.monthlyTrend = Array.from(byMonth.values()).map((b) => ({
        month: b.month,
        [metricKey]: b.value,
        matches: b.matches,
      }));
      sp.formEngine = computeFormAndMomentum(sp.sport, sp.stats, Boolean(sp.isVerified));
    }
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

  private async canViewPrivateAthlete(
    viewerUserId: string | undefined,
    viewerRole: string | undefined,
    athlete: { id: string; userId: string | null }
  ): Promise<boolean> {
    if (!viewerUserId) return false;
    if (viewerRole === 'SUPER_ADMIN' || viewerRole === 'SPORTS_ADMIN') return true;
    if (athlete.userId === viewerUserId) return true;

    // Coaches only see private/minor athletes they are actually linked to.
    if (viewerRole === 'COACH') {
      const coachProfile = await prisma.coachProfile.findFirst({
        where: { userId: viewerUserId },
        select: { id: true },
      });
      if (!coachProfile) return false;
      const link = await prisma.coachAthleteLink.findFirst({
        where: {
          coachProfileId: coachProfile.id,
          athleteProfileId: athlete.id,
          status: 'ACCEPTED',
        },
        select: { id: true },
      });
      return Boolean(link);
    }

    return false;
  }

  private formatAthlete(a: any, includePrivate = false) {
    const sportProfiles = (a.sportProfiles || []).map((sp: any) => {
      const stats = JSON.parse(sp.statsJson || '{}');
      return {
        ...sp,
        achievements: JSON.parse(sp.achievementsJson || '[]'),
        stats,
        playerDna: computePlayerDna(sp.sport, stats, sp.experienceYears || 1, Boolean(sp.isVerified)),
        formEngine: computeFormAndMomentum(sp.sport, stats, Boolean(sp.isVerified)),
      };
    });
    const interestedSports = (() => {
      try {
        return JSON.parse(a.interestedSportsJson || '[]');
      } catch {
        return [];
      }
    })();

    const result: any = {
      ...a,
      interestedSports,
      sportProfiles,
      badges: this.computeBadges(a, sportProfiles),
    };

    if (!includePrivate) {
      delete result.contactPhone;
      delete result.contactEmail;
      if (a.isMinor) {
        delete result.schoolName;
        delete result.locality;
      }
    }

    return result;
  }
}
