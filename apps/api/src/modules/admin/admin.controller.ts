import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../utils/prisma.js';
import { AuthenticatedRequest } from '../../middleware/auth.js';

export class AdminController {
  async getDashboardStats(req: Request, res: Response, next: NextFunction) {
    try {
      const [
        totalUsers,
        totalAcademies,
        approvedAcademies,
        pendingAcademies,
        totalTrials,
        completedTrials,
        enrolledTrials,
        totalTournaments,
      ] = await Promise.all([
        prisma.user.count(),
        prisma.academy.count(),
        prisma.academy.count({ where: { verificationStatus: 'APPROVED' } }),
        prisma.academy.count({ where: { verificationStatus: { in: ['SUBMITTED', 'UNDER_REVIEW'] } } }),
        prisma.trialRequest.count(),
        prisma.trialRequest.count({ where: { status: { in: ['COMPLETED', 'ENROLLED', 'NOT_ENROLLED'] } } }),
        prisma.trialRequest.count({ where: { status: 'ENROLLED' } }),
        prisma.tournament.count(),
      ]);

      // Calculate approximate MRR from active subscriptions
      const activeSubs = await prisma.academySubscription.findMany({
        where: { status: 'ACTIVE' },
        include: { plan: true },
      });

      const mrr = activeSubs.reduce((acc, sub) => acc + (sub.plan?.priceInr || 0), 0);

      res.json({
        success: true,
        data: {
          totalUsers,
          totalAcademies,
          approvedAcademies,
          pendingAcademies,
          totalTrials,
          completedTrials,
          enrolledTrials,
          totalTournaments,
          mrr,
          trialConversionRate: completedTrials > 0 ? Math.round((enrolledTrials / completedTrials) * 100) : 0,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async getPendingAcademies(req: Request, res: Response, next: NextFunction) {
    try {
      const academies = await prisma.academy.findMany({
        where: {
          verificationStatus: { in: ['SUBMITTED', 'UNDER_REVIEW', 'CHANGES_REQUIRED', 'REJECTED'] },
        },
        include: {
          owner: {
            select: { id: true, fullName: true, email: true, phone: true },
          },
          locations: true,
        },
        orderBy: { updatedAt: 'desc' },
      });

      const formatted = academies.map((ac) => ({
        ...ac,
        sports: JSON.parse(ac.sportsJson || '[]'),
        ageGroups: JSON.parse(ac.ageGroupsJson || '[]'),
        facilities: JSON.parse(ac.facilitiesJson || '[]'),
      }));

      res.json({
        success: true,
        data: formatted,
      });
    } catch (err) {
      next(err);
    }
  }

  async verifyAcademy(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const academy = await prisma.academy.update({
        where: { id },
        data: {
          verificationStatus: 'APPROVED',
          verifiedAt: new Date(),
          rejectionReason: null,
        },
      });

      await prisma.auditLog.create({
        data: {
          userId: req.user?.userId,
          action: 'ACADEMY_VERIFIED',
          resourceType: 'Academy',
          resourceId: id,
          detailsJson: JSON.stringify({ verifiedBy: req.user?.fullName }),
        },
      });

      res.json({
        success: true,
        data: academy,
        message: 'Academy listing approved and published to public directory',
      });
    } catch (err) {
      next(err);
    }
  }

  async rejectAcademy(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { reason } = req.body;

      if (!reason) {
        return res.status(400).json({ success: false, error: { code: 'REASON_REQUIRED', message: 'Rejection reason is required' } });
      }

      const academy = await prisma.academy.update({
        where: { id },
        data: {
          verificationStatus: 'REJECTED',
          rejectionReason: reason,
        },
      });

      await prisma.auditLog.create({
        data: {
          userId: req.user?.userId,
          action: 'ACADEMY_REJECTED',
          resourceType: 'Academy',
          resourceId: id,
          detailsJson: JSON.stringify({ reason }),
        },
      });

      res.json({
        success: true,
        data: academy,
        message: 'Academy registration rejected with feedback provided',
      });
    } catch (err) {
      next(err);
    }
  }

  async requestAcademyChanges(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { instructions } = req.body;

      const academy = await prisma.academy.update({
        where: { id },
        data: {
          verificationStatus: 'CHANGES_REQUIRED',
          rejectionReason: instructions,
        },
      });

      res.json({
        success: true,
        data: academy,
        message: 'Changes requested from academy owner',
      });
    } catch (err) {
      next(err);
    }
  }

  async getUsers(req: Request, res: Response, next: NextFunction) {
    try {
      const users = await prisma.user.findMany({
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          role: true,
          status: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      });

      res.json({
        success: true,
        data: users,
      });
    } catch (err) {
      next(err);
    }
  }

  async updateUserStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { status } = req.body;

      const updated = await prisma.user.update({
        where: { id },
        data: { status },
        select: { id: true, fullName: true, status: true },
      });

      res.json({
        success: true,
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }

  async updateUserRole(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { role } = req.body;

      const updated = await prisma.user.update({
        where: { id },
        data: { role },
        select: { id: true, fullName: true, role: true },
      });

      res.json({
        success: true,
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }

  // --- ACADEMIES MANAGEMENT ---
  async getAllAcademies(req: Request, res: Response, next: NextFunction) {
    try {
      const academies = await prisma.academy.findMany({
        include: {
          owner: { select: { fullName: true, email: true, phone: true } },
          locations: true,
        },
        orderBy: { createdAt: 'desc' },
      });

      const formatted = academies.map((ac) => ({
        ...ac,
        sports: JSON.parse(ac.sportsJson || '[]'),
        ageGroups: JSON.parse(ac.ageGroupsJson || '[]'),
        facilities: JSON.parse(ac.facilitiesJson || '[]'),
      }));

      res.json({
        success: true,
        data: formatted,
      });
    } catch (err) {
      next(err);
    }
  }

  async toggleFeaturedAcademy(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { isFeatured } = req.body;

      const updated = await prisma.academy.update({
        where: { id },
        data: { isFeatured: Boolean(isFeatured) },
      });

      res.json({
        success: true,
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }

  // --- NEWS MANAGEMENT ---
  async getNews(req: Request, res: Response, next: NextFunction) {
    try {
      const news = await prisma.newsArticle.findMany({
        orderBy: { publishedAt: 'desc' },
      });
      res.json({
        success: true,
        data: news.map((n) => ({ ...n, tags: JSON.parse(n.tagsJson || '[]') })),
      });
    } catch (err) {
      next(err);
    }
  }

  async createNews(req: Request, res: Response, next: NextFunction) {
    try {
      const { title, sport, category, summary, content, authorName, imageUrl, isBreaking, isTrending, tags } = req.body;
      const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '') + '-' + Date.now().toString().slice(-4);

      const article = await prisma.newsArticle.create({
        data: {
          slug,
          title,
          sport: sport || 'Cricket',
          category: category || 'GENERAL',
          summary,
          content,
          authorName: authorName || 'Sports Ghuru Desk',
          imageUrl: imageUrl || 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=1200&q=80',
          isBreaking: Boolean(isBreaking),
          isTrending: Boolean(isTrending),
          tagsJson: JSON.stringify(tags || []),
          readTimeMinutes: Math.max(1, Math.ceil((content || '').split(' ').length / 200)),
        },
      });

      res.status(201).json({
        success: true,
        data: article,
      });
    } catch (err) {
      next(err);
    }
  }

  async updateNews(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { title, sport, category, summary, content, authorName, imageUrl, isBreaking, isTrending, tags } = req.body;

      const data: any = {};
      if (title !== undefined) data.title = title;
      if (sport !== undefined) data.sport = sport;
      if (category !== undefined) data.category = category;
      if (summary !== undefined) data.summary = summary;
      if (content !== undefined) {
        data.content = content;
        data.readTimeMinutes = Math.max(1, Math.ceil(content.split(' ').length / 200));
      }
      if (authorName !== undefined) data.authorName = authorName;
      if (imageUrl !== undefined) data.imageUrl = imageUrl;
      if (isBreaking !== undefined) data.isBreaking = Boolean(isBreaking);
      if (isTrending !== undefined) data.isTrending = Boolean(isTrending);
      if (tags !== undefined) data.tagsJson = JSON.stringify(tags);

      const updated = await prisma.newsArticle.update({
        where: { id },
        data,
      });

      res.json({
        success: true,
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }

  async deleteNews(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      await prisma.newsArticle.delete({ where: { id } });
      res.json({
        success: true,
        message: 'News article deleted successfully',
      });
    } catch (err) {
      next(err);
    }
  }

  // --- EVENTS & COMPETITIONS MANAGEMENT ---
  async getEvents(req: Request, res: Response, next: NextFunction) {
    try {
      const events = await prisma.sportsEvent.findMany({
        orderBy: { startDate: 'asc' },
      });
      res.json({
        success: true,
        data: events,
      });
    } catch (err) {
      next(err);
    }
  }

  async createEvent(req: Request, res: Response, next: NextFunction) {
    try {
      const { title, sport, eventType, description, venue, city, startDate, endDate, prizePool, entryFee, bannerUrl, ageCategory, organizer } = req.body;
      const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '') + '-' + Date.now().toString().slice(-4);

      const event = await prisma.sportsEvent.create({
        data: {
          slug,
          title,
          sport: sport || 'Cricket',
          eventType: eventType || 'TOURNAMENT',
          description: description || '',
          venue: venue || 'Chennai',
          city: city || 'Chennai',
          startDate: typeof startDate === 'string' ? startDate : new Date().toISOString().split('T')[0],
          endDate: typeof endDate === 'string' ? endDate : new Date(Date.now() + 86400000).toISOString().split('T')[0],
          organizer: organizer || 'Sports Ghuru Events Desk',
          entryFeeInr: entryFee ? Number(entryFee) : 0,
          prizePoolInr: prizePool ? parseInt(String(prizePool).replace(/[^0-9]/g, '') || '0', 10) : 0,
          eligibility: ageCategory || 'Open to all categories',
          imageUrl: bannerUrl || 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80',
          status: 'UPCOMING',
        },
      });

      res.status(201).json({
        success: true,
        data: event,
      });
    } catch (err) {
      next(err);
    }
  }

  async updateEvent(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { title, sport, eventType, description, venue, city, startDate, endDate, prizePool, entryFee, bannerUrl, ageCategory, status } = req.body;

      const data: any = {};
      if (title !== undefined) data.title = title;
      if (sport !== undefined) data.sport = sport;
      if (eventType !== undefined) data.eventType = eventType;
      if (description !== undefined) data.description = description;
      if (venue !== undefined) data.venue = venue;
      if (city !== undefined) data.city = city;
      if (startDate !== undefined) data.startDate = String(startDate);
      if (endDate !== undefined) data.endDate = String(endDate);
      if (prizePool !== undefined) data.prizePoolInr = parseInt(String(prizePool).replace(/[^0-9]/g, '') || '0', 10);
      if (entryFee !== undefined) data.entryFeeInr = Number(entryFee);
      if (bannerUrl !== undefined) data.imageUrl = bannerUrl;
      if (ageCategory !== undefined) data.eligibility = ageCategory;
      if (status !== undefined) data.status = status;

      const updated = await prisma.sportsEvent.update({
        where: { id },
        data,
      });

      res.json({
        success: true,
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }

  async deleteEvent(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      await prisma.sportsEvent.delete({ where: { id } });
      res.json({
        success: true,
        message: 'Event deleted successfully',
      });
    } catch (err) {
      next(err);
    }
  }

  // --- LIVE SCORES MANAGEMENT ---
  async getMatches(req: Request, res: Response, next: NextFunction) {
    try {
      const matches = await prisma.liveMatch.findMany({
        orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
      });
      res.json({
        success: true,
        data: matches,
      });
    } catch (err) {
      next(err);
    }
  }

  async createMatch(req: Request, res: Response, next: NextFunction) {
    try {
      const { sport, tournamentName, team1Name, team1Score, team2Name, team2Score, status, statusDetail, venue, matchTime } = req.body;

      const match = await prisma.liveMatch.create({
        data: {
          sport: sport || 'Cricket',
          tournamentName: tournamentName || 'Match',
          team1Name,
          team1Score: team1Score || '',
          team2Name,
          team2Score: team2Score || '',
          status: status || 'LIVE',
          statusDetail: statusDetail || 'Match in progress',
          venue: venue || 'Chennai',
          matchTime: matchTime || 'Today, 07:30 PM',
          isFeatured: true,
        },
      });

      res.status(201).json({
        success: true,
        data: match,
      });
    } catch (err) {
      next(err);
    }
  }

  async updateMatch(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { team1Score, team2Score, status, statusDetail, team1Name, team2Name, tournamentName, venue, matchTime } = req.body;

      const data: any = {};
      if (team1Score !== undefined) data.team1Score = team1Score;
      if (team2Score !== undefined) data.team2Score = team2Score;
      if (status !== undefined) data.status = status;
      if (statusDetail !== undefined) data.statusDetail = statusDetail;
      if (team1Name !== undefined) data.team1Name = team1Name;
      if (team2Name !== undefined) data.team2Name = team2Name;
      if (tournamentName !== undefined) data.tournamentName = tournamentName;
      if (venue !== undefined) data.venue = venue;
      if (matchTime !== undefined) data.matchTime = matchTime;

      const updated = await prisma.liveMatch.update({
        where: { id },
        data,
      });

      res.json({
        success: true,
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }

  async deleteMatch(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      await prisma.liveMatch.delete({ where: { id } });
      res.json({
        success: true,
        message: 'Match removed successfully',
      });
    } catch (err) {
      next(err);
    }
  }
}

