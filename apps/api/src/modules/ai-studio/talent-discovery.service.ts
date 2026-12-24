import { prisma } from '../../utils/prisma.js';
import { recordAuditLog } from '../../utils/audit.js';
import { AiLanguage, runAiTask } from './ai-gateway.service.js';

export async function updateDiscoveryOptIn(
  actor: { userId: string; role: string },
  athleteId: string,
  input: { optedIn: boolean; guardianConsent?: boolean }
) {
  const athlete = await prisma.athleteProfile.findUnique({ where: { id: athleteId } });
  if (!athlete) throw Object.assign(new Error('Athlete not found'), { statusCode: 404 });

  const isAdmin = ['SUPER_ADMIN', 'SPORTS_ADMIN'].includes(actor.role);
  const isOwnerOrGuardian = athlete.userId === actor.userId || athlete.guardianUserId === actor.userId;
  if (!isAdmin && !isOwnerOrGuardian) {
    throw Object.assign(new Error('Only the athlete, guardian, or admin can change discovery consent.'), { statusCode: 403 });
  }

  if (athlete.isMinor && input.optedIn && !input.guardianConsent) {
    throw Object.assign(
      new Error('Minors require explicit guardian consent to opt in to Talent Discovery.'),
      { statusCode: 400, code: 'GUARDIAN_CONSENT_REQUIRED' }
    );
  }

  const updated = await prisma.athleteProfile.update({
    where: { id: athleteId },
    data: {
      discoveryOptIn: Boolean(input.optedIn),
      ...(input.optedIn && athlete.isMinor ? { guardianConsentAt: new Date() } : {}),
      ...(!input.optedIn ? { guardianConsentAt: null } : {}),
    },
    select: { id: true, displayName: true, isMinor: true, discoveryOptIn: true, guardianConsentAt: true },
  });

  await recordAuditLog({
    userId: actor.userId,
    action: 'ATHLETE_DISCOVERY_OPT_IN_UPDATED',
    resourceType: 'AthleteProfile',
    resourceId: athleteId,
    details: { optedIn: updated.discoveryOptIn, isMinor: updated.isMinor },
  });

  return updated;
}

export async function searchOptedInTalent(
  input: {
    sport?: string;
    ageCategory?: string;
    city?: string;
    lang?: AiLanguage;
  },
  actor: { userId: string; role: string }
) {
  const sport = String(input.sport || '').trim();
  const ageCategory = String(input.ageCategory || '').trim();
  const city = String(input.city || '').trim();

  return runAiTask({
    userId: actor.userId,
    userRole: actor.role,
    persona: 'TALENT_DISCOVERY',
    lang: input.lang || 'en',
    cacheKeySeed: `talent:${sport}:${ageCategory}:${city}`,
    resourceType: 'TALENT_DISCOVERY',
    sources: [{ type: 'OPTED_IN_ATHLETES_QUERY', id: `sport:${sport || 'ALL'}`, label: 'Opted-in public athlete profiles only' }],
    deterministicFn: async () => {
      // STRICT PRIVACY: Only opted-in, public profiles; minors require guardianConsentAt.
      // NEVER select contactPhone, contactEmail, or schoolName!
      const rows = await prisma.athleteProfile.findMany({
        where: {
          discoveryOptIn: true,
          isPublic: true,
          OR: [{ isMinor: false }, { AND: [{ isMinor: true }, { guardianConsentAt: { not: null } }] }],
        },
        select: {
          id: true,
          athleteCode: true,
          shareSlug: true,
          displayName: true,
          ageCategory: true,
          city: true,
          locality: true,
          isMinor: true,
          isVerified: true,
          interestedSportsJson: true,
          sportProfiles: { select: { sport: true, playingRole: true } },
        },
        take: 50,
      });

      const matches = rows
        .map((a) => {
          const matchReasons: string[] = ['Opted in to discovery'];
          if (a.isMinor) matchReasons.push('Guardian consent verified');
          let score = 10;

          const sportsList = [
            ...a.sportProfiles.map((sp) => sp.sport),
            ...(() => {
              try {
                return JSON.parse(a.interestedSportsJson || '[]');
              } catch {
                return [];
              }
            })(),
          ].map((s) => String(s).toLowerCase());

          if (sport && sportsList.includes(sport.toLowerCase())) {
            score += 40;
            matchReasons.push(`Matches sport: ${sport}`);
          }
          if (ageCategory && a.ageCategory.toLowerCase() === ageCategory.toLowerCase()) {
            score += 25;
            matchReasons.push(`Matches age category: ${ageCategory}`);
          }
          if (city && a.city.toLowerCase().includes(city.toLowerCase())) {
            score += 10;
            matchReasons.push(`Near area: ${a.city}`);
          }
          if (a.isVerified) {
            score += 15;
            matchReasons.push('Verified SG Athlete Passport');
          }

          return {
            id: a.id,
            athleteCode: a.athleteCode,
            shareSlug: a.shareSlug,
            displayName: a.displayName,
            ageCategory: a.ageCategory,
            city: a.city,
            isMinor: a.isMinor,
            isVerified: a.isVerified,
            sports: [...new Set(sportsList)],
            matchScore: score,
            matchReasons,
            contactViaPlatformOnly: true,
          };
        })
        .sort((a, b) => b.matchScore - a.matchScore);

      return {
        results: matches,
        count: matches.length,
        piiExposed: false,
        biasAudit: 'Strict opt-in filter only; locality, school, and language are never used to silently exclude athletes.',
      };
    },
  });
}

export async function sendTalentContactRequest(
  actor: { userId: string; role: string },
  athleteId: string,
  message: string
) {
  const athlete = await prisma.athleteProfile.findUnique({
    where: { id: athleteId },
    select: { id: true, displayName: true, userId: true, guardianUserId: true, isMinor: true, discoveryOptIn: true, guardianConsentAt: true },
  });
  if (!athlete) throw Object.assign(new Error('Athlete not found'), { statusCode: 404 });
  if (!athlete.discoveryOptIn) {
    throw Object.assign(new Error('Athlete has not opted in to Talent Discovery.'), { statusCode: 403 });
  }
  if (athlete.isMinor && !athlete.guardianConsentAt) {
    throw Object.assign(new Error('Guardian consent is required before contacting a minor athlete.'), { statusCode: 403 });
  }

  const recipientUserId = athlete.isMinor ? (athlete.guardianUserId || athlete.userId) : (athlete.userId || athlete.guardianUserId);
  if (recipientUserId) {
    await prisma.notification.create({
      data: {
        userId: recipientUserId,
        type: 'BOOKING',
        title: `Talent Discovery Request for ${athlete.displayName}`,
        message: String(message || 'A verified coach/academy would like to connect via Sports Ghuru.').slice(0, 400),
        linkUrl: '/athletes/me',
      },
    }).catch(() => undefined);
  }

  await recordAuditLog({
    userId: actor.userId,
    action: 'TALENT_CONTACT_REQUEST_SENT',
    resourceType: 'AthleteProfile',
    resourceId: athleteId,
    details: { isMinor: athlete.isMinor, recipientRoutedToGuardian: Boolean(athlete.isMinor && athlete.guardianUserId) },
  });

  return { sent: true, routedViaPlatform: true, phoneOrEmailExposed: false };
}
