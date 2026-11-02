import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../utils/prisma.js';

export class ScoresController {
  async getLiveScores(req: Request, res: Response, next: NextFunction) {
    try {
      const sport = req.query.sport as string | undefined;
      const status = req.query.status as string | undefined;

      const where: any = {};
      if (sport && sport !== 'ALL') where.sport = sport;
      if (status && status !== 'ALL') where.status = status;

      const matches = await prisma.liveMatch.findMany({
        where,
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

  async getMatchById(req: Request, res: Response, next: NextFunction) {
    try {
      const match = await prisma.liveMatch.findUnique({
        where: { id: req.params.id },
      });

      if (!match) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Match not found' },
        });
      }

      res.json({
        success: true,
        data: match,
      });
    } catch (err) {
      next(err);
    }
  }
}

