import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../utils/prisma.js';

export class EventsController {
  async getEvents(req: Request, res: Response, next: NextFunction) {
    try {
      const sport = req.query.sport as string | undefined;
      const eventType = req.query.eventType as string | undefined;
      const city = req.query.city as string | undefined;

      const where: any = {};
      if (sport && sport !== 'ALL') {
        if (sport === 'GIRLS_SPORTS' || sport === 'WOMEN') {
          where.OR = [
            { title: { contains: 'Girls' } },
            { title: { contains: 'Women' } },
            { eligibility: { contains: 'Girls' } },
            { eligibility: { contains: 'Women' } },
            { description: { contains: 'Girls' } },
            { description: { contains: 'female' } },
          ];
        } else {
          where.sport = sport;
        }
      }
      if (eventType && eventType !== 'ALL') where.eventType = eventType;
      if (city) where.city = city;

      const events = await prisma.sportsEvent.findMany({
        where,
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

  async getEventBySlug(req: Request, res: Response, next: NextFunction) {
    try {
      const { slug } = req.params;
      const event = await prisma.sportsEvent.findUnique({
        where: { slug },
      });

      if (!event) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Sports event not found' },
        });
      }

      res.json({
        success: true,
        data: event,
      });
    } catch (err) {
      next(err);
    }
  }
}

