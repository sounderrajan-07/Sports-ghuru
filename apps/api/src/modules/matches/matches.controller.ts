import { Request, Response, NextFunction } from 'express';
import { MatchesService, matchStreamEmitter } from './matches.service.js';
import { AuthenticatedRequest } from '../../middleware/auth.js';
import { matchCreateSchema, teamCreateSchema } from '@sports-ghuru/shared';

const matchesService = new MatchesService();

export class MatchesController {
  async getTeams(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await matchesService.getTeams(req.query.sport as string | undefined);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async createTeam(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = teamCreateSchema.parse(req.body);
      const data = await matchesService.createTeam(req.user!.userId, parsed);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getMatches(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await matchesService.getMatches({
        sport: req.query.sport as string | undefined,
        status: req.query.status as string | undefined,
        tournamentId: req.query.tournamentId as string | undefined,
      });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getMatchById(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await matchesService.getMatchById(req.params.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async createMatch(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const parsed = matchCreateSchema.parse(req.body);
      const data = await matchesService.createMatch(req.user!.userId, parsed);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async updateMatchStatus(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { status } = req.body;
      const data = await matchesService.updateMatchStatus(req.params.id, status);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async recordEvent(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await matchesService.recordEvent(req.params.id, req.user!.userId, req.body);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async undoLastEvent(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await matchesService.undoLastEvent(req.params.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async verifyMatch(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const isVerified = req.body.isVerified !== false;
      const data = await matchesService.verifyMatch(req.params.id, isVerified);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async streamMatch(req: Request, res: Response) {
    const { id } = req.params;
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const onUpdate = (payload: any) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    const channel = `match:${id}`;
    matchStreamEmitter.on(channel, onUpdate);

    const keepAlive = setInterval(() => {
      res.write(': ping\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      matchStreamEmitter.off(channel, onUpdate);
    });
  }
}
