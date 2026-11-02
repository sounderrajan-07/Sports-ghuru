import { Router } from 'express';
import { TournamentsController } from './tournaments.controller.js';
import { requireAuth, requireRoles } from '../../middleware/auth.js';

const router = Router();
const controller = new TournamentsController();

router.get('/', controller.getTournaments);
router.get('/:slug', controller.getTournamentBySlug);
router.post(
  '/create',
  requireAuth,
  requireRoles('TOURNAMENT_ORGANISER', 'SUPER_ADMIN', 'SPORTS_ADMIN'),
  controller.createTournament
);
router.post('/register', controller.registerParticipant);

export const tournamentRoutes = router;

