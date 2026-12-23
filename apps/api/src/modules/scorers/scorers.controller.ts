import { Request, Response, NextFunction } from 'express';
import { ScorersService } from './scorers.service.js';
import { AuthenticatedRequest } from '../../middleware/auth.js';

const scorersService = new ScorersService();

function actorOf(req: AuthenticatedRequest) {
  return { userId: req.user!.userId, role: req.user!.role };
}

export class ScorersController {
  async listListings(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await scorersService.listListings({
        sport: typeof req.query.sport === 'string' ? req.query.sport : undefined,
        city: typeof req.query.city === 'string' ? req.query.city : undefined,
        availableOnly: req.query.availableOnly === 'true',
      });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async upsertMyListing(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await scorersService.upsertMyListing(actorOf(req), {
        sport: String(req.body?.sport || ''),
        city: typeof req.body?.city === 'string' ? req.body.city : undefined,
        rateInrPerMatch: Number(req.body?.rateInrPerMatch) || undefined,
        experienceYears: Number(req.body?.experienceYears) || undefined,
        bio: typeof req.body?.bio === 'string' ? req.body.bio : undefined,
        isAvailable: typeof req.body?.isAvailable === 'boolean' ? req.body.isAvailable : undefined,
      });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getMyListings(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await scorersService.getMyListing(actorOf(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async setAvailability(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await scorersService.setAvailability(actorOf(req), req.params.id, Boolean(req.body?.isAvailable));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async createBooking(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await scorersService.createBooking(actorOf(req), req.params.listingId, {
        eventDate: String(req.body?.eventDate || ''),
        venue: typeof req.body?.venue === 'string' ? req.body.venue : undefined,
        notes: typeof req.body?.notes === 'string' ? req.body.notes : undefined,
        requesterPhone: typeof req.body?.requesterPhone === 'string' ? req.body.requesterPhone : undefined,
        matchId: typeof req.body?.matchId === 'string' ? req.body.matchId : undefined,
      });
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async updateBookingStatus(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await scorersService.updateBookingStatus(actorOf(req), req.params.bookingId, String(req.body?.status || ''));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getMyBookings(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await scorersService.getMyBookings(actorOf(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async rateListing(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await scorersService.rateListing(actorOf(req), req.params.listingId, {
        stars: Number(req.body?.stars),
        comment: typeof req.body?.comment === 'string' ? req.body.comment : undefined,
      });
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async listRatings(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await scorersService.listRatings(req.params.listingId);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }

  async getMyEarnings(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await scorersService.getMyEarnings(actorOf(req));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
}
