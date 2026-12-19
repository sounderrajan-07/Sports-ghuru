import { Router } from 'express';
import { AthletesController } from './athletes.controller.js';
import { requireAuth, requireRoles } from '../../middleware/auth.js';
import { publicWriteLimiter } from '../../middleware/rateLimit.js';

const router = Router();
const controller = new AthletesController();

router.get('/', controller.getPublicAthletes.bind(controller));
router.get('/leaderboard', controller.getLeaderboard.bind(controller));
router.get('/detailed-leaderboard', controller.getDetailedLeaderboard.bind(controller));
router.get('/compare', controller.compareAthletes.bind(controller));
router.get('/scan/:code', controller.resolvePassportCode.bind(controller));
router.get('/me/dashboard', requireAuth, controller.getMyDashboard.bind(controller));
router.get('/me/pathway', requireAuth, controller.getMyPathway.bind(controller));
router.post('/me', requireAuth, controller.upsertMyProfile.bind(controller));
router.post('/me/sports', requireAuth, controller.upsertSportProfile.bind(controller));
router.post('/me/career', requireAuth, controller.addCareerEntry.bind(controller));
router.post('/me/achievements', requireAuth, controller.addAchievement.bind(controller));
router.post('/me/media', requireAuth, controller.addMediaMoment.bind(controller));
router.post('/me/goals', requireAuth, controller.addGoal.bind(controller));
router.post('/me/verification-request', requireAuth, controller.requestMyVerification.bind(controller));

router.post('/:id/claim-or-report', publicWriteLimiter, controller.submitClaimOrReport.bind(controller));
router.get(
  '/admin/claims',
  requireAuth,
  requireRoles('SUPER_ADMIN', 'SPORTS_ADMIN'),
  controller.getPendingClaims.bind(controller)
);
router.post(
  '/admin/claims/:claimId/resolve',
  requireAuth,
  requireRoles('SUPER_ADMIN', 'SPORTS_ADMIN'),
  controller.resolveClaimOrReport.bind(controller)
);
router.post(
  '/:id/verify',
  requireAuth,
  requireRoles('SUPER_ADMIN', 'SPORTS_ADMIN'),
  controller.verifyAthlete.bind(controller)
);
router.get('/:slug', controller.getAthleteBySlug.bind(controller));

export const athleteRoutes = router;
