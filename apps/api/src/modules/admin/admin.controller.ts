import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { USER_ROLES, adminTournamentModerationSchema } from '@sports-ghuru/shared';
import { prisma } from '../../utils/prisma.js';
import { AuthenticatedRequest, invalidateAuthCache } from '../../middleware/auth.js';
import { recordAuditLog } from '../../utils/audit.js';

const userStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED', 'PENDING_VERIFICATION']),
});

const userRoleSchema = z.object({
  role: z.enum(Object.values(USER_ROLES) as [string, ...string[]]),
});

const ADMIN_ONLY_ROLES = new Set(['SUPER_ADMIN', 'SPORTS_ADMIN']);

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
          isOrganiserVerified: true,
          isScorerVerified: true,
          phoneVerifiedAt: true,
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

  async updateUserStatus(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { status } = userStatusSchema.parse(req.body);

      // A SPORTS_ADMIN must not be able to suspend a SUPER_ADMIN account.
      const target = await prisma.user.findUnique({ where: { id }, select: { role: true } });
      if (!target) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
      }
      if (ADMIN_ONLY_ROLES.has(target.role) && req.user?.role !== 'SUPER_ADMIN') {
        return res.status(403).json({
          success: false,
          error: { code: 'FORBIDDEN', message: 'Only a super admin can change an administrator account.' },
        });
      }
      if (id === req.user?.userId && status !== 'ACTIVE') {
        return res.status(400).json({
          success: false,
          error: { code: 'INVALID_REQUEST', message: 'You cannot suspend your own account.' },
        });
      }

      const updated = await prisma.user.update({
        where: { id },
        data: { status },
        select: { id: true, fullName: true, status: true },
      });

      // Apply the change to live sessions immediately instead of waiting for
      // the account cache to expire.
      invalidateAuthCache(id);

      res.json({
        success: true,
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }

  async updateUserRole(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { role } = userRoleSchema.parse(req.body);

      // Privilege escalation guard: only a SUPER_ADMIN may grant or revoke
      // administrator roles. Previously a SPORTS_ADMIN could promote anyone
      // (including themselves) to SUPER_ADMIN through this endpoint.
      if (ADMIN_ONLY_ROLES.has(role) && req.user?.role !== 'SUPER_ADMIN') {
        return res.status(403).json({
          success: false,
          error: { code: 'FORBIDDEN', message: 'Only a super admin can assign administrator roles.' },
        });
      }
      if (id === req.user?.userId && role !== req.user?.role) {
        return res.status(400).json({
          success: false,
          error: { code: 'INVALID_REQUEST', message: 'You cannot change your own role.' },
        });
      }

      const updated = await prisma.user.update({
        where: { id },
        data: { role },
        select: { id: true, fullName: true, role: true },
      });

      invalidateAuthCache(id);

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

  // --- ATHLETES & VERIFICATION GOVERNANCE ---
  async getAthletes(req: Request, res: Response, next: NextFunction) {
    try {
      const athletes = await prisma.athleteProfile.findMany({
        include: {
          sportProfiles: true,
          claims: { orderBy: { createdAt: 'desc' } },
        },
        orderBy: { updatedAt: 'desc' },
      });

      const formatted = athletes.map((a) => ({
        ...a,
        interestedSports: (() => {
          try {
            return JSON.parse(a.interestedSportsJson || '[]');
          } catch {
            return [];
          }
        })(),
      }));

      res.json({ success: true, data: formatted });
    } catch (err) {
      next(err);
    }
  }

  async verifyAthlete(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { identityVerified, statsVerified, isVerified } = req.body;

      const data: any = {};
      if (identityVerified !== undefined) data.identityVerified = Boolean(identityVerified);
      if (statsVerified !== undefined) data.statsVerified = Boolean(statsVerified);
      if (isVerified !== undefined) data.isVerified = Boolean(isVerified);
      else if (identityVerified !== undefined || statsVerified !== undefined) {
        data.isVerified = Boolean(identityVerified ?? true);
      }

      const updated = await prisma.athleteProfile.update({
        where: { id },
        data,
      });

      const authUser = (req as any).user;
      if (authUser?.userId) {
        await prisma.auditLog.create({
          data: {
            userId: authUser.userId,
            action: 'ATHLETE_VERIFICATION_UPDATED',
            resourceType: 'AthleteProfile',
            resourceId: id,
            detailsJson: JSON.stringify(data),
          },
        });
      }

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async toggleAthleteVisibility(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { isPublic, careerStatus } = req.body;
      const data: any = {};
      if (isPublic !== undefined) data.isPublic = Boolean(isPublic);
      if (careerStatus !== undefined) data.careerStatus = careerStatus;

      const updated = await prisma.athleteProfile.update({
        where: { id },
        data,
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async getAthleteClaims(req: Request, res: Response, next: NextFunction) {
    try {
      const claims = await prisma.athleteClaimOrReport.findMany({
        include: {
          athleteProfile: {
            select: { id: true, displayName: true, athleteCode: true, shareSlug: true, city: true, playerRegion: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      });
      res.json({ success: true, data: claims });
    } catch (err) {
      next(err);
    }
  }

  async resolveAthleteClaim(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { status, adminNote } = req.body;

      const claim = await prisma.athleteClaimOrReport.update({
        where: { id },
        data: {
          status: status || 'RESOLVED',
          reviewNotes: adminNote || null,
        },
      });

      if (status === 'APPROVED' && claim.requestType === 'VERIFICATION_REQUEST') {
        await prisma.athleteProfile.update({
          where: { id: claim.athleteProfileId },
          data: { identityVerified: true, isVerified: true, claimStatus: 'VERIFIED' },
        });
      }

      res.json({ success: true, data: claim });
    } catch (err) {
      next(err);
    }
  }

  // --- COACHES MANAGEMENT ---
  async getCoaches(req: Request, res: Response, next: NextFunction) {
    try {
      const coaches = await prisma.coachProfile.findMany({
        include: { user: { select: { id: true, fullName: true, email: true, phone: true, status: true } } },
        orderBy: { createdAt: 'desc' },
      });
      res.json({
        success: true,
        data: coaches.map((c) => ({
          ...c,
          qualifications: (() => {
            try {
              return JSON.parse(c.qualificationsJson || '[]');
            } catch {
              return [];
            }
          })(),
        })),
      });
    } catch (err) {
      next(err);
    }
  }

  async verifyCoach(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { isVerified } = req.body;
      const updated = await prisma.coachProfile.update({
        where: { id },
        data: { isVerified: Boolean(isVerified) },
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  // --- TOURNAMENTS & ORGANISERS MANAGEMENT ---
  async getTournaments(req: Request, res: Response, next: NextFunction) {
    try {
      const tournaments = await prisma.tournament.findMany({
        include: { _count: { select: { registrations: true } } },
        orderBy: { createdAt: 'desc' },
      });
      res.json({
        success: true,
        data: tournaments.map((t) => ({
          ...t,
          categories: (() => {
            try {
              return JSON.parse(t.categoriesJson || '[]');
            } catch {
              return [];
            }
          })(),
        })),
      });
    } catch (err) {
      next(err);
    }
  }

  async updateTournamentStatus(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { status } = req.body;
      const updated = await prisma.tournament.update({
        where: { id },
        data: { status },
      });
      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'ADMIN_TOURNAMENT_STATUS_UPDATED',
        resourceType: 'Tournament',
        resourceId: id,
        details: { status },
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async moderateTournament(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const parsed = adminTournamentModerationSchema.parse(req.body);
      const updated = await prisma.tournament.update({
        where: { id },
        data: {
          ...(parsed.status !== undefined ? { status: parsed.status } : {}),
          ...(parsed.isFeatured !== undefined ? { isFeatured: parsed.isFeatured } : {}),
          ...(parsed.featuredOrder !== undefined ? { featuredOrder: parsed.featuredOrder } : {}),
          ...(parsed.isHidden !== undefined ? { isHidden: parsed.isHidden } : {}),
          ...(parsed.suspendedReason !== undefined ? { suspendedReason: parsed.suspendedReason } : {}),
        },
      });
      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'ADMIN_TOURNAMENT_MODERATED',
        resourceType: 'Tournament',
        resourceId: id,
        details: parsed,
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async verifyUserRoles(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { isOrganiserVerified, isScorerVerified } = z
        .object({
          isOrganiserVerified: z.boolean().optional(),
          isScorerVerified: z.boolean().optional(),
        })
        .parse(req.body);

      const updated = await prisma.user.update({
        where: { id },
        data: {
          ...(isOrganiserVerified !== undefined ? { isOrganiserVerified } : {}),
          ...(isScorerVerified !== undefined ? { isScorerVerified } : {}),
        },
        select: {
          id: true,
          fullName: true,
          role: true,
          isOrganiserVerified: true,
          isScorerVerified: true,
          phoneVerifiedAt: true,
        },
      });

      if (isOrganiserVerified !== undefined) {
        await prisma.tournament.updateMany({
          where: { organizerId: id },
          data: { creatorVerifiedSnapshot: isOrganiserVerified },
        });
      }
      if (isScorerVerified !== undefined) {
        await prisma.tournamentScorer.updateMany({
          where: { userId: id },
          data: { isVerifiedScorer: isScorerVerified },
        });
      }

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'ADMIN_USER_VERIFICATION_UPDATED',
        resourceType: 'User',
        resourceId: id,
        details: { isOrganiserVerified, isScorerVerified },
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async getTournamentMedia(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const statusFilter = req.query.status ? String(req.query.status) : undefined;
      const items = await prisma.tournamentMedia.findMany({
        where: statusFilter ? { moderationStatus: statusFilter } : undefined,
        orderBy: { createdAt: 'desc' },
        take: 120,
      });
      const tourIds = Array.from(new Set(items.map((m) => m.tournamentId)));
      const tournaments = tourIds.length
        ? await prisma.tournament.findMany({
            where: { id: { in: tourIds } },
            select: { id: true, title: true, slug: true, sport: true },
          })
        : [];
      const tMap = new Map(tournaments.map((t) => [t.id, t]));
      res.json({
        success: true,
        data: items.map((m) => ({
          ...m,
          tournament: tMap.get(m.tournamentId) || null,
        })),
      });
    } catch (err) {
      next(err);
    }
  }

  async deleteTournament(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      await prisma.$transaction([
        prisma.tournamentMedia.deleteMany({ where: { tournamentId: id } }),
        prisma.tournamentScorer.deleteMany({ where: { tournamentId: id } }),
        prisma.tournamentRule.deleteMany({ where: { tournamentId: id } }),
        prisma.tournamentStanding.deleteMany({ where: { tournamentId: id } }),
        prisma.tournamentFixture.deleteMany({ where: { tournamentId: id } }),
        prisma.tournamentTeam.deleteMany({ where: { tournamentId: id } }),
        prisma.tournamentStage.deleteMany({ where: { tournamentId: id } }),
        prisma.tournamentOfficial.deleteMany({ where: { tournamentId: id } }),
        prisma.tournamentVenue.deleteMany({ where: { tournamentId: id } }),
        prisma.tournamentRegistration.deleteMany({ where: { tournamentId: id } }),
        prisma.tournament.delete({ where: { id } }),
      ]);
      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'ADMIN_TOURNAMENT_DELETED',
        resourceType: 'Tournament',
        resourceId: id,
      });
      res.json({ success: true, message: 'Tournament deleted permanently' });
    } catch (err) {
      next(err);
    }
  }

  async getTrialBookings(_req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const trials = await prisma.trialRequest.findMany({
        include: {
          academy: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 150,
      });
      res.json({ success: true, data: trials });
    } catch (err) {
      next(err);
    }
  }

  async archiveTrialBooking(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const updated = await prisma.trialRequest.update({
        where: { id },
        data: { status: 'CANCELLED', cancellationReason: 'Archived by administrator' },
      });
      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'ADMIN_TRIAL_ARCHIVED',
        resourceType: 'TrialRequest',
        resourceId: id,
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async deleteTrialBooking(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      await prisma.$transaction([
        prisma.trialAudit.deleteMany({ where: { trialRequestId: id } }),
        prisma.trialRequest.delete({ where: { id } }),
      ]);
      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'ADMIN_TRIAL_DELETED',
        resourceType: 'TrialRequest',
        resourceId: id,
      });
      res.json({ success: true, message: 'Trial booking deleted permanently' });
    } catch (err) {
      next(err);
    }
  }
}

