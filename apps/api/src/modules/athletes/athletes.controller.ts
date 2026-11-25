import { Request, Response, NextFunction } from 'express';
import { AthletesService } from './athletes.service.js';
import { AuthenticatedRequest } from '../../middleware/auth.js';
import { athleteProfileSchema, athleteSportProfileSchema } from '@sports-ghuru/shared';

const athletesService = new AthletesService();

export class AthletesController {
  async getPublicAthletes(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await athletesService.getPublicAthletes({
        sport: req.query.sport as string | undefined,
        city: req.query.city as string | undefined,
        gender: req.query.gender as string | undefined,
        search: req.query.search as string | undefined,
        verifiedOnly: req.query.verifiedOnly === 'true',
      });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getLeaderboard(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await athletesService.getLeaderboard(
        req.query.sport as string | undefined,
        req.query.gender as string | undefined
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getAthleteBySlug(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await athletesService.getAthleteBySlug(
        req.params.slug,
        req.user?.userId,
        req.user?.role
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getMyDashboard(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await athletesService.getMyDashboard(req.user!.userId);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async upsertMyProfile(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = athleteProfileSchema.parse(req.body);
      const data = await athletesService.upsertMyProfile(req.user!.userId, parsed);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async upsertSportProfile(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = athleteSportProfileSchema.parse(req.body);
      const data = await athletesService.upsertSportProfile(req.user!.userId, parsed);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async verifyAthlete(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const isVerified = req.body.isVerified !== false;
      const data = await athletesService.verifyAthlete(req.params.id, isVerified);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
}
