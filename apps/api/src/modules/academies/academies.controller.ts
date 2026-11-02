import { Request, Response, NextFunction } from 'express';
import { AcademiesService } from './academies.service.js';
import { academyCreateSchema } from '@sports-ghuru/shared';
import { AuthenticatedRequest } from '../../middleware/auth.js';

const academiesService = new AcademiesService();

export class AcademiesController {
  async getPublicAcademies(req: Request, res: Response, next: NextFunction) {
    try {
      const filters = {
        sport: req.query.sport as string | undefined,
        locality: req.query.locality as string | undefined,
        city: req.query.city as string | undefined,
        minFee: req.query.minFee ? parseInt(req.query.minFee as string, 10) : undefined,
        maxFee: req.query.maxFee ? parseInt(req.query.maxFee as string, 10) : undefined,
        hasTrial: req.query.hasTrial ? req.query.hasTrial === 'true' : undefined,
        search: req.query.search as string | undefined,
        page: req.query.page ? parseInt(req.query.page as string, 10) : 1,
        limit: req.query.limit ? parseInt(req.query.limit as string, 10) : 12,
      };

      const result = await academiesService.getPublicAcademies(filters);
      res.json({
        success: true,
        data: result.academies,
        meta: result.meta,
      });
    } catch (err) {
      next(err);
    }
  }

  async getFeaturedAcademies(req: Request, res: Response, next: NextFunction) {
    try {
      const academies = await academiesService.getFeaturedAcademies();
      res.json({
        success: true,
        data: academies,
      });
    } catch (err) {
      next(err);
    }
  }

  async getAcademyBySlug(req: Request, res: Response, next: NextFunction) {
    try {
      const academy = await academiesService.getAcademyBySlug(req.params.slug);
      res.json({
        success: true,
        data: academy,
      });
    } catch (err) {
      next(err);
    }
  }

  async createAcademy(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Auth required' } });
      }

      const validated = academyCreateSchema.parse(req.body);
      const academy = await academiesService.createAcademy(req.user.userId, validated);

      res.status(201).json({
        success: true,
        data: academy,
        message: 'Academy profile created and submitted for verification',
      });
    } catch (err) {
      next(err);
    }
  }

  async getMyAcademy(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Auth required' } });
      }

      const academy = await academiesService.getMyAcademy(req.user.userId);
      res.json({
        success: true,
        data: academy,
      });
    } catch (err) {
      next(err);
    }
  }

  async updateAcademy(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const updated = await academiesService.updateAcademy(req.params.id, req.body);
      res.json({
        success: true,
        data: updated,
        message: 'Academy profile updated successfully',
      });
    } catch (err) {
      next(err);
    }
  }
}

