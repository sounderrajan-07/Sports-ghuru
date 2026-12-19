import { prisma } from '../../utils/prisma.js';

type Actor = { userId: string; role: string };

function fail(message: string, statusCode: number, code?: string): never {
  throw Object.assign(new Error(message), { statusCode, code });
}

const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'SPORTS_ADMIN']);

export class AuctionsService {
  private async assertCanManage(tournamentId: string, actor: Actor) {
    const tournament = await prisma.tournament.findUnique({ where: { id: tournamentId } });
    if (!tournament) fail('Tournament not found', 404, 'NOT_FOUND');
    if (!ADMIN_ROLES.has(actor.role) && tournament.organizerId !== actor.userId) {
      fail('Only the tournament organiser or a platform admin can run the auction', 403, 'FORBIDDEN');
    }
    return tournament;
  }

  private async latestAuction(tournamentId: string) {
    return prisma.tournamentAuction.findFirst({
      where: { tournamentId },
      orderBy: { createdAt: 'desc' },
    });
  }

  private async requireAuction(tournamentId: string) {
    const auction = await this.latestAuction(tournamentId);
    if (!auction) fail('No auction exists for this tournament yet', 404, 'AUCTION_NOT_FOUND');
    return auction;
  }

  async createAuction(actor: Actor, tournamentId: string, input: { title?: string; pursePerTeamInr?: number }) {
    await this.assertCanManage(tournamentId, actor);
    const existing = await this.latestAuction(tournamentId);
    if (existing && existing.status !== 'CLOSED') return existing;
    const purse = Number.isFinite(input.pursePerTeamInr) && (input.pursePerTeamInr as number) > 0
      ? Math.round(input.pursePerTeamInr as number)
      : 1_000_000;
    return prisma.tournamentAuction.create({
      data: {
        tournamentId,
        title: String(input.title || 'Player Auction').trim() || 'Player Auction',
        pursePerTeamInr: purse,
        createdByUserId: actor.userId,
      },
    });
  }

  async getBoard(tournamentId: string) {
    const tournament = await prisma.tournament.findUnique({ where: { id: tournamentId } });
    if (!tournament) fail('Tournament not found', 404, 'NOT_FOUND');
    const auction = await this.latestAuction(tournamentId);
    if (!auction) {
      return { auction: null, tournament: { id: tournament.id, title: tournament.title, slug: tournament.slug }, teams: [], players: [] };
    }
    const [teams, players] = await Promise.all([
      prisma.auctionTeam.findMany({ where: { auctionId: auction.id }, orderBy: { createdAt: 'asc' } }),
      prisma.auctionPlayer.findMany({
        where: { auctionId: auction.id },
        orderBy: [{ lotOrder: 'asc' }, { createdAt: 'asc' }],
        include: { bids: { orderBy: { createdAt: 'desc' }, take: 5 } },
      }),
    ]);
    const soldByTeam = new Map<string, typeof players>();
    for (const p of players) {
      if (p.status === 'SOLD' && p.soldToTeamId) {
        const list = soldByTeam.get(p.soldToTeamId) || [];
        list.push(p);
        soldByTeam.set(p.soldToTeamId, list);
      }
    }
    return {
      auction,
      tournament: { id: tournament.id, title: tournament.title, slug: tournament.slug },
      teams: teams.map((t) => ({
        ...t,
        spentInr: auction.pursePerTeamInr - t.purseRemainingInr,
        squad: soldByTeam.get(t.id) || [],
      })),
      players,
    };
  }

  async addTeam(actor: Actor, tournamentId: string, input: { name: string; shortCode?: string }) {
    await this.assertCanManage(tournamentId, actor);
    const auction = await this.requireAuction(tournamentId);
    const name = String(input.name || '').trim();
    if (name.length < 2) fail('Team name is required', 400, 'VALIDATION_ERROR');
    const existing = await prisma.auctionTeam.findFirst({
      where: { auctionId: auction.id, name: { equals: name, mode: 'insensitive' } },
    });
    if (existing) fail(`Team "${name}" is already in this auction`, 409, 'DUPLICATE_TEAM');
    return prisma.auctionTeam.create({
      data: {
        auctionId: auction.id,
        name,
        shortCode: String(input.shortCode || '').trim().toUpperCase().slice(0, 6) || null,
        purseRemainingInr: auction.pursePerTeamInr,
      },
    });
  }

  async addPlayer(
    actor: Actor,
    tournamentId: string,
    input: { name: string; category?: string; role?: string; basePriceInr?: number }
  ) {
    await this.assertCanManage(tournamentId, actor);
    const auction = await this.requireAuction(tournamentId);
    const name = String(input.name || '').trim();
    if (name.length < 2) fail('Player name is required', 400, 'VALIDATION_ERROR');
    const basePriceInr =
      Number.isFinite(input.basePriceInr) && (input.basePriceInr as number) > 0
        ? Math.round(input.basePriceInr as number)
        : 10_000;
    const lotOrder = await prisma.auctionPlayer.count({ where: { auctionId: auction.id } });
    return prisma.auctionPlayer.create({
      data: {
        auctionId: auction.id,
        name,
        category: String(input.category || 'Open').trim() || 'Open',
        role: String(input.role || 'All-Rounder').trim() || 'All-Rounder',
        basePriceInr,
        lotOrder: lotOrder + 1,
      },
    });
  }

  async sellPlayer(actor: Actor, tournamentId: string, playerId: string, input: { teamId: string; amountInr: number }) {
    await this.assertCanManage(tournamentId, actor);
    const auction = await this.requireAuction(tournamentId);
    if (auction.status !== 'OPEN') fail('Auction is not open', 409, 'AUCTION_NOT_OPEN');

    const amountInr = Math.round(Number(input.amountInr));
    if (!Number.isFinite(amountInr) || amountInr <= 0) fail('Winning bid amount must be a positive amount', 400, 'VALIDATION_ERROR');

    return prisma.$transaction(async (tx) => {
      const player = await tx.auctionPlayer.findFirst({ where: { id: playerId, auctionId: auction.id } });
      if (!player) fail('Player not found in this auction', 404, 'NOT_FOUND');
      if (player.status === 'SOLD') fail('This player has already been sold', 409, 'ALREADY_SOLD');

      const team = await tx.auctionTeam.findFirst({ where: { id: input.teamId, auctionId: auction.id } });
      if (!team) fail('Buying team not found in this auction', 404, 'TEAM_NOT_FOUND');
      if (amountInr < player.basePriceInr) {
        fail(`Bid ₹${amountInr.toLocaleString('en-IN')} is below the base price ₹${player.basePriceInr.toLocaleString('en-IN')}`, 400, 'BID_BELOW_BASE');
      }
      if (team.purseRemainingInr < amountInr) {
        fail(`Team purse remaining ₹${team.purseRemainingInr.toLocaleString('en-IN')} is less than the bid`, 400, 'INSUFFICIENT_PURSE');
      }

      const bid = await tx.auctionBid.create({
        data: { playerId: player.id, teamId: team.id, amountInr },
      });
      const updatedPlayer = await tx.auctionPlayer.update({
        where: { id: player.id },
        data: { status: 'SOLD', soldPriceInr: amountInr, soldToTeamId: team.id },
      });
      const updatedTeam = await tx.auctionTeam.update({
        where: { id: team.id },
        data: { purseRemainingInr: { decrement: amountInr } },
      });
      return { bid, player: updatedPlayer, team: updatedTeam };
    });
  }

  async passPlayer(actor: Actor, tournamentId: string, playerId: string) {
    await this.assertCanManage(tournamentId, actor);
    const auction = await this.requireAuction(tournamentId);
    const player = await prisma.auctionPlayer.findFirst({ where: { id: playerId, auctionId: auction.id } });
    if (!player) fail('Player not found in this auction', 404, 'NOT_FOUND');
    if (player.status === 'SOLD') fail('This player has already been sold', 409, 'ALREADY_SOLD');
    return prisma.auctionPlayer.update({ where: { id: player.id }, data: { status: 'PASSED' } });
  }

  async setAuctionStatus(actor: Actor, tournamentId: string, status: string) {
    await this.assertCanManage(tournamentId, actor);
    if (!['OPEN', 'PAUSED', 'CLOSED'].includes(status)) fail('Invalid auction status', 400, 'VALIDATION_ERROR');
    const auction = await this.requireAuction(tournamentId);
    return prisma.tournamentAuction.update({ where: { id: auction.id }, data: { status } });
  }
}
