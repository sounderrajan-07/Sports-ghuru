import { Request, Response, NextFunction } from 'express';
import { AuctionsService } from './auctions.service.js';
import { AuthenticatedRequest } from '../../middleware/auth.js';

const auctionsService = new AuctionsService();

function actorOf(req: AuthenticatedRequest) {
  return { userId: req.user!.userId, role: req.user!.role };
}

export class AuctionsController {
  async createAuction(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await auctionsService.createAuction(actorOf(req), req.params.id, {
        title: typeof req.body?.title === 'string' ? req.body.title : undefined,
        pursePerTeamInr: Number(req.body?.pursePerTeamInr) || undefined,
      });
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getBoard(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await auctionsService.getBoard(req.params.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async addTeam(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await auctionsService.addTeam(actorOf(req), req.params.id, {
        name: String(req.body?.name || ''),
        shortCode: typeof req.body?.shortCode === 'string' ? req.body.shortCode : undefined,
      });
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async addPlayer(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await auctionsService.addPlayer(actorOf(req), req.params.id, {
        name: String(req.body?.name || ''),
        category: typeof req.body?.category === 'string' ? req.body.category : undefined,
        role: typeof req.body?.role === 'string' ? req.body.role : undefined,
        basePriceInr: Number(req.body?.basePriceInr) || undefined,
      });
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async sellPlayer(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await auctionsService.sellPlayer(actorOf(req), req.params.id, req.params.playerId, {
        teamId: String(req.body?.teamId || ''),
        amountInr: Number(req.body?.amountInr),
      });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async passPlayer(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await auctionsService.passPlayer(actorOf(req), req.params.id, req.params.playerId);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async setAuctionStatus(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await auctionsService.setAuctionStatus(actorOf(req), req.params.id, String(req.body?.status || ''));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
}
