import { Request, Response, NextFunction } from 'express';
import { AthletesService } from './athletes.service.js';
import { AuthenticatedRequest } from '../../middleware/auth.js';
import { athleteProfileSchema, athleteSportProfileSchema } from '@sports-ghuru/shared';
import { detailedLeaderboardQuerySchema } from '../../utils/querySchemas.js';

const athletesService = new AthletesService();

export class AthletesController {
  async getPublicAthletes(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await athletesService.getPublicAthletes({
        sport: req.query.sport as string | undefined,
        city: req.query.city as string | undefined,
        gender: req.query.gender as string | undefined,
        search: req.query.search as string | undefined,
        verifiedOnly: req.query.verifiedOnly === 'true',
        page: req.query.page ? Number(req.query.page) : 1,
        limit: req.query.limit ? Number(req.query.limit) : 24,
      });
      res.json({ success: true, data: result.items, pagination: result.pagination });
    } catch (err) {
      next(err);
    }
  }

  async getLeaderboard(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await athletesService.getLeaderboard(
        req.query.sport as string | undefined,
        req.query.gender as string | undefined,
        req.query.verifiedOnly === 'true'
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getDetailedLeaderboard(req: Request, res: Response, next: NextFunction) {
    try {
      const query = detailedLeaderboardQuerySchema.parse(req.query);
      const data = await athletesService.getDetailedLeaderboard(query);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async compareAthletes(req: Request, res: Response, next: NextFunction) {
    try {
      const idsParam = (req.query.ids as string) || '';
      const ids = idsParam.split(',').map((s) => s.trim()).filter(Boolean);
      const sport = req.query.sport as string | undefined;
      const data = await athletesService.compareAthletes(ids, sport);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async resolvePassportCode(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const code = (req.params.code || req.query.code || '') as string;
      const data = await athletesService.resolvePassportCode(code, req.user?.userId, req.user?.role);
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

  async getMyPathway(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const month = typeof req.query.month === 'string' ? req.query.month : undefined;
      const sport = typeof req.query.sport === 'string' ? req.query.sport : undefined;
      const data = await athletesService.getPathwayReport(req.user!.userId, { month, sport });
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async upsertMyProfile(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = athleteProfileSchema.parse(req.body);
      const data = await athletesService.upsertMyProfile(req.user!.userId, { ...req.body, ...parsed });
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

  async addCareerEntry(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await athletesService.addCareerEntry(req.user!.userId, req.body);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async addAchievement(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await athletesService.addAchievement(req.user!.userId, req.body);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async addMediaMoment(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await athletesService.addMediaMoment(req.user!.userId, req.body);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async addGoal(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await athletesService.addGoal(req.user!.userId, req.body);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async submitClaimOrReport(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await athletesService.submitClaimOrReport(
        req.params.id,
        req.user?.userId,
        req.body
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getPendingClaims(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await athletesService.getPendingClaims();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async resolveClaimOrReport(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await athletesService.resolveClaimOrReport(
        req.params.claimId,
        req.body.status,
        req.body.reviewNotes
      );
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

  async requestMyVerification(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const dashboard = await athletesService.getMyDashboard(req.user!.userId);
      const data = await athletesService.submitClaimOrReport(
        dashboard.profile.id,
        req.user!.userId,
        {
          requestType: 'VERIFICATION_REQUEST',
          details: req.body.reason || 'Official Athlete Identity & Stats Verification Request',
        }
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
}
