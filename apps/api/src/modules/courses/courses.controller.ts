import { Request, Response, NextFunction } from 'express';
import { courseCreateSchema, courseProgressSchema } from '@sports-ghuru/shared';
import { AuthenticatedRequest } from '../../middleware/auth.js';
import { CoursesService } from './courses.service.js';

const service = new CoursesService();

export class CoursesController {
  async listPublic(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await service.listPublicCourses({
        sport: req.query.sport as string,
        level: req.query.level as string,
        academyId: req.query.academyId as string,
        coachProfileId: req.query.coachProfileId as string,
        search: req.query.search as string,
      });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getMy(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await service.getMyCourses(req.user!.userId);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getOne(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await service.getCourseById(req.params.id, req.user?.userId);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async create(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const input = courseCreateSchema.parse(req.body);
      const data = await service.createCourse(req.user!.userId, req.user!.role, input);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async update(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await service.updateCourse(req.params.id, req.user!.userId, req.user!.role, req.body);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async enrol(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await service.enrolInCourse(req.params.id, req.user!.userId);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async updateProgress(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const input = courseProgressSchema.parse(req.body);
      const data = await service.updateEnrolmentProgress(req.params.enrolId, req.user!.userId, req.user!.role, input);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async markAttendance(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const delta = Number(req.body?.sessionsAttendedDelta ?? 1);
      const data = await service.markEnrolmentAttendance(req.params.enrolId, req.user!.userId, req.user!.role, delta);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async recordPayment(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const amt = req.body?.amountPaidInr !== undefined ? Number(req.body.amountPaidInr) : undefined;
      const data = await service.recordEnrolmentPayment(req.params.enrolId, req.user!.userId, req.user!.role, amt);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
}
