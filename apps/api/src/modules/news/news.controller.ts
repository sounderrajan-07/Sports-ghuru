import { Request, Response, NextFunction } from 'express';
import { prisma, withPrismaRetry } from '../../utils/prisma.js';

export class NewsController {
  async getNews(req: Request, res: Response, next: NextFunction) {
    try {
      const sport = req.query.sport as string | undefined;
      const category = req.query.category as string | undefined;
      const search = req.query.search as string | undefined;
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 10;
      const skip = (page - 1) * limit;

      const where: any = {};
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
          orderBy: { publishedAt: 'desc' },
        }),
      ]);

      const formatted = articles.map((a) => ({
        ...a,
        tags: JSON.parse(a.tagsJson || '[]'),
      }));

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
      const breaking = await withPrismaRetry(() =>
        prisma.newsArticle.findMany({
          where: { isBreaking: true },
          take: 5,
          orderBy: { publishedAt: 'desc' },
        })
      );

      res.json({
        success: true,
        data: breaking,
      });
    } catch (err) {
      next(err);
    }
  }

  async getTrendingNews(req: Request, res: Response, next: NextFunction) {
    try {
      const trending = await prisma.newsArticle.findMany({
        where: { isTrending: true },
        take: 6,
        orderBy: [{ viewsCount: 'desc' }, { publishedAt: 'desc' }],
      });

      const formatted = trending.map((a) => ({
        ...a,
        tags: JSON.parse(a.tagsJson || '[]'),
      }));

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
      const { slug } = req.params;
      const article = await prisma.newsArticle.findUnique({
        where: { slug },
      });

      if (!article) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'News article not found' },
        });
      }

      // Increment view count
      await prisma.newsArticle.update({
        where: { id: article.id },
        data: { viewsCount: { increment: 1 } },
      });

      // Related articles in same sport
      const related = await prisma.newsArticle.findMany({
        where: {
          sport: article.sport,
          id: { not: article.id },
        },
        take: 4,
        orderBy: { publishedAt: 'desc' },
      });

      res.json({
        success: true,
        data: {
          ...article,
          tags: JSON.parse(article.tagsJson || '[]'),
          related: related.map((r) => ({
            ...r,
            tags: JSON.parse(r.tagsJson || '[]'),
          })),
        },
      });
    } catch (err) {
      next(err);
    }
  }
}

