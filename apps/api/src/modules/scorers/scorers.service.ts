import { prisma } from '../../utils/prisma.js';

type Actor = { userId: string; role: string };

function fail(message: string, statusCode: number, code?: string): never {
  throw Object.assign(new Error(message), { statusCode, code });
}

const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'SPORTS_ADMIN']);
const BOOKING_FLOW: Record<string, string[]> = {
  REQUESTED: ['CONFIRMED', 'DECLINED', 'CANCELLED'],
  CONFIRMED: ['COMPLETED', 'CANCELLED'],
  DECLINED: [],
  CANCELLED: [],
  COMPLETED: [],
};

export class ScorersService {
  async listListings(filters: { sport?: string; city?: string; availableOnly?: boolean }) {
    const where: any = {};
    if (filters.sport && filters.sport !== 'ALL') where.sport = filters.sport;
    if (filters.city) where.city = { contains: filters.city, mode: 'insensitive' };
    if (filters.availableOnly) where.isAvailable = true;
    return prisma.scorerListing.findMany({
      where,
      orderBy: [{ ratingAvg: 'desc' }, { experienceYears: 'desc' }, { createdAt: 'desc' }],
      take: 100,
    });
  }

  async upsertMyListing(actor: Actor, input: {
    sport: string;
    city?: string;
    rateInrPerMatch?: number;
    experienceYears?: number;
    bio?: string;
    isAvailable?: boolean;
  }) {
    const sport = String(input.sport || '').trim();
    if (!sport) fail('Sport is required', 400, 'VALIDATION_ERROR');
    const user = await prisma.user.findUnique({ where: { id: actor.userId }, select: { fullName: true } });
    if (!user) fail('User not found', 404, 'NOT_FOUND');

    const data = {
      scorerName: user.fullName,
      city: String(input.city || 'Chennai').trim() || 'Chennai',
      rateInrPerMatch:
        Number.isFinite(input.rateInrPerMatch) && (input.rateInrPerMatch as number) > 0
          ? Math.round(input.rateInrPerMatch as number)
          : 500,
      experienceYears:
        Number.isFinite(input.experienceYears) && (input.experienceYears as number) >= 0
          ? Math.round(input.experienceYears as number)
          : 1,
      bio: input.bio ? String(input.bio).slice(0, 500) : null,
      isAvailable: input.isAvailable !== undefined ? Boolean(input.isAvailable) : true,
    };

    return prisma.scorerListing.upsert({
      where: { userId_sport: { userId: actor.userId, sport } },
      update: data,
      create: { userId: actor.userId, sport, ...data },
    });
  }

  async getMyListing(actor: Actor) {
    return prisma.scorerListing.findMany({
      where: { userId: actor.userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async setAvailability(actor: Actor, listingId: string, isAvailable: boolean) {
    const listing = await prisma.scorerListing.findUnique({ where: { id: listingId } });
    if (!listing) fail('Scorer listing not found', 404, 'NOT_FOUND');
    if (listing.userId !== actor.userId && !ADMIN_ROLES.has(actor.role)) {
      fail('You do not own this scorer listing', 403, 'FORBIDDEN');
    }
    return prisma.scorerListing.update({ where: { id: listingId }, data: { isAvailable } });
  }

  async createBooking(actor: Actor, listingId: string, input: {
    eventDate: string;
    venue?: string;
    notes?: string;
    requesterPhone?: string;
    matchId?: string;
  }) {
    const listing = await prisma.scorerListing.findUnique({ where: { id: listingId } });
    if (!listing) fail('Scorer listing not found', 404, 'NOT_FOUND');
    if (!listing.isAvailable) fail('This scorer is not currently available', 409, 'SCORER_UNAVAILABLE');
    if (listing.userId === actor.userId) fail('You cannot book yourself', 400, 'CANNOT_BOOK_SELF');
    const eventDate = String(input.eventDate || '').trim();
    if (!eventDate) fail('Event date is required', 400, 'VALIDATION_ERROR');

    const user = await prisma.user.findUnique({ where: { id: actor.userId }, select: { fullName: true } });
    return prisma.scorerBooking.create({
      data: {
        listingId,
        requesterUserId: actor.userId,
        requesterName: user?.fullName || 'Sports Ghuru User',
        requesterPhone: input.requesterPhone ? String(input.requesterPhone).slice(0, 20) : null,
        eventDate: eventDate.slice(0, 32),
        venue: input.venue ? String(input.venue).slice(0, 160) : null,
        notes: input.notes ? String(input.notes).slice(0, 500) : null,
        matchId: input.matchId || null,
      },
    });
  }

  async updateBookingStatus(actor: Actor, bookingId: string, status: string) {
    const booking = await prisma.scorerBooking.findUnique({
      where: { id: bookingId },
      include: { listing: true },
    });
    if (!booking) fail('Booking not found', 404, 'NOT_FOUND');
    const isScorerOwner = booking.listing.userId === actor.userId;
    const isRequester = booking.requesterUserId === actor.userId;
    const isAdmin = ADMIN_ROLES.has(actor.role);
    if (!isScorerOwner && !isRequester && !isAdmin) {
      fail('You are not part of this booking', 403, 'FORBIDDEN');
    }
    const allowed = BOOKING_FLOW[booking.status] || [];
    if (!allowed.includes(status)) {
      fail(`Booking cannot move from ${booking.status} to ${status}`, 409, 'INVALID_BOOKING_TRANSITION');
    }
    if ((status === 'CONFIRMED' || status === 'DECLINED' || status === 'COMPLETED') && !isScorerOwner && !isAdmin) {
      fail('Only the scorer can confirm, decline or complete a booking', 403, 'FORBIDDEN');
    }
    if (status === 'CANCELLED' && !isRequester && !isScorerOwner && !isAdmin) {
      fail('Only the requester or scorer can cancel', 403, 'FORBIDDEN');
    }
    return prisma.scorerBooking.update({ where: { id: bookingId }, data: { status } });
  }

  async getMyBookings(actor: Actor) {
    const [asScorer, asRequester] = await Promise.all([
      prisma.scorerBooking.findMany({
        where: { listing: { userId: actor.userId } },
        include: { listing: true },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.scorerBooking.findMany({
        where: { requesterUserId: actor.userId },
        include: { listing: true },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    ]);
    return { asScorer, asRequester };
  }

  async rateListing(actor: Actor, listingId: string, input: { stars: number; comment?: string }) {
    const listing = await prisma.scorerListing.findUnique({ where: { id: listingId } });
    if (!listing) fail('Scorer listing not found', 404, 'NOT_FOUND');
    if (listing.userId === actor.userId) fail('You cannot rate your own listing', 400, 'CANNOT_RATE_SELF');
    const stars = Math.round(Number(input.stars));
    if (!Number.isFinite(stars) || stars < 1 || stars > 5) fail('Stars must be between 1 and 5', 400, 'VALIDATION_ERROR');

    const user = await prisma.user.findUnique({ where: { id: actor.userId }, select: { fullName: true } });
    return prisma.$transaction(async (tx) => {
      const rating = await tx.scorerRating.create({
        data: {
          listingId,
          ratedByUserId: actor.userId,
          raterName: user?.fullName || null,
          stars,
          comment: input.comment ? String(input.comment).slice(0, 500) : null,
        },
      });
      const agg = await tx.scorerRating.aggregate({
        where: { listingId },
        _avg: { stars: true },
        _count: { _all: true },
      });
      const updated = await tx.scorerListing.update({
        where: { id: listingId },
        data: {
          ratingAvg: Math.round((agg._avg.stars || 0) * 100) / 100,
          ratingCount: agg._count._all,
        },
      });
      return { rating, listing: updated };
    });
  }

  async listRatings(listingId: string) {
    return prisma.scorerRating.findMany({
      where: { listingId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async getMyEarnings(actor: Actor) {
    const [bookings, matchesScoredCount] = await Promise.all([
      prisma.scorerBooking.findMany({
        where: { listing: { userId: actor.userId } },
        include: { listing: { select: { rateInrPerMatch: true, sport: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.scoringMatch.count({
        where: { scorerUserId: actor.userId, status: 'COMPLETED' },
      }),
    ]);

    const completedBookings = bookings.filter((b) => b.status === 'COMPLETED');
    const confirmedBookings = bookings.filter((b) => b.status === 'CONFIRMED');
    const totalEarnedInr = completedBookings.reduce((sum, b) => sum + Number(b.listing?.rateInrPerMatch || 0), 0);
    const pendingPayoutInr = confirmedBookings.reduce((sum, b) => sum + Number(b.listing?.rateInrPerMatch || 0), 0);

    return {
      totalEarnedInr,
      pendingPayoutInr,
      completedBookingsCount: completedBookings.length,
      confirmedBookingsCount: confirmedBookings.length,
      matchesScoredCount,
      bookings,
    };
  }
}
