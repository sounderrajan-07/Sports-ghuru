import { Router } from 'express';
import { MatchesController } from './matches.controller.js';
import { requireAuth, requireRoles } from '../../middleware/auth.js';

const router = Router();
const controller = new MatchesController();

// Player directory: requires authentication. Lookup service blocks 1-char prefix
// scans, requires exact phone match, and masks phone numbers to protect privacy.
router.get(
  '/players/lookup',
  requireAuth,
  requireRoles(
    'SUPER_ADMIN',
    'SPORTS_ADMIN',
    'ACADEMY_OWNER',
    'ACADEMY_STAFF',
    'COACH',
    'TEAM_MANAGER',
    'SCORER',
    'TOURNAMENT_ORGANISER',
    'OFFICIAL',
    'ATHLETE',
    'PARENT'
  ),
  controller.lookupPlayers.bind(controller)
);
router.get('/rules/:sport', controller.getRuleDefaults.bind(controller));
router.get('/teams', controller.getTeams.bind(controller));
router.get('/teams/leaderboard', controller.getTeamLeaderboard.bind(controller));
router.get('/teams/:teamId', controller.getTeamById.bind(controller));
router.post('/teams', requireAuth, controller.createTeam.bind(controller));
router.patch('/teams/:teamId/roster', requireAuth, controller.updateTeamRoster.bind(controller));

router.get(
  '/verification/queue',
  requireAuth,
  requireRoles('SUPER_ADMIN', 'SPORTS_ADMIN', 'TOURNAMENT_ORGANISER', 'OFFICIAL'),
  controller.getVerificationQueue.bind(controller)
);
router.get('/', controller.getMatches.bind(controller));
router.get('/:id/stream', controller.streamMatch.bind(controller));
router.get('/:id/highlights', controller.getMatchHighlights.bind(controller));
router.get('/:id/mvp', controller.getMatchMvp.bind(controller));
router.get('/:id/clocks', controller.getClocks.bind(controller));
router.post('/:id/clocks', requireAuth, controller.controlClock.bind(controller));
router.post('/:id/support-issue', requireAuth, controller.reportScorerIssue.bind(controller));
router.patch('/:id/highlight-video', requireAuth, controller.setHighlightVideo.bind(controller));
router.patch('/:id/overs', requireAuth, controller.updateMatchOvers.bind(controller));
router.get('/:id', controller.getMatchById.bind(controller));
router.post('/', requireAuth, controller.createMatch.bind(controller));
router.post('/:id/lineup/confirm', requireAuth, controller.confirmLineup.bind(controller));
router.post('/:id/toss/flip', requireAuth, controller.flipToss.bind(controller));
router.post('/:id/toss', requireAuth, controller.recordToss.bind(controller));
router.patch('/:id/status', requireAuth, controller.updateMatchStatus.bind(controller));
router.patch('/:id/officials', requireAuth, controller.assignOfficials.bind(controller));
router.patch('/:id/scorers', requireAuth, controller.setScorerAccess.bind(controller));
router.post('/:id/handover', requireAuth, controller.handoverScorer.bind(controller));
router.post('/:id/reports', requireAuth, controller.submitReport.bind(controller));
router.patch(
  '/reports/:reportId/resolve',
  requireAuth,
  requireRoles('SUPER_ADMIN', 'SPORTS_ADMIN', 'TOURNAMENT_ORGANISER', 'OFFICIAL'),
  controller.resolveReport.bind(controller)
);
router.post('/:id/events', requireAuth, controller.recordEvent.bind(controller));
router.patch('/:id/events/:eventId/commentary', requireAuth, controller.updateEventCommentary.bind(controller));
router.post('/:id/events/correct', requireAuth, controller.correctEvent.bind(controller));
router.post('/:id/events/undo', requireAuth, controller.undoLastEvent.bind(controller));
router.post('/:id/undo', requireAuth, controller.undoLastEvent.bind(controller));
router.post(
  '/:id/verify',
  requireAuth,
  requireRoles('SUPER_ADMIN', 'SPORTS_ADMIN', 'TOURNAMENT_ORGANISER', 'OFFICIAL'),
  controller.verifyMatch.bind(controller)
);

export const matchRoutes = router;
