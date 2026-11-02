import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../utils/prisma.js';

export class CoachesController {
  async getCoaches(req: Request, res: Response, next: NextFunction) {
    try {
      const sport = req.query.sport as string | undefined;
      const locality = req.query.locality as string | undefined;
      const search = req.query.search as string | undefined;

      const where: any = { isVerified: true };
      if (sport) where.sport = sport;
      if (locality) where.locality = locality;
      if (search) {
        where.OR = [
          { fullName: { contains: search } },
          { specialisation: { contains: search } },
          { bio: { contains: search } },
        ];
      }

      const coaches = await prisma.coachProfile.findMany({
        where,
        orderBy: { rating: 'desc' },
      });

      const formatted = coaches.map((c) => ({
        ...c,
        qualifications: JSON.parse(c.qualificationsJson || '[]'),
      }));

      res.json({
        success: true,
        data: formatted,
      });
    } catch (err) {
      next(err);
    }
  }

  async getCoachById(req: Request, res: Response, next: NextFunction) {
    try {
      const coach = await prisma.coachProfile.findUnique({
        where: { id: req.params.id },
      });

      if (!coach) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Coach not found' } });
      }

      res.json({
        success: true,
        data: {
          ...coach,
          qualifications: JSON.parse(coach.qualificationsJson || '[]'),
        },
      });
    } catch (err) {
      next(err);
    }
  }
}

