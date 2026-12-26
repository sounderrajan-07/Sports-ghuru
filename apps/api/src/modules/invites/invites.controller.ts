import { Request, Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../middleware/auth.js';
import { InvitesService } from './invites.service.js';

const service = new InvitesService();

export class InvitesController {
  async create(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await service.createInvite(req.user!.userId, req.user!.role, req.body || {});
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async list(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const targetType = String(req.query.targetType || 'MATCH');
      const targetId = String(req.query.targetId || '');
      const data = await service.listInvitesForTarget(req.user!.userId, req.user!.role, targetType, targetId);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async resend(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await service.resendInvite(req.user!.userId, req.user!.role, req.params.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async remindAll(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await service.remindAllPending(
        req.user!.userId,
        req.user!.role,
        String(req.body?.targetType || 'MATCH'),
        String(req.body?.targetId || '')
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async revoke(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await service.revokeInvite(req.user!.userId, req.user!.role, req.params.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getByToken(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await service.getPublicInviteByToken(req.params.token);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async accept(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await service.acceptInvite(req.params.token, req.user?.userId, req.body || {});
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async decline(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await service.declineInvite(req.params.token);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async reportSpam(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await service.reportSpam(req.params.token, req.body?.reason);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
}
