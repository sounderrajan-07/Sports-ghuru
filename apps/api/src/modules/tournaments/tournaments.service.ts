import { prisma } from '../../utils/prisma.js';
import { TournamentCreateInput } from '@sports-ghuru/shared';

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export class TournamentsService {
  async getTournaments(filters: { sport?: string; city?: string; search?: string }) {
    const where: any = {
      status: { in: ['UPCOMING', 'ONGOING'] },
    };

    if (filters.sport) where.sport = filters.sport;
    if (filters.city) where.city = filters.city;
    if (filters.search) {
      where.OR = [
        { title: { contains: filters.search } },
        { venue: { contains: filters.search } },
      ];
    }

    const tournaments = await prisma.tournament.findMany({
      where,
      orderBy: { startDate: 'asc' },
    });

    return tournaments.map((t) => ({
      ...t,
      categories: JSON.parse(t.categoriesJson || '[]'),
    }));
  }

  async getTournamentBySlug(slug: string) {
    const tournament = await prisma.tournament.findUnique({
      where: { slug },
      include: {
        registrations: {
          select: {
            id: true,
            teamOrParticipantName: true,
            category: true,
            createdAt: true,
          },
        },
      },
    });

    if (!tournament) {
      const error: any = new Error('Tournament not found');
      error.statusCode = 404;
      throw error;
    }

    return {
      ...tournament,
      categories: JSON.parse(tournament.categoriesJson || '[]'),
    };
  }

  async createTournament(organizerId: string, organizerName: string, input: TournamentCreateInput) {
    let slug = slugify(input.title);
    const existing = await prisma.tournament.findUnique({ where: { slug } });
    if (existing) slug = `${slug}-${Date.now().toString().slice(-4)}`;

    const tournament = await prisma.tournament.create({
      data: {
        title: input.title,
        slug,
        sport: input.sport,
        organizerId,
        organizerName,
        description: input.description,
        venue: input.venue,
        city: input.city || 'Chennai',
        startDate: input.startDate,
        endDate: input.endDate,
        registrationDeadline: input.registrationDeadline,
        entryFeeInr: input.entryFeeInr,
        categoriesJson: JSON.stringify(input.categories),
        maxParticipants: input.maxParticipants,
        rules: input.rules,
        status: 'UPCOMING',
      },
    });

    return {
      ...tournament,
      categories: JSON.parse(tournament.categoriesJson),
    };
  }

  async registerParticipant(tournamentId: string, userId: string | undefined, input: {
    teamOrParticipantName: string;
    category: string;
    contactPhone: string;
    contactEmail: string;
  }) {
    const tournament = await prisma.tournament.findUnique({ where: { id: tournamentId } });
    if (!tournament) {
      const error: any = new Error('Tournament not found');
      error.statusCode = 404;
      throw error;
    }

    if (tournament.registeredCount >= tournament.maxParticipants) {
      const error: any = new Error('This tournament has reached maximum registration capacity');
      error.statusCode = 400;
      throw error;
    }

    const reg = await prisma.tournamentRegistration.create({
      data: {
        tournamentId,
        userId: userId || null,
        teamOrParticipantName: input.teamOrParticipantName,
        category: input.category,
        contactPhone: input.contactPhone,
        contactEmail: input.contactEmail,
        paymentStatus: 'PAID',
        status: 'CONFIRMED',
      },
    });

    await prisma.tournament.update({
      where: { id: tournamentId },
      data: { registeredCount: { increment: 1 } },
    });

    return reg;
  }
}

