import { Request, Response, NextFunction } from 'express';
import { prisma, withPrismaRetry } from '../../utils/prisma.js';
import { recordAuditLog } from '../../utils/audit.js';

export async function publishDueScheduledArticles() {
  const now = new Date();
  const due = await prisma.newsArticle.findMany({
    where: { status: 'SCHEDULED', scheduledAt: { lte: now } },
    select: { id: true, title: true },
  });
  if (due.length === 0) return 0;
  for (const item of due) {
    await prisma.newsArticle.update({
      where: { id: item.id },
      data: { status: 'PUBLISHED', publishedAt: now },
    });
    await recordAuditLog({
      action: 'AUTO_PUBLISH_SCHEDULED_ARTICLE',
      resourceType: 'NewsArticle',
      resourceId: item.id,
      details: { title: item.title },
    });
  }
  return due.length;
}

function sanitizePublicArticle(a: any) {
  const tamilReady = a.tamilStatus === 'APPROVED';
  return {
    ...a,
    titleTa: tamilReady ? a.titleTa : null,
    subtitleTa: tamilReady ? a.subtitleTa : null,
    summaryTa: tamilReady ? a.summaryTa : null,
    contentTa: tamilReady ? a.contentTa : null,
    tags: (() => { try { return JSON.parse(a.tagsJson || '[]'); } catch { return []; } })(),
    sportTags: (() => { try { return JSON.parse(a.sportTagsJson || '[]'); } catch { return []; } })(),
    areaTags: (() => { try { return JSON.parse(a.areaTagsJson || '[]'); } catch { return []; } })(),
  };
}

export class NewsController {
  async getNews(req: Request, res: Response, next: NextFunction) {
    try {
      await publishDueScheduledArticles();
      const sport = req.query.sport as string | undefined;
      const category = req.query.category as string | undefined;
      const search = req.query.search as string | undefined;
      const featuredOnly = req.query.featured === 'true';
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 10;
      const skip = (page - 1) * limit;

      const where: any = { status: 'PUBLISHED' };
      if (featuredOnly) where.isFeatured = true;
      if (sport && sport !== 'ALL') {
        if (sport === 'GIRLS_SPORTS' || sport === 'WOMEN') {
          where.OR = [
            { title: { contains: 'Women' } },
            { title: { contains: 'Girl' } },
            { title: { contains: 'WPL' } },
            { title: { contains: 'IWL' } },
            { summary: { contains: 'Women' } },
            { summary: { contains: 'Girl' } },
            { tagsJson: { contains: 'Women' } },
            { tagsJson: { contains: 'Girls' } },
            { tagsJson: { contains: 'WPL' } },
          ];
        } else {
          where.sport = sport;
        }
      }
      if (category && category !== 'ALL') where.category = category;
      if (search) {
        where.OR = [
          { title: { contains: search, mode: 'insensitive' } },
          { summary: { contains: search, mode: 'insensitive' } },
          { content: { contains: search, mode: 'insensitive' } },
        ];
      }

      const [total, articles] = await Promise.all([
        prisma.newsArticle.count({ where }),
        prisma.newsArticle.findMany({
          where,
          skip,
          take: limit,
          orderBy: [{ isFeatured: 'desc' }, { featuredOrder: 'asc' }, { publishedAt: 'desc' }],
        }),
      ]);

      const formatted = articles.map(sanitizePublicArticle);

      res.json({
        success: true,
        data: formatted,
        meta: {
          total,
          page,
          limit,
          pages: Math.ceil(total / limit),
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async getBreakingNews(req: Request, res: Response, next: NextFunction) {
    try {
      await publishDueScheduledArticles();
      const now = new Date();
      const breaking = await withPrismaRetry(() =>
        prisma.newsArticle.findMany({
          where: {
            isBreaking: true,
            status: 'PUBLISHED',
            OR: [{ breakingExpiresAt: null }, { breakingExpiresAt: { gt: now } }],
          },
          take: 5,
          orderBy: { publishedAt: 'desc' },
        })
      );

      res.json({
        success: true,
        data: breaking.map(sanitizePublicArticle),
      });
    } catch (err) {
      next(err);
    }
  }

  async getTrendingNews(req: Request, res: Response, next: NextFunction) {
    try {
      await publishDueScheduledArticles();
      const trending = await prisma.newsArticle.findMany({
        where: {
          status: 'PUBLISHED',
          OR: [{ trendingOverride: true }, { trendingOverride: null }],
        },
        take: 6,
        orderBy: [{ viewsCount: 'desc' }, { publishedAt: 'desc' }],
      });

      const formatted = trending.map(sanitizePublicArticle);

      res.json({
        success: true,
        data: formatted,
      });
    } catch (err) {
      next(err);
    }
  }

  async getNewsBySlug(req: Request, res: Response, next: NextFunction) {
    try {
      await publishDueScheduledArticles();
      const { slug } = req.params;
      const article = await prisma.newsArticle.findUnique({
        where: { slug },
      });

      if (!article) {
        const redirect = await prisma.newsSlugRedirect.findUnique({
          where: { oldSlug: slug },
          include: { article: true },
        });
        if (redirect?.article && redirect.article.status === 'PUBLISHED') {
          return res.json({
            success: true,
            data: { redirectToSlug: redirect.article.slug },
          });
        }
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'News article not found' },
        });
      }

      if (article.status !== 'PUBLISHED') {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'News article not found' },
        });
      }

      const isNewReader = req.headers['x-sg-new-reader'] === '1' || req.query.newReader === '1';
      // Increment view count (and uniqueReadersCount when new reader flag is sent)
      const updated = await prisma.newsArticle.update({
        where: { id: article.id },
        data: {
          viewsCount: { increment: 1 },
          ...(isNewReader ? { uniqueReadersCount: { increment: 1 } } : {}),
        },
      });

      // Related articles in same sport
      const related = await prisma.newsArticle.findMany({
        where: {
          sport: article.sport,
          status: 'PUBLISHED',
          id: { not: article.id },
        },
        take: 4,
        orderBy: { publishedAt: 'desc' },
      });

      res.json({
        success: true,
        data: {
          ...sanitizePublicArticle(updated),
          related: related.map(sanitizePublicArticle),
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async recordShare(req: Request, res: Response, next: NextFunction) {
    try {
      const article = await prisma.newsArticle.findUnique({ where: { slug: req.params.slug } });
      if (!article || article.status !== 'PUBLISHED') {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Article not found' } });
      }
      const updated = await prisma.newsArticle.update({
        where: { id: article.id },
        data: { sharesCount: { increment: 1 } },
        select: { id: true, sharesCount: true },
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
}

