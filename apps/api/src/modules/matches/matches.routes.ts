import { Router } from 'express';
import { MatchesController } from './matches.controller.js';
import { requireAuth, requireRoles } from '../../middleware/auth.js';

const router = Router();
const controller = new MatchesController();

router.get('/teams', controller.getTeams.bind(controller));
router.post('/teams', requireAuth, controller.createTeam.bind(controller));

router.get('/', controller.getMatches.bind(controller));
router.get('/:id/stream', controller.streamMatch.bind(controller));
router.get('/:id', controller.getMatchById.bind(controller));
router.post('/', requireAuth, controller.createMatch.bind(controller));
router.patch('/:id/status', requireAuth, controller.updateMatchStatus.bind(controller));
router.post('/:id/events', requireAuth, controller.recordEvent.bind(controller));
router.post('/:id/undo', requireAuth, controller.undoLastEvent.bind(controller));
router.post(
  '/:id/verify',
  requireRoles('SUPER_ADMIN', 'SPORTS_ADMIN', 'TOURNAMENT_ORGANISER', 'OFFICIAL'),
  controller.verifyMatch.bind(controller)
);

export const matchRoutes = router;
