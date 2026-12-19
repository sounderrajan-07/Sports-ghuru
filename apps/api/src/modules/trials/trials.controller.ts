import { Request, Response, NextFunction } from 'express';
import { TrialsService } from './trials.service.js';
import { trialRequestSchema, trialStatusUpdateSchema, trialEnrolmentSchema } from '@sports-ghuru/shared';
import { AuthenticatedRequest } from '../../middleware/auth.js';

const trialsService = new TrialsService();

export class TrialsController {
  async createTrialRequest(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const validated = trialRequestSchema.parse(req.body);
      const trial = await trialsService.createTrialRequest(req.user?.userId, validated);

      res.status(201).json({
        success: true,
        data: trial,
        message: 'Free trial session requested successfully! The academy will contact you shortly.',
      });
    } catch (err) {
      next(err);
    }
  }

  async getAcademyTrials(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const academyId = req.params.academyId;
      const filters = {
        status: req.query.status as string | undefined,
        sport: req.query.sport as string | undefined,
        search: req.query.search as string | undefined,
      };

      const trials = await trialsService.getAcademyTrials(academyId, filters);
      res.json({
        success: true,
        data: trials,
      });
    } catch (err) {
      next(err);
    }
  }

  async getUserTrials(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Auth required' } });
      }

      const trials = await trialsService.getUserTrials(req.user.userId);
      res.json({
        success: true,
        data: trials,
      });
    } catch (err) {
      next(err);
    }
  }

  async updateStatus(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Auth required' } });
      }

      const validated = trialStatusUpdateSchema.parse(req.body);
      const updated = await trialsService.updateTrialStatus(
        req.params.trialId,
        req.user.userId,
        req.user.role,
        validated
      );

      res.json({
        success: true,
        data: updated,
        message: `Trial status updated to ${validated.status}`,
      });
    } catch (err) {
      next(err);
    }
  }

  async recordEnrolment(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Auth required' } });
      }

      const validated = trialEnrolmentSchema.parse(req.body);
      const updated = await trialsService.recordEnrolment(
        req.params.trialId,
        req.user.userId,
        req.user.role,
        validated
      );

      res.json({
        success: true,
        data: updated,
        message: 'Enrolment outcome recorded successfully',
      });
    } catch (err) {
      next(err);
    }
  }

  async getAcademyStats(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const stats = await trialsService.getAcademyStats(req.params.academyId);
      res.json({
        success: true,
        data: stats,
      });
    } catch (err) {
      next(err);
    }
  }
}

