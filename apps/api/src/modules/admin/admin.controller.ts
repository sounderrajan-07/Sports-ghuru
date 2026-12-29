import os from 'node:os';
import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { USER_ROLES, adminTournamentModerationSchema } from '@sports-ghuru/shared';
import { prisma } from '../../utils/prisma.js';
import { AuthenticatedRequest, invalidateAuthCache } from '../../middleware/auth.js';
import { recordAuditLog, createNotification } from '../../utils/audit.js';
import { publishDueScheduledArticles } from '../news/news.controller.js';
import { ensureCurationDefaults } from '../curation/curation.service.js';
import { getAllSettingsMap, DEFAULT_PLATFORM_SETTINGS } from '../settings/settings.service.js';
import { getAiLogoConfig } from '../ai-studio/ai-studio.service.js';

const userStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED', 'PENDING_VERIFICATION']),
});

const userRoleSchema = z.object({
  role: z.enum(Object.values(USER_ROLES) as [string, ...string[]]),
});

const ADMIN_ONLY_ROLES = new Set(['SUPER_ADMIN', 'SPORTS_ADMIN']);

function formatAdminArticle(n: any) {
  const safeParse = (s?: string | null, fallback: any = []) => {
    try { return s ? JSON.parse(s) : fallback; } catch { return fallback; }
  };
  return {
    ...n,
    tags: safeParse(n.tagsJson, []),
    sportTags: safeParse(n.sportTagsJson, []),
    areaTags: safeParse(n.areaTagsJson, []),
    coverCrop: safeParse(n.coverCropJson, null),
  };
}

async function saveArticleRevision(article: any, user?: { userId?: string; fullName?: string }, note?: string) {
  const lastRev = await prisma.newsRevision.findFirst({
    where: { articleId: article.id },
    orderBy: { versionNumber: 'desc' },
    select: { versionNumber: true },
  });
  const nextVer = (lastRev?.versionNumber || 0) + 1;
  await prisma.newsRevision.create({
    data: {
      articleId: article.id,
      versionNumber: nextVer,
      title: article.title,
      subtitle: article.subtitle,
      summary: article.summary,
      content: article.content,
      category: article.category,
      sport: article.sport,
      status: article.status,
      snapshotJson: JSON.stringify(article),
      editedByUserId: user?.userId || null,
      editedByName: user?.fullName || article.authorName || 'Editorial Desk',
      note: note || `Revision v${nextVer}`,
    },
  });
}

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

  async getCommandCenter(req: Request, res: Response, next: NextFunction) {
    try {
      const now = new Date();
      const istOffsetMs = 5.5 * 60 * 60 * 1000;
      const istNow = new Date(now.getTime() + istOffsetMs);
      const istDateStr = istNow.toISOString().slice(0, 10);
      const todayStart = new Date(new Date(`${istDateStr}T00:00:00.000Z`).getTime() - istOffsetMs);
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      const dbStart = Date.now();
      await prisma.$queryRaw`SELECT 1`;
      const dbLatencyMs = Date.now() - dbStart;

      const [
        pendingAcademies,
        approvedAcademies,
        totalAcademies,
        pendingAthleteClaims,
        pendingCoaches,
        pendingOfficials,
        pendingScorers,
        openContentReports,
        openMatchReports,
        unverifiedMatches,
        staleTrials24h,
        liveMatchesList,
        allMatchesCount,
        tournamentsCount,
        tournamentsToday,
        eventsCount,
        newsCount,
        newsViewsAgg,
        totalUsers,
        newRegistrationsToday,
        newRegistrationsWeek,
        totalAthletes,
        totalCoaches,
        totalTrials,
        recentAudit,
      ] = await Promise.all([
        prisma.academy.count({ where: { verificationStatus: { in: ['SUBMITTED', 'UNDER_REVIEW'] } } }),
        prisma.academy.count({ where: { verificationStatus: 'APPROVED' } }),
        prisma.academy.count(),
        prisma.athleteClaimOrReport.count({ where: { status: 'PENDING' } }),
        prisma.coachProfile.count({ where: { OR: [{ isVerified: false }, { verificationStatus: { in: ['PENDING', 'INFO_REQUESTED'] } }] } }),
        prisma.officialProfile.count({ where: { OR: [{ isVerified: false }, { verificationStatus: { in: ['PENDING', 'INFO_REQUESTED'] } }] } }),
        prisma.scorerListing.count({ where: { OR: [{ isVerified: false }, { verificationStatus: { in: ['PENDING', 'INFO_REQUESTED'] } }] } }),
        prisma.contentReport.count({ where: { status: 'OPEN' } }),
        prisma.matchReport.count({ where: { status: { in: ['OPEN', 'UNDER_REVIEW'] } } }),
        prisma.scoringMatch.count({ where: { isVerified: false } }),
        prisma.trialRequest.count({ where: { status: 'PENDING', createdAt: { lt: twentyFourHoursAgo } } }),
        prisma.scoringMatch.findMany({
          where: { status: 'LIVE' },
          orderBy: { updatedAt: 'desc' },
          take: 6,
          select: {
            id: true,
            sport: true,
            title: true,
            team1Name: true,
            team1ScoreDisplay: true,
            team2Name: true,
            team2ScoreDisplay: true,
            venue: true,
          },
        }),
        prisma.liveMatch.count(),
        prisma.tournament.count(),
        prisma.tournament.count({ where: { status: 'ONGOING' } }),
        prisma.sportsEvent.count(),
        prisma.newsArticle.count(),
        prisma.newsArticle.aggregate({ _sum: { viewsCount: true } }),
        prisma.user.count(),
        prisma.user.count({ where: { createdAt: { gte: todayStart } } }),
        prisma.user.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
        prisma.athleteProfile.count(),
        prisma.coachProfile.count(),
        prisma.trialRequest.count(),
        prisma.auditLog.findMany({
          orderBy: { createdAt: 'desc' },
          take: 12,
          include: { user: { select: { fullName: true, role: true } } },
        }),
      ]);

      res.json({
        success: true,
        data: {
          actionRequired: {
            pendingAcademies,
            pendingAthleteClaims,
            pendingCoaches,
            pendingOfficials,
            pendingScorers,
            openContentReports,
            openMatchReports,
            unverifiedMatches,
            staleTrials24h,
            totalActionItems:
              pendingAcademies +
              pendingAthleteClaims +
              pendingCoaches +
              pendingOfficials +
              pendingScorers +
              openContentReports +
              openMatchReports +
              unverifiedMatches +
              staleTrials24h,
          },
          livePulse: {
            liveMatchesCount: liveMatchesList.length,
            liveMatches: liveMatchesList,
            tournamentsToday,
            newRegistrationsToday,
            newRegistrationsWeek,
            articleViewsTotal: newsViewsAgg._sum.viewsCount ?? 0,
          },
          kpis: {
            newsCount,
            allMatchesCount,
            liveMatchesCount: liveMatchesList.length,
            eventsCount,
            approvedAcademies,
            pendingAcademies,
            totalAcademies,
            totalUsers,
            totalAthletes,
            totalCoaches,
            tournamentsCount,
            totalTrials,
          },
          recentAudit,
          systemHealth: {
            api: 'UP',
            database: 'UP',
            dbLatencyMs,
            uptimeSec: Math.floor(process.uptime()),
          },
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async globalSearch(req: Request, res: Response, next: NextFunction) {
    try {
      const q = String(req.query.q || '').trim();
      if (q.length < 2) {
        return res.json({
          success: true,
          data: { users: [], tournaments: [], articles: [], academies: [] },
        });
      }

      const [users, tournaments, articles, academies] = await Promise.all([
        prisma.user.findMany({
          where: {
            OR: [
              { fullName: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
            ],
          },
          select: { id: true, fullName: true, email: true, role: true, status: true },
          take: 5,
        }),
        prisma.tournament.findMany({
          where: {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { sport: { contains: q, mode: 'insensitive' } },
              { city: { contains: q, mode: 'insensitive' } },
            ],
          },
          select: { id: true, title: true, slug: true, sport: true, status: true },
          take: 5,
        }),
        prisma.newsArticle.findMany({
          where: {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { sport: { contains: q, mode: 'insensitive' } },
              { category: { contains: q, mode: 'insensitive' } },
            ],
          },
          select: { id: true, title: true, slug: true, sport: true, category: true },
          take: 5,
        }),
        prisma.academy.findMany({
          where: {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { sportsJson: { contains: q, mode: 'insensitive' } },
            ],
          },
          select: { id: true, name: true, slug: true, verificationStatus: true },
          take: 5,
        }),
      ]);

      res.json({
        success: true,
        data: { users, tournaments, articles, academies },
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

      if (academy.ownerId) {
        await createNotification({
          userId: academy.ownerId,
          type: 'VERIFICATION',
          title: 'Academy Verified & Published',
          message: `${academy.name} has been approved and is now live in the Sports Ghuru directory.`,
          linkUrl: `/academies/${academy.slug}`,
        });
      }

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

      if (academy.ownerId) {
        await createNotification({
          userId: academy.ownerId,
          type: 'VERIFICATION',
          title: 'Academy Verification Rejected',
          message: `${academy.name} was rejected. Reason: ${reason}`,
          linkUrl: '/academy-portal',
        });
      }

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

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'ACADEMY_CHANGES_REQUESTED',
        resourceType: 'Academy',
        resourceId: id,
        details: { instructions },
      });

      if (academy.ownerId) {
        await createNotification({
          userId: academy.ownerId,
          type: 'VERIFICATION',
          title: 'More Information Required for Academy',
          message: `${academy.name}: ${instructions || 'Please update your academy documents and resubmit.'}`,
          linkUrl: '/academy-portal',
        });
      }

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

  // --- ARTICLES / NEWS CMS MANAGEMENT ---

  async getArticleLinkOptions(_req: Request, res: Response, next: NextFunction) {
    try {
      const [matches, tournaments, athletes, academies] = await Promise.all([
        prisma.scoringMatch.findMany({ orderBy: { updatedAt: 'desc' }, take: 25, select: { id: true, title: true, sport: true, status: true } }),
        prisma.tournament.findMany({ orderBy: { createdAt: 'desc' }, take: 25, select: { id: true, title: true, sport: true, status: true } }),
        prisma.athleteProfile.findMany({ orderBy: { updatedAt: 'desc' }, take: 25, select: { id: true, displayName: true, shareSlug: true } }),
        prisma.academy.findMany({ where: { verificationStatus: 'APPROVED' }, orderBy: { createdAt: 'desc' }, take: 25, select: { id: true, name: true, slug: true } }),
      ]);
      res.json({ success: true, data: { matches, tournaments, athletes, academies } });
    } catch (err) {
      next(err);
    }
  }

  async getNews(req: Request, res: Response, next: NextFunction) {
    try {
      await publishDueScheduledArticles();
      const search = String(req.query.search || '').trim();
      const status = String(req.query.status || '').trim();
      const category = String(req.query.category || '').trim();
      const sport = String(req.query.sport || '').trim();
      const author = String(req.query.author || '').trim();
      const dateFrom = String(req.query.dateFrom || '').trim();
      const dateTo = String(req.query.dateTo || '').trim();
      const sort = String(req.query.sort || 'newest').trim();

      const where: any = {};
      if (status && status !== 'ALL') where.status = status;
      if (category && category !== 'ALL') where.category = category;
      if (sport && sport !== 'ALL') where.sport = sport;
      if (author) where.authorName = { contains: author, mode: 'insensitive' };
      if (search) {
        where.OR = [
          { title: { contains: search, mode: 'insensitive' } },
          { subtitle: { contains: search, mode: 'insensitive' } },
          { summary: { contains: search, mode: 'insensitive' } },
          { authorName: { contains: search, mode: 'insensitive' } },
        ];
      }
      if (dateFrom || dateTo) {
        where.createdAt = {};
        if (dateFrom) where.createdAt.gte = new Date(dateFrom);
        if (dateTo) where.createdAt.lte = new Date(`${dateTo}T23:59:59.999Z`);
      }

      const orderBy: any =
        sort === 'oldest'
          ? { createdAt: 'asc' }
          : sort === 'views'
          ? { viewsCount: 'desc' }
          : sort === 'title'
          ? { title: 'asc' }
          : { updatedAt: 'desc' };

      const news = await prisma.newsArticle.findMany({
        where,
        orderBy,
        include: { _count: { select: { revisions: true } } },
      });
      res.json({
        success: true,
        data: news.map((n) => formatAdminArticle(n)),
      });
    } catch (err) {
      next(err);
    }
  }

  async createNews(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const {
        title,
        slug: customSlug,
        subtitle,
        titleTa,
        subtitleTa,
        summaryTa,
        contentTa,
        tamilStatus,
        sport,
        category,
        status,
        scheduledAt,
        summary,
        content,
        authorName,
        authorRole,
        sourceAttribution,
        imageUrl,
        coverAlt,
        coverCredit,
        coverCrop,
        isBreaking,
        breakingExpiresAt,
        isFeatured,
        featuredOrder,
        isTrending,
        trendingOverride,
        metaTitle,
        metaDescription,
        ogImageUrl,
        sitemapInclude,
        tags,
        sportTags,
        areaTags,
        linkedMatchId,
        linkedTournamentId,
        linkedAthleteId,
        linkedAcademyId,
      } = req.body;

      if (!title || !String(title).trim()) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Article title is required' } });
      }

      const baseSlug = String(customSlug || title)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');
      const slugExists = await prisma.newsArticle.findUnique({ where: { slug: baseSlug } });
      const slug = slugExists || !baseSlug ? `${baseSlug || 'article'}-${Date.now().toString().slice(-4)}` : baseSlug;

      const resolvedStatus = ['DRAFT', 'IN_REVIEW', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED'].includes(String(status))
        ? String(status)
        : 'DRAFT';

      const article = await prisma.newsArticle.create({
        data: {
          slug,
          title: String(title).trim(),
          subtitle: subtitle ? String(subtitle).trim() : null,
          titleTa: titleTa ? String(titleTa).trim() : null,
          subtitleTa: subtitleTa ? String(subtitleTa).trim() : null,
          summaryTa: summaryTa ? String(summaryTa).trim() : null,
          contentTa: contentTa ? String(contentTa) : null,
          tamilStatus: ['NONE', 'DRAFT', 'APPROVED'].includes(String(tamilStatus)) ? String(tamilStatus) : (titleTa || contentTa ? 'DRAFT' : 'NONE'),
          sport: sport || 'Cricket',
          category: category || 'Match Report',
          status: resolvedStatus,
          scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
          summary: summary || '',
          content: content || '',
          authorName: authorName || 'Sports Ghuru Editorial Desk',
          authorRole: authorRole || 'Senior Sports Correspondent',
          authorUserId: req.user?.userId || null,
          sourceAttribution: sourceAttribution || null,
          imageUrl: imageUrl || 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=1200&q=80',
          coverAlt: coverAlt || null,
          coverCredit: coverCredit || null,
          coverCropJson: coverCrop ? JSON.stringify(coverCrop) : null,
          isBreaking: Boolean(isBreaking),
          breakingExpiresAt: breakingExpiresAt ? new Date(breakingExpiresAt) : null,
          isFeatured: Boolean(isFeatured),
          featuredOrder: Number.isFinite(Number(featuredOrder)) ? Number(featuredOrder) : 0,
          isTrending: Boolean(isTrending),
          trendingOverride: typeof trendingOverride === 'boolean' ? trendingOverride : null,
          metaTitle: metaTitle || null,
          metaDescription: metaDescription || null,
          ogImageUrl: ogImageUrl || null,
          sitemapInclude: sitemapInclude !== false,
          tagsJson: JSON.stringify(Array.isArray(tags) ? tags : []),
          sportTagsJson: JSON.stringify(Array.isArray(sportTags) ? sportTags : []),
          areaTagsJson: JSON.stringify(Array.isArray(areaTags) ? areaTags : []),
          linkedMatchId: linkedMatchId || null,
          linkedTournamentId: linkedTournamentId || null,
          linkedAthleteId: linkedAthleteId || null,
          linkedAcademyId: linkedAcademyId || null,
          readTimeMinutes: Math.max(1, Math.ceil(String(content || '').trim().split(/\s+/).filter(Boolean).length / 200)),
        },
      });

      await saveArticleRevision(article, { userId: req.user?.userId }, 'Initial version');
      await recordAuditLog({
        userId: req.user?.userId,
        action: 'CREATE_ARTICLE',
        resourceType: 'NewsArticle',
        resourceId: article.id,
        details: { title: article.title, status: article.status },
      });

      res.status(201).json({
        success: true,
        data: formatAdminArticle(article),
      });
    } catch (err) {
      next(err);
    }
  }

  async updateNews(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const existing = await prisma.newsArticle.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Article not found' } });
      }

      const {
        title,
        slug,
        subtitle,
        titleTa,
        subtitleTa,
        summaryTa,
        contentTa,
        tamilStatus,
        sport,
        category,
        status,
        scheduledAt,
        summary,
        content,
        authorName,
        authorRole,
        sourceAttribution,
        imageUrl,
        coverAlt,
        coverCredit,
        coverCrop,
        isBreaking,
        breakingExpiresAt,
        isFeatured,
        featuredOrder,
        isTrending,
        trendingOverride,
        metaTitle,
        metaDescription,
        ogImageUrl,
        sitemapInclude,
        tags,
        sportTags,
        areaTags,
        linkedMatchId,
        linkedTournamentId,
        linkedAthleteId,
        linkedAcademyId,
        revisionNote,
        isAutosave,
      } = req.body;

      const data: any = {};
      if (title !== undefined) data.title = String(title).trim();
      let newSlugClean: string | null = null;
      if (slug !== undefined && String(slug).trim()) {
        newSlugClean = String(slug).trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/(^-|-$)+/g, '');
        if (newSlugClean && newSlugClean !== existing.slug) {
          data.slug = newSlugClean;
        }
      }
      if (subtitle !== undefined) data.subtitle = subtitle || null;
      if (titleTa !== undefined) data.titleTa = titleTa || null;
      if (subtitleTa !== undefined) data.subtitleTa = subtitleTa || null;
      if (summaryTa !== undefined) data.summaryTa = summaryTa || null;
      if (contentTa !== undefined) data.contentTa = contentTa || null;
      if (tamilStatus !== undefined && ['NONE', 'DRAFT', 'APPROVED'].includes(String(tamilStatus))) {
        data.tamilStatus = tamilStatus;
      }
      if (sport !== undefined) data.sport = sport;
      if (category !== undefined) data.category = category;
      if (status !== undefined && ['DRAFT', 'IN_REVIEW', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED'].includes(String(status))) {
        data.status = status;
      }
      if (scheduledAt !== undefined) data.scheduledAt = scheduledAt ? new Date(scheduledAt) : null;
      if (summary !== undefined) data.summary = summary;
      if (content !== undefined) {
        data.content = content;
        data.readTimeMinutes = Math.max(1, Math.ceil(String(content).trim().split(/\s+/).filter(Boolean).length / 200));
      }
      if (authorName !== undefined) data.authorName = authorName;
      if (authorRole !== undefined) data.authorRole = authorRole;
      if (sourceAttribution !== undefined) data.sourceAttribution = sourceAttribution || null;
      if (imageUrl !== undefined) data.imageUrl = imageUrl;
      if (coverAlt !== undefined) data.coverAlt = coverAlt || null;
      if (coverCredit !== undefined) data.coverCredit = coverCredit || null;
      if (coverCrop !== undefined) data.coverCropJson = coverCrop ? JSON.stringify(coverCrop) : null;
      if (isBreaking !== undefined) data.isBreaking = Boolean(isBreaking);
      if (breakingExpiresAt !== undefined) data.breakingExpiresAt = breakingExpiresAt ? new Date(breakingExpiresAt) : null;
      if (isFeatured !== undefined) data.isFeatured = Boolean(isFeatured);
      if (featuredOrder !== undefined) data.featuredOrder = Number(featuredOrder) || 0;
      if (isTrending !== undefined) data.isTrending = Boolean(isTrending);
      if (trendingOverride !== undefined) data.trendingOverride = typeof trendingOverride === 'boolean' ? trendingOverride : null;
      if (metaTitle !== undefined) data.metaTitle = metaTitle || null;
      if (metaDescription !== undefined) data.metaDescription = metaDescription || null;
      if (ogImageUrl !== undefined) data.ogImageUrl = ogImageUrl || null;
      if (sitemapInclude !== undefined) data.sitemapInclude = Boolean(sitemapInclude);
      if (tags !== undefined) data.tagsJson = JSON.stringify(Array.isArray(tags) ? tags : []);
      if (sportTags !== undefined) data.sportTagsJson = JSON.stringify(Array.isArray(sportTags) ? sportTags : []);
      if (areaTags !== undefined) data.areaTagsJson = JSON.stringify(Array.isArray(areaTags) ? areaTags : []);
      if (linkedMatchId !== undefined) data.linkedMatchId = linkedMatchId || null;
      if (linkedTournamentId !== undefined) data.linkedTournamentId = linkedTournamentId || null;
      if (linkedAthleteId !== undefined) data.linkedAthleteId = linkedAthleteId || null;
      if (linkedAcademyId !== undefined) data.linkedAcademyId = linkedAcademyId || null;

      const updated = await prisma.newsArticle.update({ where: { id }, data });

      if (newSlugClean && newSlugClean !== existing.slug) {
        await prisma.newsSlugRedirect.upsert({
          where: { oldSlug: existing.slug },
          update: { articleId: id },
          create: { oldSlug: existing.slug, articleId: id },
        });
      }

      if (!isAutosave) {
        await saveArticleRevision(updated, { userId: req.user?.userId }, revisionNote || 'Edited in CMS');
        await recordAuditLog({
          userId: req.user?.userId,
          action: 'UPDATE_ARTICLE',
          resourceType: 'NewsArticle',
          resourceId: id,
          details: { title: updated.title, status: updated.status },
        });
      }

      res.json({
        success: true,
        data: formatAdminArticle(updated),
      });
    } catch (err) {
      next(err);
    }
  }

  async transitionNewsWorkflow(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const targetStatus = String(req.body?.status || '').toUpperCase();
      if (!['DRAFT', 'IN_REVIEW', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED'].includes(targetStatus)) {
        return res.status(400).json({ success: false, error: { code: 'INVALID_STATUS', message: 'Invalid workflow status' } });
      }
      const existing = await prisma.newsArticle.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Article not found' } });
      }

      if (targetStatus === 'SCHEDULED' && !req.body?.scheduledAt && !existing.scheduledAt) {
        return res.status(400).json({ success: false, error: { code: 'MISSING_SCHEDULE_TIME', message: 'Provide scheduledAt (Asia/Kolkata) to schedule article.' } });
      }

      if (targetStatus === 'PUBLISHED' || targetStatus === 'SCHEDULED') {
        const missing: string[] = [];
        if (!existing.title?.trim()) missing.push('title');
        if (!existing.imageUrl?.trim()) missing.push('cover image');
        if (!existing.category?.trim()) missing.push('category');
        if (!existing.content?.trim() && !existing.summary?.trim()) missing.push('body/summary');
        if (missing.length > 0) {
          return res.status(400).json({
            success: false,
            error: { code: 'PUBLISH_CHECKLIST_INCOMPLETE', message: `Complete publish checklist first: missing ${missing.join(', ')}.` },
          });
        }
      }

      const updated = await prisma.newsArticle.update({
        where: { id },
        data: {
          status: targetStatus,
          ...(req.body?.scheduledAt ? { scheduledAt: new Date(req.body.scheduledAt) } : {}),
          ...(targetStatus === 'PUBLISHED' ? { publishedAt: new Date(), reviewedByUserId: req.user?.userId || null, reviewedAt: new Date() } : {}),
        },
      });

      await saveArticleRevision(updated, { userId: req.user?.userId }, `Workflow: ${existing.status} -> ${targetStatus}`);
      await recordAuditLog({
        userId: req.user?.userId,
        action: 'ARTICLE_WORKFLOW',
        resourceType: 'NewsArticle',
        resourceId: id,
        details: { from: existing.status, to: targetStatus },
      });

      res.json({ success: true, data: formatAdminArticle(updated) });
    } catch (err) {
      next(err);
    }
  }

  async approveNewsTamil(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const existing = await prisma.newsArticle.findUnique({ where: { id: req.params.id } });
      if (!existing) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Article not found' } });
      }
      if (!existing.titleTa?.trim() || !existing.contentTa?.trim()) {
        return res.status(400).json({
          success: false,
          error: { code: 'TAMIL_INCOMPLETE', message: 'Tamil headline and body are required before approval.' },
        });
      }
      const updated = await prisma.newsArticle.update({
        where: { id: existing.id },
        data: {
          tamilStatus: 'APPROVED',
          tamilApprovedByUserId: req.user?.userId || null,
          tamilApprovedAt: new Date(),
        },
      });
      await saveArticleRevision(updated, { userId: req.user?.userId }, 'Approved Tamil translation');
      await recordAuditLog({
        userId: req.user?.userId,
        action: 'APPROVE_ARTICLE_TAMIL',
        resourceType: 'NewsArticle',
        resourceId: existing.id,
        details: { titleTa: updated.titleTa },
      });
      res.json({ success: true, data: formatAdminArticle(updated) });
    } catch (err) {
      next(err);
    }
  }

  async updateFeaturedOrder(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const items: Array<{ id: string; isFeatured: boolean; featuredOrder: number }> = Array.isArray(req.body?.items)
        ? req.body.items
        : [];
      for (const item of items) {
        await prisma.newsArticle.update({
          where: { id: item.id },
          data: { isFeatured: Boolean(item.isFeatured), featuredOrder: Number(item.featuredOrder) || 0 },
        });
      }
      await recordAuditLog({
        userId: req.user?.userId,
        action: 'UPDATE_FEATURED_ARTICLES_ORDER',
        resourceType: 'NewsArticle',
        details: { count: items.length },
      });
      res.json({ success: true, message: 'Featured article order updated' });
    } catch (err) {
      next(err);
    }
  }

  async getMediaAssets(_req: Request, res: Response, next: NextFunction) {
    try {
      const assets = await prisma.mediaAsset.findMany({ orderBy: { createdAt: 'desc' }, take: 60 });
      res.json({ success: true, data: assets });
    } catch (err) {
      next(err);
    }
  }

  async createMediaAsset(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const url = String(req.body?.url || '').trim();
      const altText = req.body?.altText ? String(req.body.altText).trim() : null;
      const credit = req.body?.credit ? String(req.body.credit).trim() : null;
      const isHttp = /^https?:\/\/[^\s]+$/i.test(url);
      const dataMatch = url.match(/^data:(image\/(png|jpeg|jpg|webp));base64,(.+)$/i);
      if (!isHttp && !dataMatch) {
        return res.status(400).json({
          success: false,
          error: { code: 'INVALID_MEDIA', message: 'Provide a valid http(s) image URL or PNG/JPEG/WEBP image upload.' },
        });
      }
      const sizeBytes = dataMatch ? Math.floor((dataMatch[3].length * 3) / 4) : Number(req.body?.sizeBytes || 0);
      if (sizeBytes > 2 * 1024 * 1024) {
        return res.status(400).json({
          success: false,
          error: { code: 'MEDIA_TOO_LARGE', message: 'Image size must be 2 MB or less.' },
        });
      }
      const asset = await prisma.mediaAsset.create({
        data: {
          url,
          altText,
          credit,
          mimeType: dataMatch ? dataMatch[1].toLowerCase() : String(req.body?.mimeType || 'image/jpeg'),
          sizeBytes,
          uploadedByUserId: req.user?.userId || null,
        },
      });
      await recordAuditLog({
        userId: req.user?.userId,
        action: 'UPLOAD_MEDIA_ASSET',
        resourceType: 'MediaAsset',
        resourceId: asset.id,
        details: { mimeType: asset.mimeType, sizeBytes: asset.sizeBytes },
      });
      res.status(201).json({ success: true, data: asset });
    } catch (err) {
      next(err);
    }
  }

  async deleteMediaAsset(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      await prisma.mediaAsset.delete({ where: { id: req.params.id } });
      await recordAuditLog({
        userId: req.user?.userId,
        action: 'DELETE_MEDIA_ASSET',
        resourceType: 'MediaAsset',
        resourceId: req.params.id,
      });
      res.json({ success: true, message: 'Media asset deleted' });
    } catch (err) {
      next(err);
    }
  }

  async duplicateNews(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const existing = await prisma.newsArticle.findUnique({ where: { id: req.params.id } });
      if (!existing) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Article not found' } });
      }
      const copy = await prisma.newsArticle.create({
        data: {
          title: `${existing.title} (Copy)`,
          slug: `${existing.slug}-copy-${Date.now().toString().slice(-4)}`,
          subtitle: existing.subtitle,
          summary: existing.summary,
          content: existing.content,
          sport: existing.sport,
          category: existing.category,
          status: 'DRAFT',
          imageUrl: existing.imageUrl,
          coverAlt: existing.coverAlt,
          coverCredit: existing.coverCredit,
          coverCropJson: existing.coverCropJson,
          authorName: existing.authorName,
          authorRole: existing.authorRole,
          authorUserId: req.user?.userId || existing.authorUserId,
          sourceAttribution: existing.sourceAttribution,
          readTimeMinutes: existing.readTimeMinutes,
          isBreaking: false,
          isTrending: false,
          tagsJson: existing.tagsJson,
          sportTagsJson: existing.sportTagsJson,
          areaTagsJson: existing.areaTagsJson,
          linkedMatchId: existing.linkedMatchId,
          linkedTournamentId: existing.linkedTournamentId,
          linkedAthleteId: existing.linkedAthleteId,
          linkedAcademyId: existing.linkedAcademyId,
        },
      });
      await saveArticleRevision(copy, { userId: req.user?.userId }, `Duplicated from ${existing.slug}`);
      res.status(201).json({ success: true, data: formatAdminArticle(copy) });
    } catch (err) {
      next(err);
    }
  }

  async bulkNewsAction(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const ids: string[] = Array.isArray(req.body?.ids) ? req.body.ids : [];
      const action = String(req.body?.action || '').toUpperCase();
      if (ids.length === 0 || !['PUBLISH', 'ARCHIVE', 'DELETE'].includes(action)) {
        return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Provide article ids and valid action (PUBLISH, ARCHIVE, DELETE)' } });
      }
      if (action === 'DELETE') {
        await prisma.newsArticle.deleteMany({ where: { id: { in: ids } } });
      } else {
        const nextStatus = action === 'PUBLISH' ? 'PUBLISHED' : 'ARCHIVED';
        await prisma.newsArticle.updateMany({
          where: { id: { in: ids } },
          data: { status: nextStatus, ...(nextStatus === 'PUBLISHED' ? { publishedAt: new Date() } : {}) },
        });
      }
      await recordAuditLog({
        userId: req.user?.userId,
        action: `BULK_ARTICLE_${action}`,
        resourceType: 'NewsArticle',
        details: { count: ids.length, ids },
      });
      res.json({ success: true, message: `Bulk ${action.toLowerCase()} completed for ${ids.length} articles` });
    } catch (err) {
      next(err);
    }
  }

  async getNewsRevisions(req: Request, res: Response, next: NextFunction) {
    try {
      const revisions = await prisma.newsRevision.findMany({
        where: { articleId: req.params.id },
        orderBy: { versionNumber: 'desc' },
      });
      res.json({ success: true, data: revisions });
    } catch (err) {
      next(err);
    }
  }

  async restoreNewsRevision(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const rev = await prisma.newsRevision.findFirst({
        where: { id: req.params.revId, articleId: req.params.id },
      });
      if (!rev) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Revision not found' } });
      }
      const updated = await prisma.newsArticle.update({
        where: { id: req.params.id },
        data: {
          title: rev.title,
          subtitle: rev.subtitle,
          summary: rev.summary,
          content: rev.content,
          category: rev.category,
          sport: rev.sport,
          status: rev.status,
          readTimeMinutes: Math.max(1, Math.ceil(String(rev.content || '').trim().split(/\s+/).filter(Boolean).length / 200)),
        },
      });
      await saveArticleRevision(updated, { userId: req.user?.userId }, `Restored from v${rev.versionNumber}`);
      await recordAuditLog({
        userId: req.user?.userId,
        action: 'RESTORE_ARTICLE_REVISION',
        resourceType: 'NewsArticle',
        resourceId: updated.id,
        details: { restoredVersion: rev.versionNumber },
      });
      res.json({ success: true, data: formatAdminArticle(updated) });
    } catch (err) {
      next(err);
    }
  }

  async deleteNews(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      await prisma.newsArticle.delete({ where: { id } });
      await recordAuditLog({
        userId: req.user?.userId,
        action: 'DELETE_ARTICLE',
        resourceType: 'NewsArticle',
        resourceId: id,
      });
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

  // --- PHASE 4: UNIFIED VERIFICATION, MODERATION & DISPUTE QUEUES ---
  async getVerificationQueues(_req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const [
        academiesRaw,
        coachesRaw,
        officialsRaw,
        scorersRaw,
        athleteClaims,
        contentReports,
        matchReports,
        unverifiedMatches,
        staleTrials24h,
      ] = await Promise.all([
        prisma.academy.findMany({
          where: { verificationStatus: { in: ['SUBMITTED', 'UNDER_REVIEW', 'CHANGES_REQUIRED', 'REJECTED'] } },
          include: {
            owner: { select: { id: true, fullName: true, email: true, phone: true } },
            locations: true,
          },
          orderBy: { updatedAt: 'desc' },
          take: 100,
        }),
        prisma.coachProfile.findMany({
          where: {
            OR: [
              { isVerified: false },
              { verificationStatus: { in: ['PENDING', 'INFO_REQUESTED', 'REJECTED'] } },
            ],
          },
          include: { user: { select: { id: true, fullName: true, email: true, phone: true } } },
          orderBy: { createdAt: 'desc' },
          take: 100,
        }),
        prisma.officialProfile.findMany({
          where: {
            OR: [
              { isVerified: false },
              { verificationStatus: { in: ['PENDING', 'INFO_REQUESTED', 'REJECTED'] } },
            ],
          },
          orderBy: { updatedAt: 'desc' },
          take: 100,
        }),
        prisma.scorerListing.findMany({
          where: {
            OR: [
              { isVerified: false },
              { verificationStatus: { in: ['PENDING', 'INFO_REQUESTED', 'REJECTED'] } },
            ],
          },
          orderBy: { updatedAt: 'desc' },
          take: 100,
        }),
        prisma.athleteClaimOrReport.findMany({
          include: {
            athleteProfile: {
              select: { id: true, displayName: true, athleteCode: true, shareSlug: true, city: true, playerRegion: true, userId: true },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
        }),
        prisma.contentReport.findMany({
          orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
          take: 100,
        }),
        prisma.matchReport.findMany({
          orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
          take: 100,
        }),
        prisma.scoringMatch.findMany({
          where: {
            OR: [
              { isVerified: false, status: { in: ['COMPLETED', 'RESULT_PENDING_APPROVAL', 'LIVE'] } },
              { status: 'RESULT_PENDING_APPROVAL' },
            ],
          },
          include: {
            corrections: { orderBy: { createdAt: 'desc' }, take: 5 },
          },
          orderBy: { updatedAt: 'desc' },
          take: 80,
        }),
        prisma.trialRequest.findMany({
          where: { status: 'PENDING', createdAt: { lt: twentyFourHoursAgo } },
          include: {
            academy: { select: { id: true, name: true, ownerId: true } },
          },
          orderBy: { createdAt: 'asc' },
          take: 100,
        }),
      ]);

      const academies = academiesRaw.map((ac) => ({
        ...ac,
        sports: (() => { try { return JSON.parse(ac.sportsJson || '[]'); } catch { return []; } })(),
      }));

      const coaches = coachesRaw.map((c) => ({
        ...c,
        qualifications: (() => { try { return JSON.parse(c.qualificationsJson || '[]'); } catch { return []; } })(),
      }));

      const officials = officialsRaw.map((o) => ({
        ...o,
        sports: (() => { try { return JSON.parse(o.sportsJson || '[]'); } catch { return []; } })(),
      }));

      res.json({
        success: true,
        data: {
          academies,
          coaches,
          officials,
          scorers: scorersRaw,
          athleteClaims,
          contentReports,
          matchReports,
          unverifiedMatches,
          staleTrials24h,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async decideCoachVerification(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { decision, reason } = z.object({
        decision: z.enum(['APPROVE', 'REJECT', 'REQUEST_INFO']),
        reason: z.string().trim().optional(),
      }).parse(req.body);

      if ((decision === 'REJECT' || decision === 'REQUEST_INFO') && !reason) {
        return res.status(400).json({
          success: false,
          error: { code: 'REASON_REQUIRED', message: 'A reason or instruction is required when rejecting or requesting more info.' },
        });
      }

      const statusMap = {
        APPROVE: { isVerified: true, verificationStatus: 'APPROVED', reviewNotes: reason || null },
        REJECT: { isVerified: false, verificationStatus: 'REJECTED', reviewNotes: reason || null },
        REQUEST_INFO: { isVerified: false, verificationStatus: 'INFO_REQUESTED', reviewNotes: reason || null },
      } as const;

      const updated = await prisma.coachProfile.update({
        where: { id },
        data: statusMap[decision],
      });

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: `COACH_VERIFICATION_${decision}`,
        resourceType: 'CoachProfile',
        resourceId: id,
        details: { decision, reason },
      });

      if (updated.userId) {
        const titleMap = {
          APPROVE: 'Coach Profile Verified',
          REJECT: 'Coach Verification Rejected',
          REQUEST_INFO: 'More Info Requested for Coach Verification',
        };
        await createNotification({
          userId: updated.userId,
          type: 'VERIFICATION',
          title: titleMap[decision],
          message: decision === 'APPROVE'
            ? `Your coach profile (${updated.fullName}) is now verified.`
            : `${updated.fullName}: ${reason}`,
          linkUrl: '/coaches',
        });
      }

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async decideOfficialVerification(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { decision, reason } = z.object({
        decision: z.enum(['APPROVE', 'REJECT', 'REQUEST_INFO']),
        reason: z.string().trim().optional(),
      }).parse(req.body);

      if ((decision === 'REJECT' || decision === 'REQUEST_INFO') && !reason) {
        return res.status(400).json({
          success: false,
          error: { code: 'REASON_REQUIRED', message: 'A reason or instruction is required when rejecting or requesting more info.' },
        });
      }

      const statusMap = {
        APPROVE: { isVerified: true, verificationStatus: 'APPROVED', reviewNotes: reason || null },
        REJECT: { isVerified: false, verificationStatus: 'REJECTED', reviewNotes: reason || null },
        REQUEST_INFO: { isVerified: false, verificationStatus: 'INFO_REQUESTED', reviewNotes: reason || null },
      } as const;

      const updated = await prisma.officialProfile.update({
        where: { id },
        data: statusMap[decision],
      });

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: `OFFICIAL_VERIFICATION_${decision}`,
        resourceType: 'OfficialProfile',
        resourceId: id,
        details: { decision, reason },
      });

      if (updated.userId) {
        await createNotification({
          userId: updated.userId,
          type: 'VERIFICATION',
          title: decision === 'APPROVE' ? 'Official Profile Verified' : decision === 'REJECT' ? 'Official Verification Rejected' : 'More Info Requested (Official)',
          message: decision === 'APPROVE' ? `Your official profile (${updated.fullName}) is verified.` : `${updated.fullName}: ${reason}`,
          linkUrl: '/officials',
        });
      }

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async decideScorerVerification(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { decision, reason } = z.object({
        decision: z.enum(['APPROVE', 'REJECT', 'REQUEST_INFO']),
        reason: z.string().trim().optional(),
      }).parse(req.body);

      if ((decision === 'REJECT' || decision === 'REQUEST_INFO') && !reason) {
        return res.status(400).json({
          success: false,
          error: { code: 'REASON_REQUIRED', message: 'A reason or instruction is required when rejecting or requesting more info.' },
        });
      }

      const statusMap = {
        APPROVE: { isVerified: true, verificationStatus: 'APPROVED', reviewNotes: reason || null },
        REJECT: { isVerified: false, verificationStatus: 'REJECTED', reviewNotes: reason || null },
        REQUEST_INFO: { isVerified: false, verificationStatus: 'INFO_REQUESTED', reviewNotes: reason || null },
      } as const;

      const updated = await prisma.scorerListing.update({
        where: { id },
        data: statusMap[decision],
      });

      if (decision === 'APPROVE' && updated.userId) {
        await prisma.user.update({ where: { id: updated.userId }, data: { isScorerVerified: true } }).catch(() => {});
      }

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: `SCORER_VERIFICATION_${decision}`,
        resourceType: 'ScorerListing',
        resourceId: id,
        details: { decision, reason },
      });

      if (updated.userId) {
        await createNotification({
          userId: updated.userId,
          type: 'VERIFICATION',
          title: decision === 'APPROVE' ? 'Scorer Profile Verified' : decision === 'REJECT' ? 'Scorer Verification Rejected' : 'More Info Requested (Scorer)',
          message: decision === 'APPROVE' ? `Your scorer listing (${updated.scorerName}) is verified.` : `${updated.scorerName}: ${reason}`,
          linkUrl: '/scorers',
        });
      }

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async createContentReport(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const payload = z.object({
        resourceType: z.string().min(2),
        resourceId: z.string().min(1),
        reason: z.string().min(2),
        details: z.string().optional(),
      }).parse(req.body);

      const created = await prisma.contentReport.create({
        data: {
          ...payload,
          reporterUserId: req.user?.userId || null,
          status: 'OPEN',
        },
      });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }

  async resolveContentReport(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { status, resolutionNote } = z.object({
        status: z.enum(['RESOLVED', 'DISMISSED']),
        resolutionNote: z.string().trim().min(2, 'Resolution note is required'),
      }).parse(req.body);

      const updated = await prisma.contentReport.update({
        where: { id },
        data: {
          status,
          resolutionNote,
          resolvedByUserId: req.user?.userId || null,
          resolvedAt: new Date(),
        },
      });

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: `CONTENT_REPORT_${status}`,
        resourceType: 'ContentReport',
        resourceId: id,
        details: { resourceType: updated.resourceType, resourceId: updated.resourceId, resolutionNote },
      });

      if (updated.reporterUserId) {
        await createNotification({
          userId: updated.reporterUserId,
          type: 'SYSTEM',
          title: `Report ${status === 'RESOLVED' ? 'Resolved' : 'Dismissed'}`,
          message: `Your report on ${updated.resourceType} was ${status.toLowerCase()}: ${resolutionNote}`,
          linkUrl: '/admin',
        });
      }

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async resolveMatchDispute(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const body = z.object({
        reason: z.string().trim().min(3, 'Correction reason is required'),
        team1ScoreDisplay: z.string().trim().optional(),
        team2ScoreDisplay: z.string().trim().optional(),
        winnerName: z.string().trim().nullable().optional(),
        resultSummary: z.string().trim().optional(),
        verifyMatch: z.boolean().optional().default(true),
        reportId: z.string().optional(),
      }).parse(req.body);

      const match = await prisma.scoringMatch.findUnique({ where: { id } });
      if (!match) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Match not found' } });
      }

      const prevSnapshot = {
        team1ScoreDisplay: match.team1ScoreDisplay,
        team2ScoreDisplay: match.team2ScoreDisplay,
        winnerName: match.winnerName,
        resultSummary: match.resultSummary,
        status: match.status,
        isVerified: match.isVerified,
      };

      const nextTeam1 = body.team1ScoreDisplay ?? match.team1ScoreDisplay;
      const nextTeam2 = body.team2ScoreDisplay ?? match.team2ScoreDisplay;
      const nextWinner = body.winnerName !== undefined ? body.winnerName : match.winnerName;
      const nextSummary = body.resultSummary ?? match.resultSummary;

      const updatedMatch = await prisma.scoringMatch.update({
        where: { id },
        data: {
          team1ScoreDisplay: nextTeam1,
          team2ScoreDisplay: nextTeam2,
          winnerName: nextWinner,
          resultSummary: nextSummary,
          isVerified: body.verifyMatch,
          status: body.verifyMatch ? 'VERIFIED' : 'COMPLETED',
          verifiedByUserId: body.verifyMatch ? req.user?.userId : match.verifiedByUserId,
          verifiedAt: body.verifyMatch ? new Date() : match.verifiedAt,
          verificationNotes: body.reason,
        },
      });

      await prisma.matchCorrection.create({
        data: {
          matchId: id,
          originalEventId: 'ADMIN_DISPUTE_RESOLUTION',
          actionType: 'EDIT',
          reason: body.reason,
          correctedByUserId: req.user?.userId || 'ADMIN',
          previousStateJson: JSON.stringify(prevSnapshot),
          newStateJson: JSON.stringify({
            team1ScoreDisplay: nextTeam1,
            team2ScoreDisplay: nextTeam2,
            winnerName: nextWinner,
            resultSummary: nextSummary,
            status: updatedMatch.status,
            isVerified: updatedMatch.isVerified,
          }),
        },
      });

      if (body.reportId) {
        await prisma.matchReport.update({
          where: { id: body.reportId },
          data: {
            status: 'RESOLVED',
            resolutionNotes: body.reason,
            resolvedByUserId: req.user?.userId || null,
            resolvedAt: new Date(),
          },
        }).catch(() => {});
      }

      // If linked to a tournament fixture, sync fixture & recompute tournament standings
      if (match.tournamentFixtureId) {
        await prisma.tournamentFixture.update({
          where: { id: match.tournamentFixtureId },
          data: {
            team1Score: nextTeam1,
            team2Score: nextTeam2,
            winnerName: nextWinner,
            status: 'COMPLETED',
          },
        }).catch(() => {});
      }

      if (match.tournamentId) {
        const fixtures = await prisma.tournamentFixture.findMany({
          where: { tournamentId: match.tournamentId, status: 'COMPLETED' },
        });
        const standings = await prisma.tournamentStanding.findMany({
          where: { tournamentId: match.tournamentId },
        });
        for (const st of standings) {
          let played = 0;
          let won = 0;
          let lost = 0;
          let tied = 0;
          for (const fx of fixtures) {
            if (fx.team1Name !== st.teamName && fx.team2Name !== st.teamName) continue;
            played += 1;
            if (!fx.winnerName) {
              tied += 1;
            } else if (fx.winnerName === st.teamName) {
              won += 1;
            } else {
              lost += 1;
            }
          }
          await prisma.tournamentStanding.update({
            where: { id: st.id },
            data: { played, won, lost, tied, points: won * 2 + tied },
          });
        }
      }

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'MATCH_DISPUTE_RESOLVED',
        resourceType: 'ScoringMatch',
        resourceId: id,
        details: { reason: body.reason, previous: prevSnapshot, nextWinner, nextTeam1, nextTeam2 },
      });

      const notifyUserId = match.scorerUserId || match.createdByUserId;
      if (notifyUserId) {
        await createNotification({
          userId: notifyUserId,
          type: 'VERIFICATION',
          title: 'Match Result Corrected & Verified',
          message: `${match.team1Name} vs ${match.team2Name}: ${body.reason}`,
          linkUrl: `/scores/${id}`,
        });
      }

      res.json({ success: true, data: updatedMatch });
    } catch (err) {
      next(err);
    }
  }

  // --- PHASE 5: UNIFIED ENTITY MANAGEMENT (CREATE, FULL PROFILE, EDIT, STATUS, CSV, PII AUDIT) ---
  async listEntities(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { type } = req.params;
      const q = String(req.query.q || '').trim().toLowerCase();
      const statusFilter = String(req.query.status || '').trim().toUpperCase();
      const sportFilter = String(req.query.sport || '').trim().toLowerCase();
      const format = String(req.query.format || '').trim().toLowerCase();
      const isViewer = req.user?.role === 'VIEWER';

      let rows: any[] = [];
      if (type === 'users') {
        rows = await prisma.user.findMany({
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            role: true,
            status: true,
            isOrganiserVerified: true,
            isScorerVerified: true,
            lastLoginAt: true,
            suspendedReason: true,
            passwordResetRequestedAt: true,
            createdAt: true,
            _count: { select: { academies: true, coachProfiles: true, trialRequests: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 300,
        });
      } else if (type === 'academies') {
        rows = await prisma.academy.findMany({
          include: { owner: { select: { id: true, fullName: true, email: true, phone: true } }, _count: { select: { locations: true, coaches: true, trialRequests: true } } },
          orderBy: { createdAt: 'desc' },
          take: 300,
        });
      } else if (type === 'coaches') {
        rows = await prisma.coachProfile.findMany({
          include: { user: { select: { id: true, fullName: true, email: true, phone: true } } },
          orderBy: { createdAt: 'desc' },
          take: 300,
        });
      } else if (type === 'officials') {
        rows = await prisma.officialProfile.findMany({ orderBy: { createdAt: 'desc' }, take: 300 });
      } else if (type === 'scorers') {
        rows = await prisma.scorerListing.findMany({ orderBy: { createdAt: 'desc' }, take: 300 });
      } else if (type === 'athletes') {
        rows = await prisma.athleteProfile.findMany({ orderBy: { createdAt: 'desc' }, take: 300 });
      } else if (type === 'tournaments') {
        rows = await prisma.tournament.findMany({
          include: { _count: { select: { registrations: true, teams: true } } },
          orderBy: { createdAt: 'desc' },
          take: 300,
        });
      } else if (type === 'events') {
        rows = await prisma.sportsEvent.findMany({ orderBy: { createdAt: 'desc' }, take: 300 });
      } else if (type === 'camps') {
        rows = await prisma.camp.findMany({ orderBy: { createdAt: 'desc' }, take: 300 });
      } else if (type === 'courses') {
        rows = await prisma.trainingCourse.findMany({
          include: { _count: { select: { enrolments: true } } },
          orderBy: { createdAt: 'desc' },
          take: 300,
        });
      } else if (type === 'facilities') {
        rows = await prisma.sportsFacility.findMany({ orderBy: { createdAt: 'desc' }, take: 300 });
      } else {
        return res.status(400).json({ success: false, error: { code: 'INVALID_ENTITY_TYPE', message: `Unsupported entity type: ${type}` } });
      }

      const filtered = rows.filter((r) => {
        if (q) {
          const hay = JSON.stringify(r).toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (statusFilter && statusFilter !== 'ALL') {
          const rowStatus = String(r.status || r.verificationStatus || '').toUpperCase();
          if (rowStatus !== statusFilter) return false;
        }
        if (sportFilter && sportFilter !== 'all') {
          const sp = String(r.sport || r.sportsJson || r.interestedSportsJson || '').toLowerCase();
          if (!sp.includes(sportFilter)) return false;
        }
        return true;
      });

      const maskPhone = (p?: string | null) => (!p ? p : p.length > 4 ? `${p.slice(0, 2)}****${p.slice(-4)}` : '****');
      const maskEmail = (e?: string | null) => {
        if (!e || !e.includes('@')) return e;
        const [u, d] = e.split('@');
        return `${u.slice(0, 2)}***@${d}`;
      };

      const sanitized = isViewer
        ? filtered.map((r) => ({
            ...r,
            phone: maskPhone(r.phone),
            email: maskEmail(r.email),
            primaryPhone: maskPhone(r.primaryPhone),
            primaryEmail: maskEmail(r.primaryEmail),
            contactPhone: maskPhone(r.contactPhone),
            contactEmail: maskEmail(r.contactEmail),
            owner: r.owner ? { ...r.owner, phone: maskPhone(r.owner.phone), email: maskEmail(r.owner.email) } : undefined,
          }))
        : filtered;

      if (format === 'csv') {
        const csvKeys = Array.from(
          sanitized.reduce((set: Set<string>, row: any) => {
            Object.keys(row).forEach((k) => {
              if (typeof row[k] !== 'object' || row[k] === null || row[k] instanceof Date) set.add(k);
            });
            return set;
          }, new Set<string>())
        );
        const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const csvBody = [
          csvKeys.join(','),
          ...sanitized.map((row: any) => csvKeys.map((k) => esc(row[k] instanceof Date ? row[k].toISOString() : row[k])).join(',')),
        ].join('\n');
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="sports-ghuru-${type}-${new Date().toISOString().slice(0, 10)}.csv"`);
        return res.send(csvBody);
      }

      res.json({ success: true, data: sanitized });
    } catch (err) {
      next(err);
    }
  }

  async getEntityDetail(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { type, id } = req.params;
      const isViewer = req.user?.role === 'VIEWER';
      let record: any = null;

      if (type === 'users') {
        record = await prisma.user.findUnique({
          where: { id },
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            role: true,
            status: true,
            isOrganiserVerified: true,
            isScorerVerified: true,
            lastLoginAt: true,
            suspendedReason: true,
            passwordResetRequestedAt: true,
            createdAt: true,
            updatedAt: true,
            academies: { select: { id: true, name: true, verificationStatus: true } },
            coachProfiles: { select: { id: true, fullName: true, sport: true, isVerified: true } },
            trialRequests: { select: { id: true, participantName: true, sport: true, status: true, createdAt: true }, take: 10 },
          },
        });
      } else if (type === 'academies') {
        record = await prisma.academy.findUnique({
          where: { id },
          include: { owner: { select: { id: true, fullName: true, email: true, phone: true } }, locations: true, coaches: true, _count: { select: { trialRequests: true } } },
        });
      } else if (type === 'coaches') {
        record = await prisma.coachProfile.findUnique({
          where: { id },
          include: { user: { select: { id: true, fullName: true, email: true, phone: true } } },
        });
      } else if (type === 'officials') {
        record = await prisma.officialProfile.findUnique({ where: { id } });
      } else if (type === 'scorers') {
        record = await prisma.scorerListing.findUnique({ where: { id }, include: { bookings: { take: 10 } } });
      } else if (type === 'athletes') {
        record = await prisma.athleteProfile.findUnique({
          where: { id },
          include: { sportProfiles: true, achievements: { take: 10 }, claims: { take: 10 } },
        });
      } else if (type === 'tournaments') {
        record = await prisma.tournament.findUnique({
          where: { id },
          include: { stages: true, _count: { select: { registrations: true, teams: true } } },
        });
      } else if (type === 'events') {
        record = await prisma.sportsEvent.findUnique({ where: { id } });
      } else if (type === 'camps') {
        record = await prisma.camp.findUnique({ where: { id } });
      } else if (type === 'courses') {
        record = await prisma.trainingCourse.findUnique({ where: { id }, include: { enrolments: { take: 20 } } });
      } else if (type === 'facilities') {
        record = await prisma.sportsFacility.findUnique({ where: { id } });
      }

      if (!record) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Entity not found' } });
      }

      const history = await prisma.auditLog.findMany({
        where: { resourceId: id },
        orderBy: { createdAt: 'desc' },
        take: 30,
        include: { user: { select: { fullName: true, role: true } } },
      });

      const maskPhone = (p?: string | null) => (!p ? p : p.length > 4 ? `${p.slice(0, 2)}****${p.slice(-4)}` : '****');
      const maskEmail = (e?: string | null) => {
        if (!e || !e.includes('@')) return e;
        const [u, d] = e.split('@');
        return `${u.slice(0, 2)}***@${d}`;
      };

      const data = isViewer
        ? {
            ...record,
            phone: maskPhone(record.phone),
            email: maskEmail(record.email),
            primaryPhone: maskPhone(record.primaryPhone),
            primaryEmail: maskEmail(record.primaryEmail),
            contactPhone: maskPhone(record.contactPhone),
            contactEmail: maskEmail(record.contactEmail),
          }
        : record;

      res.json({ success: true, data: { record: data, history } });
    } catch (err) {
      next(err);
    }
  }

  async revealEntitySensitiveData(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { type, id } = req.params;
      let sensitive: Record<string, any> = {};

      if (type === 'users') {
        const u = await prisma.user.findUnique({ where: { id }, select: { phone: true, email: true } });
        if (!u) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
        sensitive = u;
      } else if (type === 'academies') {
        const a = await prisma.academy.findUnique({ where: { id }, select: { primaryPhone: true, primaryEmail: true } });
        if (!a) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Academy not found' } });
        sensitive = a;
      } else if (type === 'coaches') {
        const c = await prisma.coachProfile.findUnique({ where: { id }, select: { contactPhone: true, contactEmail: true } });
        if (!c) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Coach not found' } });
        sensitive = c;
      } else if (type === 'officials') {
        const o = await prisma.officialProfile.findUnique({ where: { id }, select: { contactPhone: true } });
        if (!o) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Official not found' } });
        sensitive = o;
      } else if (type === 'athletes') {
        const at = await prisma.athleteProfile.findUnique({ where: { id }, select: { contactPhone: true, contactEmail: true } });
        if (!at) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Athlete not found' } });
        sensitive = at;
      } else if (type === 'trials') {
        const tr = await prisma.trialRequest.findUnique({
          where: { id },
          select: { guardianName: true, guardianPhone: true, guardianEmail: true, participantName: true, participantAge: true },
        });
        if (!tr) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Trial not found' } });
        sensitive = tr;
      } else if (type === 'facilities') {
        const f = await prisma.sportsFacility.findUnique({ where: { id }, select: { contactPhone: true, contactEmail: true } });
        if (!f) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Facility not found' } });
        sensitive = f;
      }

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'SENSITIVE_DATA_VIEWED',
        resourceType: type,
        resourceId: id,
        details: { fieldsViewed: Object.keys(sensitive), viewedByRole: req.user?.role },
      });

      res.json({ success: true, data: sensitive });
    } catch (err) {
      next(err);
    }
  }

  async createEntity(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { type } = req.params;
      const b = req.body || {};
      const suffix = Date.now().toString().slice(-5);
      const makeSlug = (s: string) =>
        `${String(s || 'item').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${suffix}`;

      let created: any;
      if (type === 'users') {
        const passwordHash = await bcrypt.hash(b.password || 'SportsGhuru@123', 10);
        created = await prisma.user.create({
          data: {
            fullName: b.fullName,
            email: b.email,
            phone: b.phone,
            role: b.role || 'PARENT',
            status: b.status || 'ACTIVE',
            passwordHash,
          },
          select: { id: true, fullName: true, email: true, phone: true, role: true, status: true, createdAt: true },
        });
      } else if (type === 'academies') {
        const ownerId = b.ownerId || req.user!.userId;
        created = await prisma.academy.create({
          data: {
            ownerId,
            name: b.name,
            slug: b.slug || makeSlug(b.name),
            tagline: b.tagline || null,
            description: b.description || `${b.name} sports training academy`,
            primaryPhone: b.primaryPhone || '9876543210',
            primaryEmail: b.primaryEmail || `contact-${suffix}@sportsghuru.in`,
            sportsJson: JSON.stringify(Array.isArray(b.sports) ? b.sports : String(b.sports || 'Cricket').split(',').map((s: string) => s.trim()).filter(Boolean)),
            ageGroupsJson: JSON.stringify(Array.isArray(b.ageGroups) ? b.ageGroups : ['U14', 'U19', 'Open']),
            facilitiesJson: JSON.stringify(Array.isArray(b.facilities) ? b.facilities : ['Ground', 'Coaching']),
            verificationStatus: b.verificationStatus || 'APPROVED',
            verifiedAt: (b.verificationStatus || 'APPROVED') === 'APPROVED' ? new Date() : null,
          },
        });
      } else if (type === 'coaches') {
        created = await prisma.coachProfile.create({
          data: {
            userId: b.userId || null,
            fullName: b.fullName,
            sport: b.sport || 'Cricket',
            specialisation: b.specialisation || 'Head Coach',
            experienceYears: Number(b.experienceYears ?? 3),
            qualificationsJson: JSON.stringify(Array.isArray(b.qualifications) ? b.qualifications : String(b.qualifications || 'Certified Coach').split(',').map((s: string) => s.trim()).filter(Boolean)),
            city: b.city || 'Chennai',
            locality: b.locality || 'Adyar',
            contactPhone: b.contactPhone || '9876543210',
            contactEmail: b.contactEmail || `coach-${suffix}@sportsghuru.in`,
            bio: b.bio || `${b.fullName} — ${b.sport || 'Cricket'} coach`,
            hourlyRateInr: Number(b.hourlyRateInr ?? 600),
            isVerified: b.isVerified ?? true,
            verificationStatus: b.isVerified === false ? 'PENDING' : 'APPROVED',
          },
        });
      } else if (type === 'officials') {
        created = await prisma.officialProfile.create({
          data: {
            userId: b.userId || `admin-official-${suffix}`,
            fullName: b.fullName,
            primaryRole: b.primaryRole || 'UMPIRE',
            sportsJson: JSON.stringify(Array.isArray(b.sports) ? b.sports : [b.sport || 'Cricket']),
            city: b.city || 'Chennai',
            certification: b.certification || null,
            experienceYears: Number(b.experienceYears ?? 2),
            contactPhone: b.contactPhone || null,
            isVerified: b.isVerified ?? true,
            verificationStatus: b.isVerified === false ? 'PENDING' : 'APPROVED',
          },
        });
      } else if (type === 'scorers') {
        created = await prisma.scorerListing.create({
          data: {
            userId: b.userId || `admin-scorer-${suffix}`,
            scorerName: b.scorerName || b.fullName,
            sport: b.sport || 'Cricket',
            city: b.city || 'Chennai',
            rateInrPerMatch: Number(b.rateInrPerMatch ?? 500),
            experienceYears: Number(b.experienceYears ?? 2),
            isVerified: b.isVerified ?? true,
            verificationStatus: b.isVerified === false ? 'PENDING' : 'APPROVED',
          },
        });
      } else if (type === 'athletes') {
        created = await prisma.athleteProfile.create({
          data: {
            displayName: b.displayName || b.fullName,
            shareSlug: b.shareSlug || makeSlug(b.displayName || b.fullName),
            athleteCode: b.athleteCode || `SG-${suffix}`,
            city: b.city || 'Chennai',
            ageCategory: b.ageCategory || 'Open',
            gender: b.gender || 'Male',
            interestedSportsJson: JSON.stringify(Array.isArray(b.sports) ? b.sports : [b.sport || 'Cricket']),
            contactPhone: b.contactPhone || null,
            contactEmail: b.contactEmail || null,
            isVerified: b.isVerified ?? true,
            identityVerified: b.isVerified ?? true,
          },
        });
      } else if (type === 'tournaments') {
        created = await prisma.tournament.create({
          data: {
            title: b.title,
            slug: b.slug || makeSlug(b.title),
            sport: b.sport || 'Cricket',
            organizerId: b.organizerId || req.user!.userId,
            organizerName: b.organizerName || req.user!.fullName || 'Sports Ghuru',
            venue: b.venue || 'Chennai',
            city: b.city || 'Chennai',
            startDate: b.startDate || new Date().toISOString().slice(0, 10),
            endDate: b.endDate || new Date().toISOString().slice(0, 10),
            registrationDeadline: b.registrationDeadline || new Date().toISOString().slice(0, 10),
            categoriesJson: JSON.stringify(['Open']),
            competitionFormat: b.competitionFormat || 'LEAGUE',
            status: b.status || 'UPCOMING',
          },
        });
      } else if (type === 'events') {
        created = await prisma.sportsEvent.create({
          data: {
            title: b.title,
            slug: b.slug || makeSlug(b.title),
            sport: b.sport || 'Cricket',
            eventType: b.eventType || 'CHAMPIONSHIP',
            venue: b.venue || 'Chennai',
            city: b.city || 'Chennai',
            startDate: b.startDate || new Date().toISOString().slice(0, 10),
            endDate: b.endDate || new Date().toISOString().slice(0, 10),
            organizer: b.organizer || 'Sports Ghuru',
            entryFeeInr: Number(b.entryFeeInr ?? 0),
            prizePoolInr: Number(b.prizePoolInr ?? 0),
            eligibility: b.eligibility || 'Open',
            description: b.description || b.title,
            status: b.status || 'UPCOMING',
          },
        });
      } else if (type === 'camps') {
        created = await prisma.camp.create({
          data: {
            title: b.title,
            sport: b.sport || 'Cricket',
            organizerName: b.organizerName || 'Sports Ghuru',
            location: b.location || 'Chennai',
            city: b.city || 'Chennai',
            startDate: b.startDate || new Date().toISOString().slice(0, 10),
            endDate: b.endDate || new Date().toISOString().slice(0, 10),
            ageGroup: b.ageGroup || 'U16',
            feeInr: Number(b.feeInr ?? 1500),
            capacity: Number(b.capacity ?? 30),
            description: b.description || b.title,
            status: b.status || 'OPEN',
          },
        });
      } else if (type === 'courses') {
        created = await prisma.trainingCourse.create({
          data: {
            title: b.title,
            sport: b.sport || 'Cricket',
            ownerUserId: b.ownerUserId || req.user!.userId,
            level: b.level || 'Beginner',
            ageGroup: b.ageGroup || 'Open',
            durationWeeks: Number(b.durationWeeks ?? 4),
            sessionsCount: Number(b.sessionsCount ?? 12),
            feeInr: Number(b.feeInr ?? 2500),
            maxSeats: Number(b.maxSeats ?? 20),
            description: b.description || b.title,
            status: b.status || 'PUBLISHED',
          },
        });
      } else if (type === 'facilities') {
        created = await prisma.sportsFacility.create({
          data: {
            name: b.name || b.title,
            facilityType: b.facilityType || 'Turf',
            sport: b.sport || 'Football',
            addressLine1: b.addressLine1 || 'Anna Nagar',
            locality: b.locality || 'Anna Nagar',
            city: b.city || 'Chennai',
            pinCode: b.pinCode || '600040',
            amenitiesJson: JSON.stringify(Array.isArray(b.amenities) ? b.amenities : ['Floodlights', 'Parking']),
            hourlyRateInr: Number(b.hourlyRateInr ?? 1000),
            contactPhone: b.contactPhone || '9876543210',
            contactEmail: b.contactEmail || `facility-${suffix}@sportsghuru.in`,
          },
        });
      } else {
        return res.status(400).json({ success: false, error: { code: 'INVALID_ENTITY_TYPE', message: `Unsupported entity type: ${type}` } });
      }

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'ADMIN_ENTITY_CREATED',
        resourceType: type,
        resourceId: created.id,
        details: { createdBy: req.user?.fullName },
      });

      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }

  async updateEntity(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { type, id } = req.params;
      const b = req.body || {};
      let updated: any;

      if (type === 'users') {
        if (b.role && ADMIN_ONLY_ROLES.has(b.role) && req.user?.role !== 'SUPER_ADMIN') {
          return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Only SUPER_ADMIN can assign administrator roles.' } });
        }
        updated = await prisma.user.update({
          where: { id },
          data: {
            ...(b.fullName !== undefined && { fullName: b.fullName }),
            ...(b.email !== undefined && { email: b.email }),
            ...(b.phone !== undefined && { phone: b.phone }),
            ...(b.role !== undefined && { role: b.role }),
            ...(b.status !== undefined && { status: b.status }),
            ...(b.isOrganiserVerified !== undefined && { isOrganiserVerified: Boolean(b.isOrganiserVerified) }),
            ...(b.isScorerVerified !== undefined && { isScorerVerified: Boolean(b.isScorerVerified) }),
          },
          select: { id: true, fullName: true, email: true, phone: true, role: true, status: true },
        });
        invalidateAuthCache(id);
      } else if (type === 'academies') {
        updated = await prisma.academy.update({
          where: { id },
          data: {
            ...(b.name !== undefined && { name: b.name }),
            ...(b.tagline !== undefined && { tagline: b.tagline }),
            ...(b.description !== undefined && { description: b.description }),
            ...(b.primaryPhone !== undefined && { primaryPhone: b.primaryPhone }),
            ...(b.primaryEmail !== undefined && { primaryEmail: b.primaryEmail }),
            ...(b.website !== undefined && { website: b.website }),
          },
        });
      } else if (type === 'coaches') {
        updated = await prisma.coachProfile.update({
          where: { id },
          data: {
            ...(b.fullName !== undefined && { fullName: b.fullName }),
            ...(b.sport !== undefined && { sport: b.sport }),
            ...(b.specialisation !== undefined && { specialisation: b.specialisation }),
            ...(b.city !== undefined && { city: b.city }),
            ...(b.locality !== undefined && { locality: b.locality }),
            ...(b.contactPhone !== undefined && { contactPhone: b.contactPhone }),
            ...(b.contactEmail !== undefined && { contactEmail: b.contactEmail }),
            ...(b.bio !== undefined && { bio: b.bio }),
            ...(b.hourlyRateInr !== undefined && { hourlyRateInr: Number(b.hourlyRateInr) }),
            ...(b.experienceYears !== undefined && { experienceYears: Number(b.experienceYears) }),
          },
        });
      } else if (type === 'officials') {
        updated = await prisma.officialProfile.update({
          where: { id },
          data: {
            ...(b.fullName !== undefined && { fullName: b.fullName }),
            ...(b.primaryRole !== undefined && { primaryRole: b.primaryRole }),
            ...(b.city !== undefined && { city: b.city }),
            ...(b.certification !== undefined && { certification: b.certification }),
            ...(b.experienceYears !== undefined && { experienceYears: Number(b.experienceYears) }),
            ...(b.contactPhone !== undefined && { contactPhone: b.contactPhone }),
          },
        });
      } else if (type === 'scorers') {
        updated = await prisma.scorerListing.update({
          where: { id },
          data: {
            ...(b.scorerName !== undefined && { scorerName: b.scorerName }),
            ...(b.sport !== undefined && { sport: b.sport }),
            ...(b.city !== undefined && { city: b.city }),
            ...(b.rateInrPerMatch !== undefined && { rateInrPerMatch: Number(b.rateInrPerMatch) }),
          },
        });
      } else if (type === 'athletes') {
        updated = await prisma.athleteProfile.update({
          where: { id },
          data: {
            ...(b.displayName !== undefined && { displayName: b.displayName }),
            ...(b.city !== undefined && { city: b.city }),
            ...(b.ageCategory !== undefined && { ageCategory: b.ageCategory }),
            ...(b.bio !== undefined && { bio: b.bio }),
          },
        });
      } else if (type === 'tournaments') {
        updated = await prisma.tournament.update({
          where: { id },
          data: {
            ...(b.title !== undefined && { title: b.title }),
            ...(b.sport !== undefined && { sport: b.sport }),
            ...(b.venue !== undefined && { venue: b.venue }),
            ...(b.city !== undefined && { city: b.city }),
            ...(b.status !== undefined && { status: b.status }),
          },
        });
      } else if (type === 'events') {
        updated = await prisma.sportsEvent.update({
          where: { id },
          data: {
            ...(b.title !== undefined && { title: b.title }),
            ...(b.sport !== undefined && { sport: b.sport }),
            ...(b.venue !== undefined && { venue: b.venue }),
            ...(b.status !== undefined && { status: b.status }),
            ...(b.entryFeeInr !== undefined && { entryFeeInr: Number(b.entryFeeInr) }),
          },
        });
      } else if (type === 'camps') {
        updated = await prisma.camp.update({
          where: { id },
          data: {
            ...(b.title !== undefined && { title: b.title }),
            ...(b.sport !== undefined && { sport: b.sport }),
            ...(b.location !== undefined && { location: b.location }),
            ...(b.feeInr !== undefined && { feeInr: Number(b.feeInr) }),
            ...(b.status !== undefined && { status: b.status }),
          },
        });
      } else if (type === 'courses') {
        updated = await prisma.trainingCourse.update({
          where: { id },
          data: {
            ...(b.title !== undefined && { title: b.title }),
            ...(b.sport !== undefined && { sport: b.sport }),
            ...(b.level !== undefined && { level: b.level }),
            ...(b.feeInr !== undefined && { feeInr: Number(b.feeInr) }),
            ...(b.status !== undefined && { status: b.status }),
          },
        });
      } else if (type === 'facilities') {
        updated = await prisma.sportsFacility.update({
          where: { id },
          data: {
            ...(b.name !== undefined && { name: b.name }),
            ...(b.sport !== undefined && { sport: b.sport }),
            ...(b.locality !== undefined && { locality: b.locality }),
            ...(b.hourlyRateInr !== undefined && { hourlyRateInr: Number(b.hourlyRateInr) }),
          },
        });
      } else {
        return res.status(400).json({ success: false, error: { code: 'INVALID_ENTITY_TYPE', message: `Unsupported entity type: ${type}` } });
      }

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'ADMIN_ENTITY_UPDATED',
        resourceType: type,
        resourceId: id,
        details: { updatedFields: Object.keys(b) },
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async changeEntityStatus(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { type, id } = req.params;
      const { action, reason } = z.object({
        action: z.enum(['VERIFY', 'UNVERIFY', 'FEATURE', 'UNFEATURE', 'HIDE', 'UNHIDE', 'SUSPEND', 'REACTIVATE']),
        reason: z.string().trim().optional(),
      }).parse(req.body);

      if ((action === 'SUSPEND' || action === 'HIDE') && !reason) {
        return res.status(400).json({
          success: false,
          error: { code: 'REASON_REQUIRED', message: 'Reason is required when suspending or hiding a record.' },
        });
      }

      let updated: any;
      if (type === 'users') {
        const status = action === 'SUSPEND' ? 'SUSPENDED' : 'ACTIVE';
        updated = await prisma.user.update({
          where: { id },
          data: { status, suspendedReason: action === 'SUSPEND' ? reason || null : null },
          select: { id: true, fullName: true, status: true, suspendedReason: true },
        });
        invalidateAuthCache(id);
      } else if (type === 'academies') {
        const data: any = {};
        if (action === 'VERIFY') { data.verificationStatus = 'APPROVED'; data.verifiedAt = new Date(); data.rejectionReason = null; }
        if (action === 'FEATURE') data.isFeatured = true;
        if (action === 'UNFEATURE') data.isFeatured = false;
        if (action === 'SUSPEND' || action === 'HIDE') { data.verificationStatus = 'SUSPENDED'; data.rejectionReason = reason; }
        if (action === 'REACTIVATE' || action === 'UNHIDE') { data.verificationStatus = 'APPROVED'; data.rejectionReason = null; }
        updated = await prisma.academy.update({ where: { id }, data });
      } else if (type === 'coaches') {
        const data: any = {};
        if (action === 'VERIFY') { data.isVerified = true; data.verificationStatus = 'APPROVED'; }
        if (action === 'UNVERIFY') { data.isVerified = false; data.verificationStatus = 'PENDING'; }
        if (action === 'FEATURE') data.isFeatured = true;
        if (action === 'UNFEATURE') data.isFeatured = false;
        if (action === 'HIDE') { data.isHidden = true; data.suspendedReason = reason; }
        if (action === 'UNHIDE') { data.isHidden = false; data.suspendedReason = null; }
        if (action === 'SUSPEND') { data.status = 'SUSPENDED'; data.suspendedReason = reason; }
        if (action === 'REACTIVATE') { data.status = 'ACTIVE'; data.suspendedReason = null; }
        updated = await prisma.coachProfile.update({ where: { id }, data });
      } else if (type === 'officials') {
        const data: any = {};
        if (action === 'VERIFY') { data.isVerified = true; data.verificationStatus = 'APPROVED'; }
        if (action === 'FEATURE') data.isFeatured = true;
        if (action === 'UNFEATURE') data.isFeatured = false;
        if (action === 'HIDE') { data.isHidden = true; data.suspendedReason = reason; }
        if (action === 'UNHIDE') { data.isHidden = false; data.suspendedReason = null; }
        if (action === 'SUSPEND') { data.status = 'SUSPENDED'; data.suspendedReason = reason; }
        if (action === 'REACTIVATE') { data.status = 'ACTIVE'; data.suspendedReason = null; }
        updated = await prisma.officialProfile.update({ where: { id }, data });
      } else if (type === 'scorers') {
        const data: any = {};
        if (action === 'VERIFY') { data.isVerified = true; data.verificationStatus = 'APPROVED'; }
        if (action === 'FEATURE') data.isFeatured = true;
        if (action === 'UNFEATURE') data.isFeatured = false;
        if (action === 'HIDE') { data.isHidden = true; data.suspendedReason = reason; }
        if (action === 'UNHIDE') { data.isHidden = false; data.suspendedReason = null; }
        if (action === 'SUSPEND') { data.status = 'SUSPENDED'; data.suspendedReason = reason; }
        if (action === 'REACTIVATE') { data.status = 'ACTIVE'; data.suspendedReason = null; }
        updated = await prisma.scorerListing.update({ where: { id }, data });
      } else if (type === 'athletes') {
        const data: any = {};
        if (action === 'VERIFY') { data.isVerified = true; data.identityVerified = true; }
        if (action === 'HIDE') data.isPublic = false;
        if (action === 'UNHIDE' || action === 'REACTIVATE') data.isPublic = true;
        updated = await prisma.athleteProfile.update({ where: { id }, data });
      } else if (type === 'tournaments') {
        const data: any = {};
        if (action === 'FEATURE') data.isFeatured = true;
        if (action === 'UNFEATURE') data.isFeatured = false;
        if (action === 'HIDE') { data.isHidden = true; data.suspendedReason = reason; }
        if (action === 'UNHIDE') { data.isHidden = false; data.suspendedReason = null; }
        if (action === 'SUSPEND') { data.status = 'SUSPENDED'; data.suspendedReason = reason; }
        if (action === 'REACTIVATE') { data.status = 'UPCOMING'; data.suspendedReason = null; }
        updated = await prisma.tournament.update({ where: { id }, data });
      } else if (type === 'events' || type === 'camps' || type === 'courses' || type === 'facilities') {
        const data: any = {};
        if (action === 'FEATURE') data.isFeatured = true;
        if (action === 'UNFEATURE') data.isFeatured = false;
        if (action === 'HIDE') { data.isHidden = true; data.suspendedReason = reason; }
        if (action === 'UNHIDE') { data.isHidden = false; data.suspendedReason = null; }
        if (action === 'SUSPEND') { data.status = 'SUSPENDED'; data.suspendedReason = reason; }
        if (action === 'REACTIVATE') { data.status = type === 'events' ? 'UPCOMING' : type === 'courses' ? 'PUBLISHED' : 'OPEN'; data.suspendedReason = null; }
        if (type === 'events') updated = await prisma.sportsEvent.update({ where: { id }, data });
        else if (type === 'camps') updated = await prisma.camp.update({ where: { id }, data });
        else if (type === 'courses') updated = await prisma.trainingCourse.update({ where: { id }, data });
        else updated = await prisma.sportsFacility.update({ where: { id }, data });
      }

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: `ADMIN_ENTITY_${action}`,
        resourceType: type,
        resourceId: id,
        details: { action, reason: reason || null },
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async triggerUserPasswordReset(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const updated = await prisma.user.update({
        where: { id },
        data: { passwordResetRequestedAt: new Date() },
        select: { id: true, fullName: true, email: true, passwordResetRequestedAt: true },
      });

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'ADMIN_USER_PASSWORD_RESET_TRIGGERED',
        resourceType: 'User',
        resourceId: id,
        details: { triggeredBy: req.user?.fullName },
      });

      await createNotification({
        userId: id,
        type: 'SYSTEM',
        title: 'Password Reset Requested',
        message: 'An administrator has triggered a password reset for your account. Please update your password on next sign-in.',
        linkUrl: '/profile',
      });

      res.json({ success: true, data: updated, message: 'Password reset triggered and user notified.' });
    } catch (err) {
      next(err);
    }
  }

  // --- PHASE 6: HOMEPAGE CURATION, BANNERS, LIVE TICKER & MASTER DATA ---
  async getAdminCuration(_req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      await ensureCurationDefaults();
      const [sections, banners, tickerRow, tournaments, articles, academies, athletes, masterData] = await Promise.all([
        prisma.homepageSectionConfig.findMany({ orderBy: { orderIndex: 'asc' } }),
        prisma.homepageBanner.findMany({ orderBy: [{ orderIndex: 'asc' }, { createdAt: 'desc' }] }),
        prisma.homepageCurationSetting.findUnique({ where: { key: 'LIVE_TICKER' } }),
        prisma.tournament.findMany({
          where: { isHidden: false },
          orderBy: [{ isFeatured: 'desc' }, { featuredOrder: 'asc' }, { createdAt: 'desc' }],
          select: { id: true, title: true, sport: true, isFeatured: true, featuredOrder: true, status: true },
          take: 100,
        }),
        prisma.newsArticle.findMany({
          where: { status: 'PUBLISHED' },
          orderBy: [{ isFeatured: 'desc' }, { featuredOrder: 'asc' }, { publishedAt: 'desc' }],
          select: { id: true, title: true, sport: true, category: true, isFeatured: true, featuredOrder: true },
          take: 100,
        }),
        prisma.academy.findMany({
          where: { verificationStatus: 'APPROVED' },
          orderBy: [{ isFeatured: 'desc' }, { featuredOrder: 'asc' }, { rating: 'desc' }],
          select: { id: true, name: true, isFeatured: true, featuredOrder: true },
          take: 100,
        }),
        prisma.athleteProfile.findMany({
          where: { isPublic: true },
          orderBy: [{ isFeatured: 'desc' }, { featuredOrder: 'asc' }, { isVerified: 'desc' }],
          select: { id: true, displayName: true, athleteCode: true, isFeatured: true, featuredOrder: true, isVerified: true },
          take: 100,
        }),
        prisma.masterDataItem.findMany({ orderBy: [{ category: 'asc' }, { orderIndex: 'asc' }, { label: 'asc' }] }),
      ]);

      let ticker = { enabled: true, maxItems: 8, speedSec: 28 };
      if (tickerRow?.valueJson) {
        try { ticker = { ...ticker, ...JSON.parse(tickerRow.valueJson) }; } catch {}
      }

      res.json({
        success: true,
        data: { sections, banners, ticker, tournaments, articles, academies, athletes, masterData },
      });
    } catch (err) {
      next(err);
    }
  }

  async saveHomepageSections(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { sections } = z.object({
        sections: z.array(z.object({
          sectionKey: z.string(),
          title: z.string().min(1),
          isEnabled: z.boolean(),
          orderIndex: z.number().int().min(0),
        })),
      }).parse(req.body);

      await prisma.$transaction(
        sections.map((s) =>
          prisma.homepageSectionConfig.upsert({
            where: { sectionKey: s.sectionKey },
            update: { title: s.title, isEnabled: s.isEnabled, orderIndex: s.orderIndex },
            create: s,
          })
        )
      );

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'HOMEPAGE_SECTIONS_UPDATED',
        resourceType: 'HomepageSectionConfig',
        details: { count: sections.length, order: sections.map((s) => `${s.sectionKey}:${s.isEnabled ? 'ON' : 'OFF'}`) },
      });

      const updated = await prisma.homepageSectionConfig.findMany({ orderBy: { orderIndex: 'asc' } });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async saveLiveTickerSettings(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const ticker = z.object({
        enabled: z.boolean(),
        maxItems: z.number().int().min(1).max(30),
        speedSec: z.number().int().min(8).max(120),
      }).parse(req.body);

      await prisma.homepageCurationSetting.upsert({
        where: { key: 'LIVE_TICKER' },
        update: { valueJson: JSON.stringify(ticker) },
        create: { key: 'LIVE_TICKER', valueJson: JSON.stringify(ticker) },
      });

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'LIVE_TICKER_UPDATED',
        resourceType: 'HomepageCurationSetting',
        resourceId: 'LIVE_TICKER',
        details: ticker,
      });

      res.json({ success: true, data: ticker });
    } catch (err) {
      next(err);
    }
  }

  async saveFeaturedOrder(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { kind } = req.params;
      const { ids } = z.object({ ids: z.array(z.string()) }).parse(req.body);

      if (kind === 'tournaments') {
        await prisma.$transaction([
          prisma.tournament.updateMany({ data: { isFeatured: false, featuredOrder: 0 } }),
          ...ids.map((id, idx) => prisma.tournament.update({ where: { id }, data: { isFeatured: true, featuredOrder: idx + 1 } })),
        ]);
      } else if (kind === 'articles') {
        await prisma.$transaction([
          prisma.newsArticle.updateMany({ data: { isFeatured: false, featuredOrder: 0 } }),
          ...ids.map((id, idx) => prisma.newsArticle.update({ where: { id }, data: { isFeatured: true, featuredOrder: idx + 1 } })),
        ]);
      } else if (kind === 'academies') {
        await prisma.$transaction([
          prisma.academy.updateMany({ data: { isFeatured: false, featuredOrder: 0 } }),
          ...ids.map((id, idx) => prisma.academy.update({ where: { id }, data: { isFeatured: true, featuredOrder: idx + 1 } })),
        ]);
      } else if (kind === 'athletes') {
        await prisma.$transaction([
          prisma.athleteProfile.updateMany({ data: { isFeatured: false, featuredOrder: 0 } }),
          ...ids.map((id, idx) => prisma.athleteProfile.update({ where: { id }, data: { isFeatured: true, featuredOrder: idx + 1 } })),
        ]);
      } else {
        return res.status(400).json({ success: false, error: { code: 'INVALID_KIND', message: `Unsupported featured kind: ${kind}` } });
      }

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: `FEATURED_${kind.toUpperCase()}_REORDERED`,
        resourceType: kind,
        details: { orderedIds: ids },
      });

      res.json({ success: true, data: { kind, ids } });
    } catch (err) {
      next(err);
    }
  }

  async createBanner(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const b = z.object({
        title: z.string().min(1),
        imageUrl: z.string().min(1),
        linkUrl: z.string().optional().nullable(),
        position: z.enum(['HERO_TOP', 'MID_PAGE', 'FOOTER_STRIP']).default('HERO_TOP'),
        audience: z.enum(['ALL', 'ATHLETES', 'PARENTS', 'ACADEMIES']).default('ALL'),
        startsAt: z.string().optional().nullable(),
        endsAt: z.string().optional().nullable(),
        isActive: z.boolean().default(true),
        orderIndex: z.number().int().default(0),
      }).parse(req.body);

      const created = await prisma.homepageBanner.create({
        data: {
          title: b.title,
          imageUrl: b.imageUrl,
          linkUrl: b.linkUrl || null,
          position: b.position,
          audience: b.audience,
          startsAt: b.startsAt ? new Date(b.startsAt) : null,
          endsAt: b.endsAt ? new Date(b.endsAt) : null,
          isActive: b.isActive,
          orderIndex: b.orderIndex,
        },
      });

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'HOMEPAGE_BANNER_CREATED',
        resourceType: 'HomepageBanner',
        resourceId: created.id,
        details: { title: created.title, position: created.position },
      });

      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }

  async updateBanner(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const b = req.body || {};
      const updated = await prisma.homepageBanner.update({
        where: { id },
        data: {
          ...(b.title !== undefined && { title: b.title }),
          ...(b.imageUrl !== undefined && { imageUrl: b.imageUrl }),
          ...(b.linkUrl !== undefined && { linkUrl: b.linkUrl || null }),
          ...(b.position !== undefined && { position: b.position }),
          ...(b.audience !== undefined && { audience: b.audience }),
          ...(b.startsAt !== undefined && { startsAt: b.startsAt ? new Date(b.startsAt) : null }),
          ...(b.endsAt !== undefined && { endsAt: b.endsAt ? new Date(b.endsAt) : null }),
          ...(b.isActive !== undefined && { isActive: Boolean(b.isActive) }),
          ...(b.orderIndex !== undefined && { orderIndex: Number(b.orderIndex) }),
        },
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async deleteBanner(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      await prisma.homepageBanner.delete({ where: { id } });
      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'HOMEPAGE_BANNER_DELETED',
        resourceType: 'HomepageBanner',
        resourceId: id,
      });
      res.json({ success: true, message: 'Banner deleted' });
    } catch (err) {
      next(err);
    }
  }

  async createMasterDataItem(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const b = z.object({
        category: z.enum(['SPORT', 'ARTICLE_CATEGORY', 'CHENNAI_AREA', 'AGE_GROUP']),
        label: z.string().trim().min(1),
        value: z.string().trim().optional(),
        orderIndex: z.number().int().default(0),
      }).parse(req.body);

      const created = await prisma.masterDataItem.create({
        data: {
          category: b.category,
          label: b.label,
          value: b.value || b.label,
          orderIndex: b.orderIndex,
          isActive: true,
        },
      });

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'MASTER_DATA_CREATED',
        resourceType: 'MasterDataItem',
        resourceId: created.id,
        details: { category: created.category, label: created.label },
      });

      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }

  async updateMasterDataItem(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const b = req.body || {};
      const updated = await prisma.masterDataItem.update({
        where: { id },
        data: {
          ...(b.label !== undefined && { label: b.label }),
          ...(b.value !== undefined && { value: b.value }),
          ...(b.orderIndex !== undefined && { orderIndex: Number(b.orderIndex) }),
          ...(b.isActive !== undefined && { isActive: Boolean(b.isActive) }),
        },
      });

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'MASTER_DATA_UPDATED',
        resourceType: 'MasterDataItem',
        resourceId: id,
        details: b,
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async deleteMasterDataItem(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      await prisma.masterDataItem.delete({ where: { id } });
      res.json({ success: true, message: 'Master data item deleted' });
    } catch (err) {
      next(err);
    }
  }

  // --- PHASE 7: SETTINGS, PLANS, BROADCASTS, RBAC, AUDIT LOGS, EXPORTS & SYSTEM HEALTH ---
  async getAdminSettings(_req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const dbStart = Date.now();
      await prisma.$queryRaw`SELECT 1`;
      const dbLatencyMs = Date.now() - dbStart;

      const [settings, plans, templates, broadcastLogs] = await Promise.all([
        getAllSettingsMap(),
        prisma.subscriptionPlan.findMany({ orderBy: { priceInr: 'asc' } }),
        prisma.notificationTemplate.findMany({ orderBy: { key: 'asc' } }),
        prisma.broadcastLog.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
      ]);

      res.json({
        success: true,
        data: {
          settings,
          plans,
          templates,
          broadcastLogs,
          systemHealth: {
            api: 'UP',
            database: 'UP',
            dbLatencyMs,
            storage: 'LOCAL_DISK_OK',
            freeMemMb: Math.round(os.freemem() / (1024 * 1024)),
            uptimeSec: Math.floor(process.uptime()),
            nodeVersion: process.version,
          },
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async saveAdminSettingGroup(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { group } = req.params;
      if (!DEFAULT_PLATFORM_SETTINGS[group]) {
        return res.status(400).json({ success: false, error: { code: 'INVALID_GROUP', message: `Unknown settings group: ${group}` } });
      }
      if (group === 'rbacMatrix' && req.user?.role !== 'SUPER_ADMIN') {
        return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Only SUPER_ADMIN can edit the RBAC permissions matrix.' } });
      }

      const payload = req.body && typeof req.body === 'object' ? req.body : {};
      const existing = await prisma.platformSetting.findUnique({ where: { key: group } });
      const prevVal = existing?.valueJson ? JSON.parse(existing.valueJson) : DEFAULT_PLATFORM_SETTINGS[group];

      // Strict validation for animation kill-switch / per-sport toggles (Phase 1)
      let merged: Record<string, any> = { ...prevVal, ...payload };
      if (group === 'animations') {
        const validIntensity = ['Full', 'Subtle', 'Off'];
        if (payload.defaultIntensity !== undefined && !validIntensity.includes(String(payload.defaultIntensity))) {
          return res.status(400).json({
            success: false,
            error: { code: 'INVALID_INTENSITY', message: 'defaultIntensity must be Full, Subtle, or Off.' },
          });
        }
        if (payload.globalEnabled !== undefined && typeof payload.globalEnabled !== 'boolean') {
          return res.status(400).json({
            success: false,
            error: { code: 'INVALID_GLOBAL_ENABLED', message: 'globalEnabled must be a boolean.' },
          });
        }
        const mergedSports = { ...(prevVal.sports || {}) };
        if (payload.sports && typeof payload.sports === 'object') {
          for (const [sportKey, flag] of Object.entries(payload.sports)) {
            if (typeof flag !== 'boolean') {
              return res.status(400).json({
                success: false,
                error: { code: 'INVALID_SPORT_FLAG', message: `Sport flag '${sportKey}' must be a boolean.` },
              });
            }
            mergedSports[sportKey.toLowerCase().replace(/\s+/g, '')] = flag;
          }
        }
        merged = {
          globalEnabled: payload.globalEnabled ?? prevVal.globalEnabled ?? true,
          defaultIntensity: payload.defaultIntensity ?? prevVal.defaultIntensity ?? 'Full',
          sports: mergedSports,
        };
      }

      await prisma.platformSetting.upsert({
        where: { key: group },
        update: { valueJson: JSON.stringify(merged), updatedByUserId: req.user?.userId || null },
        create: { key: group, group, valueJson: JSON.stringify(merged), updatedByUserId: req.user?.userId || null },
      });

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: `SETTINGS_${group.toUpperCase()}_UPDATED`,
        resourceType: 'PlatformSetting',
        resourceId: group,
        details: { previous: prevVal, next: merged },
      });

      res.json({ success: true, data: merged });
    } catch (err) {
      next(err);
    }
  }

  async updateSubscriptionPlan(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const body = z.object({
        priceInr: z.number().int().min(0).optional(),
        maxLocations: z.number().int().min(1).optional(),
        maxCoaches: z.number().int().min(1).optional(),
        hasPriorityListing: z.boolean().optional(),
        isActive: z.boolean().optional(),
      }).parse(req.body);

      const prev = await prisma.subscriptionPlan.findUnique({ where: { id } });
      if (!prev) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Plan not found' } });

      const updated = await prisma.subscriptionPlan.update({
        where: { id },
        data: body,
      });

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'SUBSCRIPTION_PLAN_UPDATED',
        resourceType: 'SubscriptionPlan',
        resourceId: id,
        details: { tier: prev.tier, previous: { maxLocations: prev.maxLocations, maxCoaches: prev.maxCoaches, priceInr: prev.priceInr }, next: body },
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async upsertNotificationTemplate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const b = z.object({
        key: z.string().trim().min(2),
        channel: z.enum(['EMAIL', 'WHATSAPP', 'IN_APP']),
        subject: z.string().optional().nullable(),
        body: z.string().trim().min(2),
        isActive: z.boolean().default(true),
      }).parse(req.body);

      const saved = await prisma.notificationTemplate.upsert({
        where: { key: b.key },
        update: { channel: b.channel, subject: b.subject || null, body: b.body, isActive: b.isActive },
        create: { key: b.key, channel: b.channel, subject: b.subject || null, body: b.body, isActive: b.isActive },
      });

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'NOTIFICATION_TEMPLATE_SAVED',
        resourceType: 'NotificationTemplate',
        resourceId: saved.id,
        details: { key: saved.key, channel: saved.channel },
      });

      res.json({ success: true, data: saved });
    } catch (err) {
      next(err);
    }
  }

  async sendAdminBroadcast(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const b = z.object({
        segment: z.enum(['ALL', 'ACADEMY_OWNER', 'COACH', 'ATHLETE', 'TOURNAMENT_ORGANISER', 'PARENT']),
        channel: z.enum(['IN_APP', 'EMAIL', 'WHATSAPP']).default('IN_APP'),
        templateKey: z.string().optional().nullable(),
        title: z.string().trim().min(2),
        message: z.string().trim().min(2),
        preview: z.boolean().optional().default(false),
      }).parse(req.body);

      const where = b.segment === 'ALL' ? { status: 'ACTIVE' } : { status: 'ACTIVE', role: b.segment };
      const recipients = await prisma.user.findMany({
        where,
        select: { id: true, fullName: true, email: true, role: true },
        take: 500,
      });

      if (b.preview) {
        return res.json({
          success: true,
          data: {
            preview: true,
            segment: b.segment,
            channel: b.channel,
            recipientCount: recipients.length,
            sampleRecipients: recipients.slice(0, 5),
            renderedTitle: b.title,
            renderedMessage: b.message,
          },
        });
      }

      if (recipients.length > 0) {
        await prisma.notification.createMany({
          data: recipients.map((u) => ({
            userId: u.id,
            type: 'SYSTEM',
            title: b.title,
            message: b.message,
            linkUrl: '/',
          })),
        });
      }

      const log = await prisma.broadcastLog.create({
        data: {
          segment: b.segment,
          channel: b.channel,
          templateKey: b.templateKey || null,
          title: b.title,
          message: b.message,
          recipientCount: recipients.length,
          sentByUserId: req.user?.userId || null,
        },
      });

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'ADMIN_BROADCAST_SENT',
        resourceType: 'BroadcastLog',
        resourceId: log.id,
        details: { segment: b.segment, channel: b.channel, recipientCount: recipients.length },
      });

      res.status(201).json({ success: true, data: log });
    } catch (err) {
      next(err);
    }
  }

  async getAuditLogs(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const q = String(req.query.q || '').trim().toLowerCase();
      const resourceType = String(req.query.resourceType || '').trim();
      const format = String(req.query.format || '').trim().toLowerCase();

      const logs = await prisma.auditLog.findMany({
        where: resourceType && resourceType !== 'ALL' ? { resourceType } : undefined,
        include: { user: { select: { fullName: true, role: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        take: 300,
      });

      const filtered = q
        ? logs.filter((l) =>
            `${l.action} ${l.resourceType} ${l.resourceId || ''} ${l.user?.fullName || ''} ${l.detailsJson || ''}`.toLowerCase().includes(q)
          )
        : logs;

      if (format === 'csv') {
        const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const csv = [
          'id,createdAt,action,resourceType,resourceId,actorName,actorRole,details',
          ...filtered.map((l) =>
            [l.id, l.createdAt.toISOString(), l.action, l.resourceType, l.resourceId || '', l.user?.fullName || '', l.user?.role || '', l.detailsJson || '']
              .map(esc)
              .join(',')
          ),
        ].join('\n');
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="sports-ghuru-audit-logs.csv"`);
        return res.send(csv);
      }

      res.json({ success: true, data: filtered });
    } catch (err) {
      next(err);
    }
  }

  async exportPlatformDataset(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { dataset } = req.params;
      let rows: any[] = [];
      if (dataset === 'users') {
        rows = await prisma.user.findMany({
          select: { id: true, fullName: true, email: true, phone: true, role: true, status: true, lastLoginAt: true, createdAt: true },
          take: 1000,
        });
      } else if (dataset === 'enquiries') {
        rows = await prisma.trialRequest.findMany({ take: 1000 });
      } else if (dataset === 'articles') {
        rows = await prisma.newsArticle.findMany({
          select: { id: true, title: true, slug: true, sport: true, category: true, status: true, viewsCount: true, publishedAt: true },
          take: 1000,
        });
      } else {
        return res.status(400).json({ success: false, error: { code: 'INVALID_DATASET', message: `Unknown export dataset: ${dataset}` } });
      }

      const keys = rows.length > 0 ? Object.keys(rows[0]) : ['empty'];
      const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const csv = [
        keys.join(','),
        ...rows.map((r) => keys.map((k) => esc(r[k] instanceof Date ? r[k].toISOString() : r[k])).join(',')),
      ].join('\n');

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: `DATA_EXPORT_${dataset.toUpperCase()}`,
        resourceType: 'Export',
        details: { rowCount: rows.length },
      });

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="sports-ghuru-${dataset}-export.csv"`);
      res.send(csv);
    } catch (err) {
      next(err);
    }
  }

  // --- AI LOGO STUDIO ADMIN CONTROLS ---
  async getAdminAiLogos(_req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const [assets, config] = await Promise.all([
        prisma.aiLogoAsset.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
        getAiLogoConfig(),
      ]);
      res.json({ success: true, data: { assets, config } });
    } catch (err) {
      next(err);
    }
  }

  async moderateAiLogo(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { moderationStatus } = z.object({
        moderationStatus: z.enum(['APPROVED', 'PENDING', 'FLAGGED', 'REJECTED']),
      }).parse(req.body);

      const updated = await prisma.aiLogoAsset.update({
        where: { id },
        data: { moderationStatus },
      });

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'AI_LOGO_MODERATED',
        resourceType: 'AiLogoAsset',
        resourceId: id,
        details: { moderationStatus },
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async saveAiLogoConfig(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const cfg = z.object({
        dailyLimitPerUser: z.number().int().min(1).max(500),
        moderationRequired: z.boolean(),
        enabledStyles: z.array(z.string()).min(1),
      }).parse(req.body);

      await prisma.platformSetting.upsert({
        where: { key: 'aiLogoConfig' },
        update: { valueJson: JSON.stringify(cfg), updatedByUserId: req.user?.userId || null },
        create: { key: 'aiLogoConfig', group: 'aiLogoConfig', valueJson: JSON.stringify(cfg), updatedByUserId: req.user?.userId || null },
      });

      await recordAuditLog({
        userId: req.user?.userId || null,
        action: 'AI_LOGO_CONFIG_UPDATED',
        resourceType: 'PlatformSetting',
        resourceId: 'aiLogoConfig',
        details: cfg,
      });

      res.json({ success: true, data: cfg });
    } catch (err) {
      next(err);
    }
  }

  // --- PHASE 9: GROWTH FUNNEL & TRUST / FAKE-SCORE / DISPUTE CENTRE ---
  async getGrowthAndTrustCentre(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const [
        enquiriesTotal,
        approvedTrials,
        enrolledAdmissions,
        recentTrials,
        draftsTotal,
        publishedTotal,
        completedTotal,
        recentTournaments,
        articlesPublished,
        aiDraftsPending,
        sharesAndBroadcasts,
        aiLogosPending,
        allUsersPhones,
        completedMatches,
        openMatchDisputes,
        openContentReports,
      ] = await Promise.all([
        prisma.trialRequest.count(),
        prisma.trialRequest.count({ where: { status: { in: ['APPROVED', 'TRIAL_SCHEDULED'] } } }),
        prisma.trialRequest.count({ where: { status: 'ENROLLED' } }),
        prisma.trialRequest.findMany({ orderBy: { createdAt: 'desc' }, take: 15, select: { id: true, participantName: true, sport: true, status: true, createdAt: true } }),
        prisma.tournament.count({ where: { status: 'DRAFT' } }),
        prisma.tournament.count({ where: { status: { in: ['OPEN', 'LIVE', 'COMPLETED'] } } }),
        prisma.tournament.count({ where: { status: 'COMPLETED' } }),
        prisma.tournament.findMany({ orderBy: { createdAt: 'desc' }, take: 15, select: { id: true, title: true, sport: true, status: true, createdAt: true } }),
        prisma.newsArticle.count({ where: { status: 'PUBLISHED' } }),
        prisma.newsArticle.count({ where: { status: 'IN_REVIEW' } }),
        prisma.auditLog.count({ where: { action: { in: ['TOURNAMENT_WHATSAPP_BROADCAST', 'SCORECARD_SHARE'] } } }),
        prisma.aiLogoAsset.count({ where: { moderationStatus: 'PENDING' } }).catch(() => 0),
        prisma.user.findMany({ select: { id: true, fullName: true, email: true, phone: true } }),
        prisma.scoringMatch.findMany({
          where: { status: 'COMPLETED' },
          orderBy: { updatedAt: 'desc' },
          take: 100,
          include: { _count: { select: { events: true } } },
        }),
        prisma.matchReport.findMany({
          where: { status: 'OPEN' },
          orderBy: { createdAt: 'desc' },
          take: 50,
        }),
        prisma.contentReport.findMany({ where: { status: 'OPEN' }, orderBy: { createdAt: 'desc' }, take: 50 }),
      ]);

      // Duplicate phone detection
      const phoneBuckets = new Map<string, Array<{ id: string; fullName: string; email: string }>>();
      for (const u of allUsersPhones) {
        const clean = String(u.phone || '').replace(/\D/g, '').slice(-10);
        if (!clean) continue;
        const arr = phoneBuckets.get(clean) || [];
        arr.push({ id: u.id, fullName: u.fullName, email: u.email });
        phoneBuckets.set(clean, arr);
      }
      const duplicateAccounts = Array.from(phoneBuckets.entries())
        .filter(([, users]) => users.length > 1)
        .map(([phoneSuffix, users]) => ({ phoneMasked: `******${phoneSuffix.slice(-4)}`, count: users.length, users }));

      // Suspicious / fake-score detection
      const suspiciousMatches = completedMatches
        .map((m) => {
          const reasons: string[] = [];
          if ((m._count?.events || 0) === 0 && !m.isVerified) {
            reasons.push('Completed match has 0 recorded scoring events');
          }
          let st: any = {};
          try { st = JSON.parse(m.stateJson || '{}'); } catch { /* ignore */ }
          const runs = Number(st?.runs ?? st?.homeScore ?? 0);
          const away = Number(st?.awayScore ?? 0);
          if (runs < 0 || away < 0) reasons.push('Negative score detected');
          if (m.sport?.toLowerCase() === 'football' && (runs > 25 || away > 25)) {
            reasons.push('Implausible Football score (>25 goals)');
          }
          if (m.sport?.toLowerCase() === 'cricket' && runs > 450) {
            reasons.push('Extreme Cricket total (>450 runs) — verify scorecard');
          }
          return reasons.length > 0
            ? { id: m.id, title: m.title, sport: m.sport, isVerified: m.isVerified, eventsCount: m._count?.events || 0, reasons }
            : null;
        })
        .filter(Boolean);

      res.json({
        success: true,
        data: {
          funnel: {
            trials: { enquiriesTotal, approvedTrials, enrolledAdmissions, items: recentTrials },
            tournaments: { draftsTotal, publishedTotal, completedTotal, items: recentTournaments },
            content: { articlesPublished, aiDraftsPending, sharesAndBroadcasts, aiLogosPending },
          },
          trust: {
            duplicateAccounts,
            suspiciousMatches,
            openMatchDisputes,
            openContentReports,
          },
        },
      });
    } catch (err) {
      next(err);
    }
  }
}

