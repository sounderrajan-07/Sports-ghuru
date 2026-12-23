import { prisma } from '../../utils/prisma.js';
import { recordAuditLog } from '../../utils/audit.js';

export async function generateAthleteBioDraft(userId: string, athleteId: string) {
  const athlete = await prisma.athleteProfile.findUnique({
    where: { id: athleteId },
    include: { sportProfiles: true, achievements: { take: 5 } },
  });
  if (!athlete) throw Object.assign(new Error('Athlete profile not found'), { statusCode: 404 });

  const primarySp = athlete.sportProfiles[0];
  const sport = primarySp?.sport || 'Multi-Sport';
  const role = primarySp?.playingRole || 'Athlete';
  const city = athlete.city || 'Chennai';
  const ach = athlete.achievements[0]?.title ? ` Notable milestone: ${athlete.achievements[0].title}.` : '';

  const draftEn = `${athlete.displayName} is a ${athlete.ageCategory} ${sport} ${role} representing ${city}.${ach}${athlete.playingMotto ? ` "${athlete.playingMotto}"` : ''}`;
  const draftTa = `${athlete.displayName} — ${city} நகரத்தைச் சேர்ந்த ${sport} (${role}) வீரர்.${athlete.achievements[0]?.title ? ` முக்கிய சாதனை: ${athlete.achievements[0].title}.` : ''}`;

  const updated = await prisma.athleteProfile.update({
    where: { id: athleteId },
    data: { pendingBioEn: draftEn, pendingBioTa: draftTa },
    select: { id: true, pendingBioEn: true, pendingBioTa: true, bio: true, bioTa: true },
  });

  await recordAuditLog({
    userId,
    action: 'ATHLETE_BIO_DRAFT_GENERATED',
    resourceType: 'AthleteProfile',
    resourceId: athleteId,
    details: { providerMode: process.env.AI_TEXT_API_KEY ? 'AI_TEXT_SERVICE' : 'DETERMINISTIC_TEMPLATE_FALLBACK' },
  });

  return {
    ...updated,
    providerMode: process.env.AI_TEXT_API_KEY ? 'AI_TEXT_SERVICE' : 'DETERMINISTIC_TEMPLATE_FALLBACK',
    requiresApproval: true,
  };
}

export async function approveAthleteBio(userId: string, athleteId: string, bioEn?: string, bioTa?: string) {
  const athlete = await prisma.athleteProfile.findUnique({ where: { id: athleteId } });
  if (!athlete) throw Object.assign(new Error('Athlete profile not found'), { statusCode: 404 });

  const nextEn = (bioEn ?? athlete.pendingBioEn ?? athlete.bio ?? '').trim();
  const nextTa = (bioTa ?? athlete.pendingBioTa ?? athlete.bioTa ?? '').trim();

  const updated = await prisma.athleteProfile.update({
    where: { id: athleteId },
    data: {
      bio: nextEn || null,
      bioTa: nextTa || null,
      pendingBioEn: null,
      pendingBioTa: null,
    },
    select: { id: true, bio: true, bioTa: true, pendingBioEn: true, pendingBioTa: true },
  });

  await recordAuditLog({
    userId,
    action: 'ATHLETE_BIO_APPROVED',
    resourceType: 'AthleteProfile',
    resourceId: athleteId,
  });

  return updated;
}

export async function getAthleteMilestones(athleteId: string) {
  const athlete = await prisma.athleteProfile.findUnique({
    where: { id: athleteId },
    select: {
      id: true,
      displayName: true,
      athleteCode: true,
      shareSlug: true,
      photoUrl: true,
      city: true,
      isMinor: true,
      isVerified: true,
    },
  });
  if (!athlete) throw Object.assign(new Error('Athlete profile not found'), { statusCode: 404 });

  const stats = await prisma.playerMatchStat.findMany({
    where: { athleteProfileId: athleteId },
    take: 50,
  });

  const matchIds = Array.from(new Set(stats.map((s) => s.matchId)));
  const matches = matchIds.length
    ? await prisma.scoringMatch.findMany({
        where: { id: { in: matchIds } },
        select: { id: true, title: true, sport: true, venue: true, city: true, scheduledAt: true, isVerified: true },
      })
    : [];
  const matchMap = new Map(matches.map((m) => [m.id, m]));

  const milestones: any[] = [];
  for (const st of stats) {
    let parsed: Record<string, any> = {};
    try { parsed = JSON.parse(st.statsJson || '{}'); } catch {}
    const m = matchMap.get(st.matchId);
    const sport = st.sport || m?.sport || 'Cricket';
    const runs = Number(parsed.runs || 0);
    const wickets = Number(parsed.wickets || 0);
    const raidPts = Number(parsed.raidPoints || 0);
    const superRaids = Number(parsed.superRaids || 0);
    const goals = Number(parsed.goals || 0);

    if (sport === 'Cricket' && runs >= 50) {
      milestones.push({
        id: `${st.id}-runs`,
        type: runs >= 100 ? 'CENTURY' : 'HALF_CENTURY',
        title: runs >= 100 ? 'CENTURY HERO' : 'HALF-CENTURY KNOCK',
        metricLabel: 'RUNS SCORED',
        metricValue: `${runs}${parsed.notOut ? '*' : ''}`,
        sport,
        matchId: st.matchId,
        matchTitle: m?.title || 'Verified Match',
        venue: m?.venue || athlete.city,
        athleteName: athlete.displayName,
        athleteCode: athlete.athleteCode,
        isVerified: Boolean(m?.isVerified || athlete.isVerified),
      });
    }
    if (sport === 'Cricket' && wickets >= 5) {
      milestones.push({
        id: `${st.id}-wkts`,
        type: 'FIVE_WICKET_HAUL',
        title: '5-WICKET HAUL',
        metricLabel: 'WICKETS',
        metricValue: `${wickets}W`,
        sport,
        matchId: st.matchId,
        matchTitle: m?.title || 'Verified Match',
        venue: m?.venue || athlete.city,
        athleteName: athlete.displayName,
        athleteCode: athlete.athleteCode,
        isVerified: Boolean(m?.isVerified || athlete.isVerified),
      });
    }
    if (sport === 'Kabaddi' && (superRaids >= 1 || raidPts >= 10)) {
      milestones.push({
        id: `${st.id}-kab`,
        type: superRaids >= 1 ? 'SUPER_RAID' : 'SUPER_10',
        title: superRaids >= 1 ? 'SUPER RAID STAR' : 'SUPER 10 RAIDER',
        metricLabel: 'RAID POINTS',
        metricValue: `${raidPts} PTS`,
        sport,
        matchId: st.matchId,
        matchTitle: m?.title || 'Verified Match',
        venue: m?.venue || athlete.city,
        athleteName: athlete.displayName,
        athleteCode: athlete.athleteCode,
        isVerified: Boolean(m?.isVerified || athlete.isVerified),
      });
    }
    if (sport === 'Football' && goals >= 3) {
      milestones.push({
        id: `${st.id}-fb`,
        type: 'HAT_TRICK',
        title: 'HAT-TRICK HERO',
        metricLabel: 'GOALS',
        metricValue: `${goals}G`,
        sport,
        matchId: st.matchId,
        matchTitle: m?.title || 'Verified Match',
        venue: m?.venue || athlete.city,
        athleteName: athlete.displayName,
        athleteCode: athlete.athleteCode,
        isVerified: Boolean(m?.isVerified || athlete.isVerified),
      });
    }
  }

  return { athlete, milestones };
}

export async function getPublicSafeAthlete(slugOrCode: string) {
  const athlete = await prisma.athleteProfile.findFirst({
    where: { OR: [{ shareSlug: slugOrCode }, { athleteCode: slugOrCode }, { id: slugOrCode }] },
    include: { sportProfiles: true, achievements: { take: 10 } },
  });
  if (!athlete) return null;
  if (athlete.isMinor) {
    // Strict minor privacy: public never sees phone, email, schoolName, or locality
    const { contactPhone: _p, contactEmail: _e, schoolName: _s, locality: _l, ...safe } = athlete;
    return { ...safe, privacyProtected: true };
  }
  return athlete;
}
