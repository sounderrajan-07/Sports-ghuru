import { Request, Response, NextFunction } from 'express';
import { TournamentsService } from './tournaments.service.js';
import { tournamentCreateSchema } from '@sports-ghuru/shared';
import { AuthenticatedRequest } from '../../middleware/auth.js';

const tournamentsService = new TournamentsService();

export class TournamentsController {
  async getTournaments(req: Request, res: Response, next: NextFunction) {
    try {
      const filters = {
        sport: req.query.sport as string | undefined,
        city: req.query.city as string | undefined,
        search: req.query.search as string | undefined,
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

  async getTournamentBySlug(req: Request, res: Response, next: NextFunction) {
    try {
      const tournament = await tournamentsService.getTournamentBySlug(req.params.slug);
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
      const tournament = await tournamentsService.createTournament(
        req.user.userId,
        req.user.fullName,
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

  async registerParticipant(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { tournamentId, teamOrParticipantName, category, contactPhone, contactEmail } = req.body;
      const registration = await tournamentsService.registerParticipant(tournamentId, req.user?.userId, {
        teamOrParticipantName,
        category,
        contactPhone,
        contactEmail,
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
}

