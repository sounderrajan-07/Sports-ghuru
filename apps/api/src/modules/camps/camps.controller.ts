import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../utils/prisma.js';

export class CampsController {
  async getCamps(req: Request, res: Response, next: NextFunction) {
    try {
      const sport = req.query.sport as string | undefined;
      const where: any = { status: 'OPEN' };
      if (sport) where.sport = sport;

      const camps = await prisma.camp.findMany({
        where,
        orderBy: { startDate: 'asc' },
      });

      res.json({
        success: true,
        data: camps,
      });
    } catch (err) {
      next(err);
    }
  }

  async getCampById(req: Request, res: Response, next: NextFunction) {
    try {
      const camp = await prisma.camp.findUnique({
        where: { id: req.params.id },
      });

      if (!camp) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Camp not found' } });
      }

      res.json({
        success: true,
        data: camp,
      });
    } catch (err) {
      next(err);
    }
  }
}

