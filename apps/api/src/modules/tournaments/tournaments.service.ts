import crypto from 'crypto';
import { prisma } from '../../utils/prisma.js';
import { config } from '../../config/index.js';
import { TournamentCreateInput, TournamentDraftInput, draftTamilText, tournamentCreateSchema } from '@sports-ghuru/shared';
import {
  buildFormatSummary,
  isMainAdmin,
  sanitizeTournamentPublicPayload,
} from '../tournament-os/tournament-engine.js';

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function fail(message: string, statusCode: number, code?: string): never {
  throw Object.assign(new Error(message), { statusCode, code });
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function razorpayRequest(path: string, init: RequestInit = {}) {
  const auth = Buffer.from(`${config.razorpay.keyId}:${config.razorpay.keySecret}`).toString('base64');
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    ...init,
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const body: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    fail(`Payment provider rejected the request: ${body?.error?.description || res.statusText}`, 502, 'PAYMENT_PROVIDER_ERROR');
  }
  return body;
}

const normalizeCategory = (v: string) =>
  String(v || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

function evaluateEligibility(
  categories: string[],
  category: string
): { eligibilityStatus: 'ELIGIBLE' | 'FLAGGED' | 'UNKNOWN'; eligibilityNote: string | null } {
  if (!categories.length) {
    return { eligibilityStatus: 'UNKNOWN', eligibilityNote: 'Tournament has no published categories to validate against.' };
  }
  const wanted = normalizeCategory(category);
  const match = categories.some((c) => normalizeCategory(c) === wanted);
  if (match) {
    return { eligibilityStatus: 'ELIGIBLE', eligibilityNote: null };
  }
  return {
    eligibilityStatus: 'FLAGGED',
    eligibilityNote: `"${category}" is not one of this tournament's categories (${categories.join(', ')}). Organiser review required.`,
  };
}

function generateCheckInToken(): string {
  return `SGCI-${crypto.randomBytes(6).toString('base64url').toUpperCase()}`;
}

export function certificateCodeFor(reg: { id: string; contactEmail: string; tournamentId: string }): string {
  const hash = crypto
    .createHash('sha256')
    .update(`${reg.id}|${reg.contactEmail}|${reg.tournamentId}`)
    .digest('hex')
    .slice(0, 6)
    .toUpperCase();
  return `SGCERT-${reg.id.slice(0, 8).toUpperCase()}-${hash}`;
}

export class TournamentsService {
  async getTournaments(filters: { sport?: string; city?: string; search?: string; includeCompleted?: boolean }) {
    const allowedStatuses = filters.includeCompleted
      ? ['UPCOMING', 'PUBLISHED', 'ONGOING', 'LIVE', 'COMPLETED']
      : ['UPCOMING', 'PUBLISHED', 'ONGOING', 'LIVE'];

    const where: any = {
      status: { in: allowedStatuses },
      isHidden: false,
    };

    if (filters.sport) where.sport = filters.sport;
    if (filters.city) where.city = filters.city;
    if (filters.search) {
      where.OR = [
        { title: { contains: filters.search, mode: 'insensitive' } },
        { nameTa: { contains: filters.search, mode: 'insensitive' } },
        { venue: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const tournaments = await prisma.tournament.findMany({
      where,
      orderBy: [{ isFeatured: 'desc' }, { featuredOrder: 'asc' }, { startDate: 'asc' }],
    });

    const orgIds = Array.from(new Set(tournaments.map((t) => t.organizerId).filter((x): x is string => Boolean(x))));
    const tourIds = tournaments.map((t) => t.id);
    const [orgUsers, liveFixtures] = await Promise.all([
      orgIds.length
        ? prisma.user.findMany({
            where: { id: { in: orgIds } },
            select: { id: true, isOrganiserVerified: true, phoneVerifiedAt: true },
          })
        : Promise.resolve([]),
      tourIds.length
        ? prisma.tournamentFixture.findMany({
            where: { tournamentId: { in: tourIds }, status: 'LIVE' },
            select: {
              id: true,
              tournamentId: true,
              roundName: true,
              matchNumber: true,
              team1Name: true,
              team2Name: true,
              team1Score: true,
              team2Score: true,
              scoringMatchId: true,
            },
            orderBy: { matchNumber: 'asc' },
          })
        : Promise.resolve([]),
    ]);
    const orgMap = new Map(orgUsers.map((u) => [u.id, u]));
    const liveMap = new Map<string, any[]>();
    for (const fx of liveFixtures) {
      const arr = liveMap.get(fx.tournamentId) || [];
      arr.push(fx);
      liveMap.set(fx.tournamentId, arr);
    }

    return tournaments.map((t) => {
      const org = t.organizerId ? orgMap.get(t.organizerId) : null;
      const creatorVerified = Boolean(t.creatorVerifiedSnapshot || org?.isOrganiserVerified || org?.phoneVerifiedAt);
      const tLive = liveMap.get(t.id) || [];
      const prizes = (() => { try { return JSON.parse(t.prizesJson || '{}'); } catch { return {}; } })();
      return sanitizeTournamentPublicPayload({
        ...t,
        creatorVerified,
        liveFixtures: tLive,
        hasLiveMatches: tLive.length > 0 || t.status === 'LIVE',
        categories: JSON.parse(t.categoriesJson || '[]'),
        feeIncludes: (() => { try { return JSON.parse(t.feeIncludesJson || '[]'); } catch { return []; } })(),
        prizes,
        celebration: prizes?.celebration || null,
      });
    });
  }

  async getTournamentBySlug(slug: string, viewerUserId?: string, viewerRole?: string) {
    const tournament = await prisma.tournament.findUnique({
      where: { slug },
      include: {
        registrations: {
          where: { status: { notIn: ['REJECTED', 'WITHDRAWN'] } },
          select: {
            id: true,
            userId: true,
            teamOrParticipantName: true,
            category: true,
            status: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!tournament) {
      const error: any = new Error('Tournament not found');
      error.statusCode = 404;
      throw error;
    }

    const isCreatorOrAdmin = Boolean(
      viewerUserId && (isMainAdmin(viewerRole) || tournament.organizerId === viewerUserId)
    );
    const isRegisteredParticipant = Boolean(
      viewerUserId && tournament.registrations.some((r) => r.userId === viewerUserId)
    );

    if (tournament.isHidden && !isCreatorOrAdmin) {
      const error: any = new Error('Tournament is not publicly visible');
      error.statusCode = 404;
      throw error;
    }

    const [fixtures, standings, venues, officials, stages, teams, rulesList, scorers, media, orgUser] =
      await Promise.all([
        prisma.tournamentFixture.findMany({
          where: { tournamentId: tournament.id },
          orderBy: [{ matchNumber: 'asc' }, { createdAt: 'asc' }],
        }),
        prisma.tournamentStanding.findMany({
          where: { tournamentId: tournament.id },
          orderBy: [{ points: 'desc' }, { won: 'desc' }],
        }),
        prisma.tournamentVenue.findMany({ where: { tournamentId: tournament.id } }),
        prisma.tournamentOfficial.findMany({ where: { tournamentId: tournament.id } }),
        prisma.tournamentStage.findMany({
          where: { tournamentId: tournament.id },
          orderBy: { orderIndex: 'asc' },
        }),
        prisma.tournamentTeam.findMany({
          where: { tournamentId: tournament.id },
          orderBy: [{ seedNumber: 'asc' }, { createdAt: 'asc' }],
        }),
        prisma.tournamentRule.findMany({
          where: { tournamentId: tournament.id },
          orderBy: [{ version: 'desc' }, { sortOrder: 'asc' }],
        }),
        prisma.tournamentScorer.findMany({
          where: { tournamentId: tournament.id, status: { not: 'REVOKED' } },
          orderBy: { createdAt: 'asc' },
        }),
        prisma.tournamentMedia.findMany({
          where: {
            tournamentId: tournament.id,
            ...(isCreatorOrAdmin ? {} : { moderationStatus: 'APPROVED' }),
          },
          orderBy: { createdAt: 'desc' },
        }),
        tournament.organizerId
          ? prisma.user.findUnique({
              where: { id: tournament.organizerId },
              select: { isOrganiserVerified: true, phoneVerifiedAt: true },
            })
          : Promise.resolve(null),
      ]);

    const parsedPrizes = (() => { try { return JSON.parse(tournament.prizesJson || '{}'); } catch { return {}; } })();
    const rawPayload = {
      ...tournament,
      creatorVerified: Boolean(
        tournament.creatorVerifiedSnapshot || orgUser?.isOrganiserVerified || orgUser?.phoneVerifiedAt
      ),
      categories: JSON.parse(tournament.categoriesJson || '[]'),
      feeIncludes: (() => { try { return JSON.parse(tournament.feeIncludesJson || '[]'); } catch { return []; } })(),
      prizes: parsedPrizes,
      celebration: parsedPrizes?.celebration || null,
      sponsors: (() => {
        try {
          const parsed = JSON.parse((tournament as any).sponsorsJson || '[]');
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      })(),
      summary: buildFormatSummary(tournament, stages),
      fixtures,
      standings,
      venues,
      officials,
      stages: stages.map((s) => ({
        ...s,
        matchLength: (() => { try { return JSON.parse(s.matchLengthJson || '{}'); } catch { return {}; } })(),
      })),
      teams: teams.map((tm) => ({
        ...tm,
        squad: (() => { try { return JSON.parse(tm.squadSnapshotJson || '[]'); } catch { return []; } })(),
      })),
      rulesList,
      scorers,
      media,
    };

    return sanitizeTournamentPublicPayload(rawPayload, {
      isCreatorOrAdmin,
      isRegisteredParticipant,
    });
  }

  /**
   * Sponsor page content (Phase 3): organiser-managed sponsor list rendered
   * on the public tournament page. URLs are http(s)-only to prevent
   * javascript: links in hrefs.
   */
  async setSponsors(tournamentId: string, actorUserId: string, actorRole: string, sponsors: unknown) {
    const tournament = await prisma.tournament.findUnique({ where: { id: tournamentId } });
    if (!tournament) fail('Tournament not found', 404, 'NOT_FOUND');
    const isAdmin = actorRole === 'SUPER_ADMIN' || actorRole === 'SPORTS_ADMIN';
    if (!isAdmin && tournament.organizerId !== actorUserId) {
      fail('Only the tournament organiser or a platform admin can manage sponsors', 403, 'FORBIDDEN');
    }
    if (!Array.isArray(sponsors) || sponsors.length > 12) {
      fail('Sponsors must be a list of at most 12 entries', 400, 'VALIDATION_ERROR');
    }
    const tiers = new Set(['TITLE', 'PRESENTING', 'GOLD', 'SILVER', 'COMMUNITY']);
    const clean = sponsors.map((raw: any, i: number) => {
      const name = String(raw?.name || '').trim().slice(0, 80);
      if (!name) fail(`Sponsor #${i + 1} needs a name`, 400, 'VALIDATION_ERROR');
      const logoUrl = raw?.logoUrl ? String(raw.logoUrl).trim() : null;
      const url = raw?.url ? String(raw.url).trim() : null;
      for (const [label, value] of [['logo URL', logoUrl], ['link URL', url]] as const) {
        if (value && (value.length > 500 || !/^https?:\/\/[^\s]+$/i.test(value))) {
          fail(`Sponsor ${label} must be an http(s) link`, 400, 'VALIDATION_ERROR');
        }
      }
      const tierRaw = String(raw?.tier || 'COMMUNITY').trim().toUpperCase();
      return { name, tier: tiers.has(tierRaw) ? tierRaw : 'COMMUNITY', logoUrl, url };
    });

    const updated = await prisma.tournament.update({
      where: { id: tournamentId },
      data: { sponsorsJson: JSON.stringify(clean) },
    });
    return { id: updated.id, sponsors: clean };
  }

  async createTournament(organizerId: string, organizerName: string, input: TournamentCreateInput) {
    let slug = slugify(input.title);
    const existing = await prisma.tournament.findUnique({ where: { slug } });
    if (existing) slug = `${slug}-${Date.now().toString().slice(-4)}`;

    const organiser = await prisma.user.findUnique({
      where: { id: organizerId },
      select: { isOrganiserVerified: true, phoneVerifiedAt: true },
    });
    const verifiedSnapshot = Boolean(organiser?.isOrganiserVerified || organiser?.phoneVerifiedAt);

    const autoLogoConfig =
      !input.logoUrl && !input.logoConfig
        ? {
            variant: 'shield',
            shape: 'shield',
            primaryColor: '#047857',
            secondaryColor: '#f59e0b',
            icon: 'trophy',
            fontStyle: 'bold',
            initials:
              input.title
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase() || '')
                .join('') || 'SG',
            subtitle: `${input.sport} • ${input.city || 'Chennai'}`,
          }
        : input.logoConfig || null;

    const tournament = await prisma.tournament.create({
      data: {
        title: input.title,
        nameTa: input.nameTa?.trim() || draftTamilText(input.title),
        slug,
        sport: input.sport,
        organizerId,
        organizerName,
        description: input.description,
        descriptionTa: input.descriptionTa?.trim() || draftTamilText(input.description),
        category: input.category || input.categories[0] || 'Open',
        venue: input.venue,
        locality: input.locality || null,
        city: input.city || 'Chennai',
        mapUrl: input.mapUrl || null,
        logoUrl: input.logoUrl || null,
        logoConfigJson: autoLogoConfig ? JSON.stringify(autoLogoConfig) : null,
        organiserContactName: input.organiserContactName || organizerName,
        organiserPhone: input.organiserPhone || null,
        showContactToRegistered: Boolean(input.showContactToRegistered),
        startDate: input.startDate,
        endDate: input.endDate,
        registrationDeadline: input.registrationDeadline,
        registrationMode: input.registrationMode || 'OPEN_LIVE',
        entryFeeInr: input.entryFeeInr,
        reEntryFeeInr: input.reEntryFeeInr ?? 0,
        feeIncludesJson: JSON.stringify(input.feeIncludes || []),
        paymentMethodNote: input.paymentMethodNote || null,
        prizesJson: JSON.stringify(input.prizes || {}),
        categoriesJson: JSON.stringify(input.categories),
        maxParticipants: input.maxParticipants,
        rules: input.rules,
        status: input.status || 'UPCOMING',
        competitionFormat: input.competitionFormat || 'KNOCKOUT',
        matchFormat:
          input.matchFormat ||
          (String(input.sport || '').toLowerCase() === 'kabaddi'
            ? 'Pro Kabaddi 7v7'
            : String(input.sport || '').toLowerCase() === 'football'
            ? 'Pro 11v11'
            : String(input.sport || '').toLowerCase() === 'basketball'
            ? 'FIBA 5v5'
            : String(input.sport || '').toLowerCase() === 'volleyball'
            ? 'FIVB Indoor 6v6'
            : String(input.sport || '').toLowerCase() === 'badminton'
            ? (new Date(input.startDate || Date.now()).toISOString().slice(0, 10) >= '2027-01-04' ? 'BWF 3x15' : 'BWF 3x21')
            : String(input.sport || '').toLowerCase() === 'tennis'
            ? 'ITF Best of 3'
            : String(input.sport || '').toLowerCase() === 'table tennis'
            ? 'ITTF Best of 5'
            : String(input.sport || '').toLowerCase() === 'hockey'
            ? 'FIH 4x15'
            : String(input.sport || '').toLowerCase() === 'athletics'
            ? 'World Athletics Senior'
            : String(input.sport || '').toLowerCase() === 'swimming'
            ? 'World Aquatics Senior (LC)'
            : String(input.sport || '').toLowerCase() === 'chess'
            ? 'FIDE Classical Swiss'
            : null),
        prizePool: input.prizePool || null,
        bannerColor: input.bannerColor || null,
        pointsForWin:
          input.pointsForWin ??
          (String(input.sport || '').toLowerCase() === 'kabaddi' ||
          String(input.sport || '').toLowerCase() === 'basketball' ||
          String(input.sport || '').toLowerCase() === 'badminton' ||
          String(input.sport || '').toLowerCase() === 'tennis' ||
          String(input.sport || '').toLowerCase() === 'table tennis'
            ? 2
            : 3),
        pointsForDraw:
          input.pointsForDraw ??
          (String(input.sport || '').toLowerCase() === 'kabaddi' ? 1 : 1),
        pointsForLoss:
          input.pointsForLoss ??
          (String(input.sport || '').toLowerCase() === 'basketball' ? 1 : 0),
        registrationOpen: input.registrationOpen ?? true,
        committeeDirectEntryStage: input.committeeDirectEntryStage || null,
        reEntryEnabled: Boolean(input.reEntryEnabled),
        reEntryMaxPerTeam: input.reEntryMaxPerTeam ?? 1,
        reEntryCutoffStage: input.reEntryCutoffStage || null,
        creatorVerifiedSnapshot: verifiedSnapshot,
        draftStep: input.draftStep ?? 1,
        draftJson: input.draftData ? JSON.stringify(input.draftData) : null,
      },
    });

    return {
      ...tournament,
      categories: JSON.parse(tournament.categoriesJson),
    };
  }

  async saveDraft(
    actorUserId: string,
    organizerName: string,
    actorRole: string,
    draftId: string | undefined,
    input: TournamentDraftInput
  ) {
    if (draftId) {
      return this.updateTournament(draftId, actorUserId, actorRole, { ...input, status: 'DRAFT' });
    }

    const baseTitle = (input.title || '').trim() || 'Untitled Tournament Draft';
    let slug = slugify(baseTitle) || 'tournament-draft';
    const existing = await prisma.tournament.findUnique({ where: { slug } });
    if (existing) slug = `${slug}-${Date.now().toString().slice(-4)}`;

    const organiser = await prisma.user.findUnique({
      where: { id: actorUserId },
      select: { isOrganiserVerified: true, phoneVerifiedAt: true },
    });

    const draft = await prisma.tournament.create({
      data: {
        title: baseTitle,
        nameTa: input.nameTa?.trim() || draftTamilText(baseTitle),
        slug,
        sport: input.sport || 'Cricket',
        organizerId: actorUserId,
        organizerName,
        description: input.description || '',
        descriptionTa: input.descriptionTa?.trim() || (input.description ? draftTamilText(input.description) : null),
        category: input.category || input.categories?.[0] || 'Open',
        venue: (input.venue || '').trim() || 'TBD Venue',
        locality: input.locality || null,
        city: input.city || 'Chennai',
        mapUrl: input.mapUrl || null,
        logoUrl: input.logoUrl || null,
        logoConfigJson: input.logoConfig ? JSON.stringify(input.logoConfig) : null,
        organiserContactName: input.organiserContactName || organizerName,
        organiserPhone: input.organiserPhone || null,
        showContactToRegistered: Boolean(input.showContactToRegistered),
        startDate: input.startDate || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
        endDate: input.endDate || new Date(Date.now() + 8 * 86400000).toISOString().slice(0, 10),
        registrationDeadline: input.registrationDeadline || new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
        registrationMode: input.registrationMode || 'OPEN_LIVE',
        entryFeeInr: input.entryFeeInr ?? 0,
        reEntryFeeInr: input.reEntryFeeInr ?? 0,
        feeIncludesJson: JSON.stringify(input.feeIncludes || []),
        paymentMethodNote: input.paymentMethodNote || null,
        prizesJson: JSON.stringify(input.prizes || {}),
        categoriesJson: JSON.stringify(input.categories?.length ? input.categories : ['Open']),
        maxParticipants: input.maxParticipants ?? 16,
        rules: input.rules || null,
        status: 'DRAFT',
        competitionFormat: input.competitionFormat || 'KNOCKOUT',
        matchFormat:
          input.matchFormat ||
          (String(input.sport || '').toLowerCase() === 'kabaddi'
            ? 'Pro Kabaddi 7v7'
            : String(input.sport || '').toLowerCase() === 'football'
            ? 'Pro 11v11'
            : String(input.sport || '').toLowerCase() === 'basketball'
            ? 'FIBA 5v5'
            : String(input.sport || '').toLowerCase() === 'volleyball'
            ? 'FIVB Indoor 6v6'
            : String(input.sport || '').toLowerCase() === 'badminton'
            ? (new Date(input.startDate || Date.now()).toISOString().slice(0, 10) >= '2027-01-04' ? 'BWF 3x15' : 'BWF 3x21')
            : String(input.sport || '').toLowerCase() === 'tennis'
            ? 'ITF Best of 3'
            : String(input.sport || '').toLowerCase() === 'table tennis'
            ? 'ITTF Best of 5'
            : String(input.sport || '').toLowerCase() === 'hockey'
            ? 'FIH 4x15'
            : String(input.sport || '').toLowerCase() === 'athletics'
            ? 'World Athletics Senior'
            : String(input.sport || '').toLowerCase() === 'swimming'
            ? 'World Aquatics Senior (LC)'
            : String(input.sport || '').toLowerCase() === 'chess'
            ? 'FIDE Classical Swiss'
            : null),
        prizePool: input.prizePool || null,
        bannerColor: input.bannerColor || 'EMERALD',
        pointsForWin:
          input.pointsForWin ??
          (String(input.sport || '').toLowerCase() === 'kabaddi' ||
          String(input.sport || '').toLowerCase() === 'basketball' ||
          String(input.sport || '').toLowerCase() === 'badminton' ||
          String(input.sport || '').toLowerCase() === 'tennis' ||
          String(input.sport || '').toLowerCase() === 'table tennis'
            ? 2
            : 3),
        pointsForDraw:
          input.pointsForDraw ??
          (String(input.sport || '').toLowerCase() === 'kabaddi' ? 1 : 1),
        pointsForLoss:
          input.pointsForLoss ??
          (String(input.sport || '').toLowerCase() === 'basketball' ? 1 : 0),
        registrationOpen: input.registrationOpen ?? true,
        committeeDirectEntryStage: input.committeeDirectEntryStage || null,
        reEntryEnabled: Boolean(input.reEntryEnabled),
        reEntryMaxPerTeam: input.reEntryMaxPerTeam ?? 1,
        reEntryCutoffStage: input.reEntryCutoffStage || null,
        creatorVerifiedSnapshot: Boolean(organiser?.isOrganiserVerified || organiser?.phoneVerifiedAt),
        draftStep: input.draftStep ?? 1,
        draftJson: input.draftData ? JSON.stringify(input.draftData) : null,
      },
    });

    return {
      ...draft,
      categories: JSON.parse(draft.categoriesJson || '[]'),
      feeIncludes: JSON.parse(draft.feeIncludesJson || '[]'),
      prizes: JSON.parse(draft.prizesJson || '{}'),
      logoConfig: draft.logoConfigJson ? JSON.parse(draft.logoConfigJson) : null,
      draftData: draft.draftJson ? JSON.parse(draft.draftJson) : null,
    };
  }

  async updateTournament(
    tournamentId: string,
    actorUserId: string,
    actorRole: string,
    input: Partial<TournamentDraftInput>
  ) {
    const existing = await prisma.tournament.findUnique({ where: { id: tournamentId } });
    if (!existing) fail('Tournament not found', 404, 'NOT_FOUND');
    const isAdmin = isMainAdmin(actorRole);
    if (!isAdmin && existing.organizerId !== actorUserId) {
      fail('Only the tournament creator or platform admin can update this tournament', 403, 'FORBIDDEN');
    }

    // Lock core rule/points settings after any match in this tournament has started (unless admin override)
    const attemptingRuleChange =
      (input.sport !== undefined && input.sport !== existing.sport) ||
      (input.competitionFormat !== undefined && input.competitionFormat !== existing.competitionFormat) ||
      (input.matchFormat !== undefined && input.matchFormat !== existing.matchFormat) ||
      (input.pointsForWin !== undefined && input.pointsForWin !== existing.pointsForWin) ||
      (input.pointsForDraw !== undefined && input.pointsForDraw !== existing.pointsForDraw) ||
      (input.pointsForLoss !== undefined && input.pointsForLoss !== existing.pointsForLoss);
    if (attemptingRuleChange && !isAdmin) {
      const [startedFixture, startedMatch] = await Promise.all([
        prisma.tournamentFixture.findFirst({
          where: { tournamentId, status: { in: ['LIVE', 'COMPLETED', 'WALKOVER'] } },
          select: { id: true },
        }),
        prisma.scoringMatch.findFirst({
          where: { tournamentId, status: { in: ['LIVE', 'RESULT_PENDING_APPROVAL', 'COMPLETED', 'VERIFIED'] } },
          select: { id: true },
        }),
      ]);
      if (startedFixture || startedMatch) {
        fail(
          'Tournament rule and points-table settings are locked after matches have started. Contact a platform admin for an audited override.',
          409,
          'TOURNAMENT_SETTINGS_LOCKED'
        );
      }
    }

    const nextStatus = input.status ?? existing.status;
    if (nextStatus !== 'DRAFT') {
      const mergedCategories =
        input.categories ??
        (() => {
          try { return JSON.parse(existing.categoriesJson || '[]'); } catch { return []; }
        })();
      tournamentCreateSchema.parse({
        title: input.title ?? existing.title,
        sport: input.sport ?? existing.sport,
        description: input.description ?? existing.description ?? '',
        venue: input.venue ?? existing.venue,
        city: input.city ?? existing.city,
        startDate: input.startDate ?? existing.startDate,
        endDate: input.endDate ?? existing.endDate,
        registrationDeadline: input.registrationDeadline ?? existing.registrationDeadline,
        entryFeeInr: input.entryFeeInr ?? existing.entryFeeInr,
        categories: mergedCategories,
        maxParticipants: input.maxParticipants ?? existing.maxParticipants,
        competitionFormat: (input.competitionFormat ?? existing.competitionFormat) as any,
      });
    }

    const updated = await prisma.tournament.update({
      where: { id: tournamentId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.nameTa !== undefined ? { nameTa: input.nameTa || null } : {}),
        ...(input.sport !== undefined ? { sport: input.sport } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.descriptionTa !== undefined ? { descriptionTa: input.descriptionTa || null } : {}),
        ...(input.category !== undefined ? { category: input.category || 'Open' } : {}),
        ...(input.venue !== undefined ? { venue: input.venue || 'TBD Venue' } : {}),
        ...(input.locality !== undefined ? { locality: input.locality || null } : {}),
        ...(input.city !== undefined ? { city: input.city || 'Chennai' } : {}),
        ...(input.mapUrl !== undefined ? { mapUrl: input.mapUrl || null } : {}),
        ...(input.logoUrl !== undefined ? { logoUrl: input.logoUrl || null } : {}),
        ...(input.logoConfig !== undefined ? { logoConfigJson: input.logoConfig ? JSON.stringify(input.logoConfig) : null } : {}),
        ...(input.organiserContactName !== undefined ? { organiserContactName: input.organiserContactName || null } : {}),
        ...(input.organiserPhone !== undefined ? { organiserPhone: input.organiserPhone || null } : {}),
        ...(input.showContactToRegistered !== undefined ? { showContactToRegistered: Boolean(input.showContactToRegistered) } : {}),
        ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
        ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
        ...(input.registrationDeadline !== undefined ? { registrationDeadline: input.registrationDeadline } : {}),
        ...(input.registrationMode !== undefined ? { registrationMode: input.registrationMode } : {}),
        ...(input.entryFeeInr !== undefined ? { entryFeeInr: input.entryFeeInr } : {}),
        ...(input.reEntryFeeInr !== undefined ? { reEntryFeeInr: input.reEntryFeeInr } : {}),
        ...(input.feeIncludes !== undefined ? { feeIncludesJson: JSON.stringify(input.feeIncludes) } : {}),
        ...(input.paymentMethodNote !== undefined ? { paymentMethodNote: input.paymentMethodNote || null } : {}),
        ...(input.prizes !== undefined ? { prizesJson: JSON.stringify(input.prizes || {}) } : {}),
        ...(input.categories !== undefined ? { categoriesJson: JSON.stringify(input.categories) } : {}),
        ...(input.maxParticipants !== undefined ? { maxParticipants: input.maxParticipants } : {}),
        ...(input.rules !== undefined ? { rules: input.rules } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.competitionFormat !== undefined ? { competitionFormat: input.competitionFormat } : {}),
        ...(input.matchFormat !== undefined ? { matchFormat: input.matchFormat || null } : {}),
        ...(input.prizePool !== undefined ? { prizePool: input.prizePool || null } : {}),
        ...(input.bannerColor !== undefined ? { bannerColor: input.bannerColor || null } : {}),
        ...(input.pointsForWin !== undefined ? { pointsForWin: input.pointsForWin } : {}),
        ...(input.pointsForDraw !== undefined ? { pointsForDraw: input.pointsForDraw } : {}),
        ...(input.pointsForLoss !== undefined ? { pointsForLoss: input.pointsForLoss } : {}),
        ...(input.registrationOpen !== undefined ? { registrationOpen: input.registrationOpen } : {}),
        ...(input.committeeDirectEntryStage !== undefined ? { committeeDirectEntryStage: input.committeeDirectEntryStage || null } : {}),
        ...(input.reEntryEnabled !== undefined ? { reEntryEnabled: input.reEntryEnabled } : {}),
        ...(input.reEntryMaxPerTeam !== undefined ? { reEntryMaxPerTeam: input.reEntryMaxPerTeam } : {}),
        ...(input.reEntryCutoffStage !== undefined ? { reEntryCutoffStage: input.reEntryCutoffStage || null } : {}),
        ...(input.draftStep !== undefined ? { draftStep: input.draftStep } : {}),
        ...(input.draftData !== undefined ? { draftJson: input.draftData ? JSON.stringify(input.draftData) : null } : {}),
      },
    });

    return {
      ...updated,
      categories: JSON.parse(updated.categoriesJson || '[]'),
      feeIncludes: (() => { try { return JSON.parse(updated.feeIncludesJson || '[]'); } catch { return []; } })(),
      prizes: (() => { try { return JSON.parse(updated.prizesJson || '{}'); } catch { return {}; } })(),
      logoConfig: updated.logoConfigJson ? JSON.parse(updated.logoConfigJson) : null,
      draftData: updated.draftJson ? JSON.parse(updated.draftJson) : null,
    };
  }

  async registerParticipant(tournamentId: string, userId: string | undefined, input: {
    teamOrParticipantName: string;
    category: string;
    contactPhone: string;
    contactEmail: string;
    teamId?: string;
    notes?: string;
  }) {
    if (!tournamentId) {
      throw Object.assign(new Error('Tournament ID is required.'), { statusCode: 400, code: 'TOURNAMENT_ID_REQUIRED' });
    }
    const tournament = await prisma.tournament.findUnique({ where: { id: tournamentId } });
    if (!tournament) {
      const error: any = new Error('Tournament not found');
      error.statusCode = 404;
      throw error;
    }

    if (tournament.status === 'COMPLETED' || tournament.status === 'CANCELLED') {
      throw Object.assign(new Error(`Registration is closed (tournament is ${tournament.status}).`), {
        statusCode: 400,
        code: 'REGISTRATION_CLOSED',
      });
    }
    if (tournament.registrationOpen === false || tournament.registrationMode === 'FIXED_TEAMS') {
      throw Object.assign(
        new Error('Team slots for this tournament are managed directly by the tournament creator.'),
        { statusCode: 403, code: 'REGISTRATION_CREATOR_ONLY' }
      );
    }

    if (tournament.registrationDeadline && /^\d{4}-\d{2}-\d{2}/.test(tournament.registrationDeadline)) {
      const deadlineEnd = new Date(`${tournament.registrationDeadline.slice(0, 10)}T23:59:59Z`);
      if (!Number.isNaN(deadlineEnd.getTime()) && Date.now() > deadlineEnd.getTime()) {
        throw Object.assign(
          new Error(`Registration deadline (${tournament.registrationDeadline}) has passed.`),
          { statusCode: 400, code: 'REGISTRATION_DEADLINE_PASSED' }
        );
      }
    }

    const cleanName = String(input.teamOrParticipantName || '').trim();
    const existingDup = await prisma.tournamentRegistration.findFirst({
      where: {
        tournamentId,
        status: { notIn: ['REJECTED', 'WITHDRAWN'] },
        OR: [
          { teamOrParticipantName: { equals: cleanName, mode: 'insensitive' } },
          ...(userId ? [{ userId }] : []),
        ],
      },
    });
    if (existingDup) {
      throw Object.assign(
        new Error(`"${cleanName}" or this account is already registered for "${tournament.title}".`),
        { statusCode: 409, code: 'DUPLICATE_REGISTRATION' }
      );
    }

    if (tournament.registeredCount >= tournament.maxParticipants) {
      const error: any = new Error('This tournament has reached maximum registration capacity');
      error.statusCode = 400;
      throw error;
    }

    let categories: string[] = [];
    try { categories = JSON.parse(tournament.categoriesJson || '[]'); } catch { categories = []; }
    const eligibility = evaluateEligibility(categories, String(input.category || ''));
    const entryFeeInr = Number(tournament.entryFeeInr || 0);

    const reg = await prisma.tournamentRegistration.create({
      data: {
        tournamentId,
        userId: userId || null,
        teamId: input.teamId || null,
        notes: input.notes || null,
        teamOrParticipantName: cleanName,
        category: input.category,
        contactPhone: input.contactPhone,
        contactEmail: input.contactEmail,
        // Entry fee: payable tournaments start UNPAID until gateway-verified;
        // free tournaments need no payment.
        paymentStatus: entryFeeInr > 0 ? 'UNPAID' : 'NOT_REQUIRED',
        status: 'CONFIRMED',
        checkInToken: generateCheckInToken(),
        eligibilityStatus: eligibility.eligibilityStatus,
        eligibilityNote: eligibility.eligibilityNote,
      },
    });

    await prisma.tournament.update({
      where: { id: tournamentId },
      data: { registeredCount: { increment: 1 } },
    });

    return reg;
  }

  async updateRegistrationStatus(
    registrationId: string,
    actorUserId: string,
    actorRole: string,
    status: 'APPROVED' | 'CONFIRMED' | 'REJECTED' | 'WITHDRAWN',
    notes?: string
  ) {
    const reg = await prisma.tournamentRegistration.findUnique({
      where: { id: registrationId },
      include: { tournament: true },
    });
    if (!reg) throw Object.assign(new Error('Registration not found'), { statusCode: 404 });

    const isAdmin = actorRole === 'SUPER_ADMIN' || actorRole === 'SPORTS_ADMIN';
    const isOwner = reg.tournament?.organizerId === actorUserId;
    const isSelf = reg.userId && reg.userId === actorUserId;

    if (status === 'WITHDRAWN') {
      if (!isSelf && !isOwner && !isAdmin) {
        throw Object.assign(new Error('Only the registered team or organiser can withdraw.'), { statusCode: 403 });
      }
    } else if (!isOwner && !isAdmin) {
      throw Object.assign(new Error('Only the tournament organiser or admin can approve or reject entries.'), {
        statusCode: 403,
      });
    }

    const wasActive = !['REJECTED', 'WITHDRAWN'].includes(reg.status);
    const willBeActive = !['REJECTED', 'WITHDRAWN'].includes(status);

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.tournamentRegistration.update({
        where: { id: registrationId },
        data: {
          status,
          ...(notes !== undefined ? { notes } : {}),
        },
      });
      if (wasActive && !willBeActive) {
        await tx.tournament.update({
          where: { id: reg.tournamentId },
          data: { registeredCount: { decrement: 1 } },
        });
      } else if (!wasActive && willBeActive) {
        await tx.tournament.update({
          where: { id: reg.tournamentId },
          data: { registeredCount: { increment: 1 } },
        });
      }
      return next;
    });

    return updated;
  }

  // ---------- Entry fee (Razorpay, same integrity pattern as subscriptions) ----------

  async createEntryFeeOrder(registrationId: string) {
    const reg = await prisma.tournamentRegistration.findUnique({
      where: { id: registrationId },
      include: { tournament: true },
    });
    if (!reg) fail('Registration not found', 404, 'NOT_FOUND');
    const feeInr = Number(reg.tournament?.entryFeeInr || 0);
    if (feeInr <= 0) fail('This tournament has no entry fee', 400, 'NO_ENTRY_FEE');
    if (reg.paymentStatus === 'PAID') fail('Entry fee is already paid', 409, 'ALREADY_PAID');
    if (['REJECTED', 'WITHDRAWN'].includes(reg.status)) fail('Registration is not active', 400, 'REGISTRATION_INACTIVE');

    let orderId: string;
    if (config.paymentsMode === 'razorpay') {
      const order = await razorpayRequest('/orders', {
        method: 'POST',
        body: JSON.stringify({
          amount: feeInr * 100,
          currency: 'INR',
          receipt: `tourney_${reg.id.slice(0, 18)}_${Date.now()}`,
          notes: { registrationId: reg.id, tournamentId: reg.tournamentId },
        }),
      });
      if (!order?.id) fail('Payment provider did not return an order id', 502, 'PAYMENT_PROVIDER_ERROR');
      orderId = String(order.id);
    } else {
      orderId = `order_mock_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
    }

    await prisma.tournamentRegistration.update({
      where: { id: reg.id },
      data: { razorpayOrderId: orderId },
    });

    return {
      orderId,
      amount: feeInr * 100,
      amountInr: feeInr,
      currency: 'INR',
      keyId: config.razorpay.keyId,
      mode: config.paymentsMode,
      tournamentTitle: reg.tournament?.title,
      participantName: reg.teamOrParticipantName,
    };
  }

  async verifyEntryFeePayment(
    registrationId: string,
    input: { razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature?: string }
  ) {
    const reg = await prisma.tournamentRegistration.findUnique({
      where: { id: registrationId },
      include: { tournament: true },
    });
    if (!reg) fail('Registration not found', 404, 'NOT_FOUND');
    if (!input.razorpayOrderId || !input.razorpayPaymentId) {
      fail('razorpayOrderId and razorpayPaymentId are required', 400, 'VALIDATION_ERROR');
    }
    if (reg.paymentStatus === 'PAID') {
      if (reg.razorpayPaymentId === input.razorpayPaymentId) {
        return { registration: reg, alreadyPaid: true };
      }
      fail('Entry fee already paid with a different payment', 409, 'ALREADY_PAID');
    }
    if (!reg.razorpayOrderId || reg.razorpayOrderId !== input.razorpayOrderId) {
      fail('Payment order does not match this registration', 400, 'PAYMENT_ORDER_MISMATCH');
    }

    const feeInr = Number(reg.tournament?.entryFeeInr || 0);
    if (feeInr <= 0) fail('This tournament has no entry fee', 400, 'NO_ENTRY_FEE');

    if (config.paymentsMode === 'razorpay') {
      if (!input.razorpaySignature) fail('Payment signature is required', 400, 'PAYMENT_SIGNATURE_MISSING');
      const expected = crypto
        .createHmac('sha256', config.razorpay.keySecret)
        .update(`${input.razorpayOrderId}|${input.razorpayPaymentId}`)
        .digest('hex');
      if (!safeEqualHex(expected, String(input.razorpaySignature))) {
        fail('Payment signature verification failed', 400, 'PAYMENT_SIGNATURE_INVALID');
      }
      const payment = await razorpayRequest(`/payments/${encodeURIComponent(input.razorpayPaymentId)}`);
      const statusOk = payment?.status === 'captured' || payment?.status === 'authorized';
      if (payment?.order_id !== input.razorpayOrderId || Number(payment?.amount) !== feeInr * 100 || !statusOk) {
        fail('Payment could not be verified with the provider', 400, 'PAYMENT_VERIFICATION_FAILED');
      }
    }

    const updated = await prisma.tournamentRegistration.update({
      where: { id: reg.id },
      data: { paymentStatus: 'PAID', razorpayPaymentId: input.razorpayPaymentId },
    });
    return { registration: updated, alreadyPaid: false };
  }

  async getEntryFeeReceipt(registrationId: string) {
    const reg = await prisma.tournamentRegistration.findUnique({
      where: { id: registrationId },
      include: { tournament: { select: { id: true, title: true, sport: true, entryFeeInr: true, venue: true } } },
    });
    if (!reg) fail('Registration not found', 404, 'NOT_FOUND');

    const amountInr = Number(reg.tournament?.entryFeeInr || 0);
    const shortId = reg.id.slice(0, 8).toUpperCase();
    return {
      receiptNo: `SG-FEE-${shortId}`,
      registrationId: reg.id,
      tournamentId: reg.tournamentId,
      tournamentTitle: reg.tournament?.title || 'Tournament',
      sport: reg.tournament?.sport || 'Sports',
      venue: reg.tournament?.venue || '',
      participantName: reg.teamOrParticipantName,
      captainName: reg.teamOrParticipantName,
      amountInr,
      currency: 'INR',
      paymentMethod: 'UPI / Online',
      paymentStatus: reg.paymentStatus,
      orderId: reg.razorpayOrderId || null,
      paymentId: reg.razorpayPaymentId || null,
      issuedAt: reg.createdAt.toISOString(),
    };
  }

  // ---------- QR check-in ----------

  private assertCanManageTournament(tournament: { organizerId: string | null }, actorUserId: string, actorRole: string) {
    const isAdmin = actorRole === 'SUPER_ADMIN' || actorRole === 'SPORTS_ADMIN';
    if (!isAdmin && tournament.organizerId !== actorUserId) {
      fail('Only the tournament organiser or a platform admin can check in participants', 403, 'FORBIDDEN');
    }
  }

  async checkInById(registrationId: string, actorUserId: string, actorRole: string) {
    const reg = await prisma.tournamentRegistration.findUnique({
      where: { id: registrationId },
      include: { tournament: true },
    });
    if (!reg?.tournament) fail('Registration not found', 404, 'NOT_FOUND');
    this.assertCanManageTournament(reg.tournament, actorUserId, actorRole);
    return this.performCheckIn(reg, actorUserId);
  }

  async checkInByToken(tournamentId: string, token: string, actorUserId: string, actorRole: string) {
    const clean = String(token || '').trim();
    if (!clean) fail('Check-in token is required', 400, 'VALIDATION_ERROR');
    const tournament = await prisma.tournament.findUnique({ where: { id: tournamentId } });
    if (!tournament) fail('Tournament not found', 404, 'NOT_FOUND');
    this.assertCanManageTournament(tournament, actorUserId, actorRole);

    // Accept the raw token, a pasted QR payload (URL or JSON), or a bare code.
    let candidate = clean;
    const urlMatch = candidate.match(/checkin=([A-Za-z0-9\-_]+)/i) || candidate.match(/token=([A-Za-z0-9\-_]+)/i);
    if (urlMatch) candidate = urlMatch[1];
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed.checkInToken === 'string') candidate = parsed.checkInToken;
    } catch {}

    const reg = await prisma.tournamentRegistration.findFirst({
      where: { tournamentId, checkInToken: candidate },
      include: { tournament: true },
    });
    if (!reg) fail('No registration matches this check-in code', 404, 'INVALID_CHECKIN_TOKEN');
    return this.performCheckIn(reg, actorUserId);
  }

  private async performCheckIn(
    reg: { id: string; checkedInAt: Date | null; status: string; teamOrParticipantName: string; category: string },
    actorUserId: string
  ) {
    if (reg.checkedInAt) {
      return { registration: reg, alreadyCheckedIn: true };
    }
    if (['REJECTED', 'WITHDRAWN'].includes(reg.status)) {
      fail('This registration is not active', 400, 'REGISTRATION_INACTIVE');
    }
    const updated = await prisma.tournamentRegistration.update({
      where: { id: reg.id },
      data: { checkedInAt: new Date(), checkedInByUserId: actorUserId },
    });
    return { registration: updated, alreadyCheckedIn: false };
  }

  // ---------- Certificates ----------

  async getCertificate(slug: string, registrationId: string) {
    const tournament = await prisma.tournament.findUnique({ where: { slug } });
    if (!tournament) fail('Tournament not found', 404, 'NOT_FOUND');
    const reg = await prisma.tournamentRegistration.findFirst({
      where: { id: registrationId, tournamentId: tournament.id },
    });
    if (!reg) fail('Registration not found for this tournament', 404, 'NOT_FOUND');

    let certificateType: 'CHAMPION' | 'RUNNER_UP' | 'PARTICIPANT' = 'PARTICIPANT';
    if (tournament.status === 'COMPLETED') {
      const standings = await prisma.tournamentStanding.findMany({
        where: { tournamentId: tournament.id, played: { gt: 0 } },
        orderBy: [{ points: 'desc' }, { won: 'desc' }],
        take: 2,
      });
      const nameKey = normalizeCategory(reg.teamOrParticipantName);
      if (standings[0] && normalizeCategory(standings[0].teamName) === nameKey) certificateType = 'CHAMPION';
      else if (standings[1] && normalizeCategory(standings[1].teamName) === nameKey) certificateType = 'RUNNER_UP';
    }

    return {
      certificateType,
      certCode: certificateCodeFor(reg),
      participantName: reg.teamOrParticipantName,
      category: reg.category,
      tournamentTitle: tournament.title,
      sport: tournament.sport,
      venue: tournament.venue,
      city: tournament.city,
      startDate: tournament.startDate,
      endDate: tournament.endDate,
      checkedIn: Boolean(reg.checkedInAt),
      verifyUrl: `/tournaments/${tournament.slug}/certificate/${reg.id}`,
    };
  }

  async verifyCertificate(code: string) {
    const match = /^SGCERT-([A-Za-z0-9]{8})-([A-Za-z0-9]{6})$/i.exec(String(code || '').trim());
    if (!match) {
      return { valid: false, reason: 'Malformed certificate code' };
    }
    const prefix = match[1].toLowerCase();
    const candidates = await prisma.tournamentRegistration.findMany({
      where: { id: { startsWith: prefix } },
      include: { tournament: true },
      take: 10,
    });
    for (const reg of candidates) {
      if (certificateCodeFor(reg).toLowerCase() === String(code).trim().toLowerCase()) {
        return {
          valid: true,
          participantName: reg.teamOrParticipantName,
          tournamentTitle: reg.tournament?.title,
          sport: reg.tournament?.sport,
          category: reg.category,
        };
      }
    }
    return { valid: false, reason: 'Certificate code not recognised' };
  }
}

