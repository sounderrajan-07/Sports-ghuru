import { Router } from 'express';
import { AthletesController } from './athletes.controller.js';
import { requireAuth, requireRoles } from '../../middleware/auth.js';

const router = Router();
const controller = new AthletesController();

router.get('/', controller.getPublicAthletes.bind(controller));
router.get('/leaderboard', controller.getLeaderboard.bind(controller));
router.get('/me/dashboard', requireAuth, controller.getMyDashboard.bind(controller));
router.post('/me', requireAuth, controller.upsertMyProfile.bind(controller));
router.post('/me/sports', requireAuth, controller.upsertSportProfile.bind(controller));
router.post(
  '/:id/verify',
  requireRoles('SUPER_ADMIN', 'SPORTS_ADMIN'),
  controller.verifyAthlete.bind(controller)
);
router.get('/:slug', controller.getAthleteBySlug.bind(controller));

export const athleteRoutes = router;
