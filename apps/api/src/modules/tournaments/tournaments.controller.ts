import { Request, Response, NextFunction } from 'express';
import { TournamentsService } from './tournaments.service.js';
import { tournamentCreateSchema, tournamentDraftSchema } from '@sports-ghuru/shared';
import { AuthenticatedRequest } from '../../middleware/auth.js';
import { prisma } from '../../utils/prisma.js';

const tournamentsService = new TournamentsService();

export class TournamentsController {
  async getTournaments(req: Request, res: Response, next: NextFunction) {
    try {
      const filters = {
        sport: req.query.sport as string | undefined,
        city: req.query.city as string | undefined,
        search: req.query.search as string | undefined,
        includeCompleted: req.query.includeCompleted === 'true',
      };

      const tournaments = await tournamentsService.getTournaments(filters);
      res.json({
        success: true,
        data: tournaments,
      });
    } catch (err) {
      next(err);
    }
  }

  async getTournamentBySlug(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const tournament = await tournamentsService.getTournamentBySlug(
        req.params.slug,
        req.user?.userId,
        req.user?.role
      );
      res.json({
        success: true,
        data: tournament,
      });
    } catch (err) {
      next(err);
    }
  }

  async createTournament(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Auth required' } });
      }

      const validated = tournamentCreateSchema.parse(req.body);
      const userId = req.user.userId;
      const userRecord = await prisma.user.findUnique({ where: { id: userId } });
      const tournament = await tournamentsService.createTournament(
        userId,
        req.user.fullName || userRecord?.fullName || 'Tournament Organiser',
        validated
      );

      res.status(201).json({
        success: true,
        data: tournament,
        message: 'Tournament created successfully',
      });
    } catch (err) {
      next(err);
    }
  }

  async saveDraft(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Auth required' } });
      }
      const validated = tournamentDraftSchema.parse(req.body);
      const userId = req.user.userId;
      const userRecord = await prisma.user.findUnique({ where: { id: userId } });
      const draft = await tournamentsService.saveDraft(
        userId,
        req.user.fullName || userRecord?.fullName || 'Tournament Organiser',
        req.user.role,
        typeof req.body?.id === 'string' ? req.body.id : undefined,
        validated
      );
      res.status(req.body?.id ? 200 : 201).json({
        success: true,
        data: draft,
        message: 'Draft saved',
      });
    } catch (err) {
      next(err);
    }
  }

  async updateTournament(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Auth required' } });
      }
      const validated = tournamentDraftSchema.parse(req.body);
      const updated = await tournamentsService.updateTournament(
        req.params.id,
        req.user.userId,
        req.user.role,
        validated
      );
      res.json({
        success: true,
        data: updated,
        message: updated.status === 'DRAFT' ? 'Draft updated' : 'Tournament published successfully',
      });
    } catch (err) {
      next(err);
    }
  }

  async registerParticipant(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { tournamentId, teamOrParticipantName, category, contactPhone, contactEmail, teamId, notes } = req.body;
      const registration = await tournamentsService.registerParticipant(tournamentId, req.user?.userId, {
        teamOrParticipantName,
        category,
        contactPhone,
        contactEmail,
        teamId,
        notes,
      });

      res.status(201).json({
        success: true,
        data: registration,
        message: 'Successfully registered for the tournament!',
      });
    } catch (err) {
      next(err);
    }
  }

  async updateRegistrationStatus(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { status, notes } = req.body;
      const data = await tournamentsService.updateRegistrationStatus(
        req.params.regId,
        req.user!.userId,
        req.user!.role,
        status,
        notes
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getMyTournaments(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.userId;
      const tournaments = await prisma.tournament.findMany({
        where: { organizerId: userId },
        include: { registrations: { orderBy: { createdAt: 'desc' } } },
        orderBy: { createdAt: 'desc' },
      });

      res.json({
        success: true,
        data: tournaments.map((t) => ({
          ...t,
          categories: (() => {
            try { return JSON.parse(t.categoriesJson || '[]'); } catch { return []; }
          })(),
          feeIncludes: (() => {
            try { return JSON.parse(t.feeIncludesJson || '[]'); } catch { return []; }
          })(),
          prizes: (() => {
            try { return JSON.parse(t.prizesJson || '{}'); } catch { return {}; }
          })(),
          logoConfig: (() => {
            try { return t.logoConfigJson ? JSON.parse(t.logoConfigJson) : null; } catch { return null; }
          })(),
          draftData: (() => {
            try { return t.draftJson ? JSON.parse(t.draftJson) : null; } catch { return null; }
          })(),
        })),
      });
    } catch (err) {
      next(err);
    }
  }

  async updateMyTournamentStatus(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.userId;
      const existing = await prisma.tournament.findUnique({ where: { id: req.params.id } });
      if (!existing) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Tournament not found' } });
      }
      if (
        (!existing.organizerId || existing.organizerId !== userId) &&
        req.user!.role !== 'SUPER_ADMIN' &&
        req.user!.role !== 'SPORTS_ADMIN'
      ) {
        return res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Not your tournament' } });
      }

      const updated = await prisma.tournament.update({
        where: { id: req.params.id },
        data: { status: req.body.status },
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async createEntryFeeOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await tournamentsService.createEntryFeeOrder(req.params.regId);
      res.setHeader('Cache-Control', 'no-store');
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async verifyEntryFeePayment(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await tournamentsService.verifyEntryFeePayment(req.params.regId, {
        razorpayOrderId: String(req.body?.razorpayOrderId || ''),
        razorpayPaymentId: String(req.body?.razorpayPaymentId || ''),
        razorpaySignature: req.body?.razorpaySignature ? String(req.body.razorpaySignature) : undefined,
      });
      res.setHeader('Cache-Control', 'no-store');
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getEntryFeeReceipt(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await tournamentsService.getEntryFeeReceipt(req.params.regId);
      res.setHeader('Cache-Control', 'no-store');
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async checkInByToken(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await tournamentsService.checkInByToken(
        req.params.tournamentId,
        String(req.body?.token || req.body?.checkInToken || ''),
        req.user!.userId,
        req.user!.role
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async checkInById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await tournamentsService.checkInById(req.params.regId, req.user!.userId, req.user!.role);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getCertificate(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await tournamentsService.getCertificate(req.params.slug, req.params.registrationId);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async verifyCertificate(req: Request, res: Response, next: NextFunction) {
    try {
      const code = typeof req.query.code === 'string' ? req.query.code : '';
      const data = await tournamentsService.verifyCertificate(code);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async setSponsors(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await tournamentsService.setSponsors(
        req.params.id,
        req.user!.userId,
        req.user!.role,
        req.body?.sponsors
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
}

