import { Router } from 'express';
import { AuctionsController } from './auctions.controller.js';
import { requireAuth } from '../../middleware/auth.js';

// Mounted at /api/v1/tournaments BEFORE tournamentRoutes (see app.ts).
// All paths are two-segment (/:id/auction...) so they never collide with
// the single-segment /:slug tournament routes.
const router = Router();
const controller = new AuctionsController();

router.post('/:id/auction', requireAuth, controller.createAuction);
router.get('/:id/auction', controller.getBoard);
router.post('/:id/auction/teams', requireAuth, controller.addTeam);
router.post('/:id/auction/players', requireAuth, controller.addPlayer);
router.post('/:id/auction/players/:playerId/sell', requireAuth, controller.sellPlayer);
router.post('/:id/auction/players/:playerId/pass', requireAuth, controller.passPlayer);
router.patch('/:id/auction', requireAuth, controller.setAuctionStatus);

export const auctionRoutes = router;
