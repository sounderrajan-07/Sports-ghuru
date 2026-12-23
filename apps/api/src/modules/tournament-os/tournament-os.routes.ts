import { Router } from 'express';
import { TournamentOsController } from './tournament-os.controller.js';
import { authenticate, requireAuth } from '../../middleware/auth.js';
import { prisma } from '../../utils/prisma.js';
import { AuthenticatedRequest } from '../../middleware/auth.js';
import { Response, NextFunction } from 'express';

const router = Router();
const controller = new TournamentOsController();

// Public config & sanitized tournament read endpoints (optional auth lets creators see pending drafts & phones)
router.get('/config/:sport', controller.getSportConfig);
router.get('/users/search', requireAuth, controller.searchScorers);
router.get('/my/assigned-matches', requireAuth, controller.getMyAssignedMatches);

router.get('/:tournamentId/fixtures', controller.getFixtures);
router.get('/:tournamentId/standings', controller.getStandings);
router.get('/:tournamentId/stages', controller.getStages);
router.get('/:tournamentId/teams', authenticate, controller.getTeams);
router.get('/:tournamentId/rules', authenticate, controller.getRules);
router.get('/:tournamentId/scorers', authenticate, controller.getScorers);
router.get('/:tournamentId/summary', authenticate, controller.getSummary);
router.get('/:tournamentId/stats', controller.getStats);
router.get('/:tournamentId/media', authenticate, controller.listMedia);
router.get('/:tournamentId/stream', controller.streamTournament);

// Any logged-in captain/player can acknowledge published tournament rules
router.post('/:tournamentId/rules/ack', requireAuth, controller.acknowledgeRules);
// Creator, admin, or assigned fixture scorer can confirm or override match MVP
router.post('/:tournamentId/fixtures/:fixtureId/mvp', requireAuth, controller.setFixtureMvp);
// Creator, admin, or assigned active scorer can upload gallery memories (scorer uploads enter PENDING moderation)
router.post('/:tournamentId/media', requireAuth, controller.addMedia);

// Protected creator/admin-only management endpoints (strict creator ownership enforced below and in service)
router.use(requireAuth);

/**
 * Ownership guard: only the tournament creator or a platform admin may manage
 * venues, officials, stages, teams, rules, fixtures or scorer allocations.
 */
router.use(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  if (['SUPER_ADMIN', 'SPORTS_ADMIN'].includes(req.user!.role)) return next();

  const tournamentId = req.params.tournamentId;
  if (!tournamentId) return next();

  try {
    const tournament = await prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: { organizerId: true },
    });
    if (!tournament) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Tournament not found' } });
    }
    if (!tournament.organizerId || tournament.organizerId !== req.user!.userId) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You do not manage this tournament' },
      });
    }
    return next();
  } catch (err) {
    return next(err);
  }
});

router.get('/:tournamentId/venues', controller.getVenues);
router.post('/:tournamentId/venues', controller.createVenue);

router.get('/:tournamentId/officials', controller.getOfficials);
router.post('/:tournamentId/officials', controller.createOfficial);

router.put('/:tournamentId/stages', controller.upsertStages);
router.post('/:tournamentId/stages/shorten', controller.shortenStageLength);
router.post('/:tournamentId/format/generate', controller.generateFormatAndDraw);
router.post('/:tournamentId/teams', controller.addTeam);
router.patch('/:tournamentId/teams/:teamEntryId', controller.updateTeam);
router.patch('/:tournamentId/teams/:teamEntryId/squad', controller.updateTeamSquad);
router.delete('/:tournamentId/teams/:teamEntryId', controller.removeTeam);
router.post('/:tournamentId/re-entry', controller.approveReEntry);
router.post('/:tournamentId/rules', controller.saveRules);
router.post('/:tournamentId/rules/extract-notice', controller.extractNoticeRules);
router.post('/:tournamentId/rules/approve-notice', controller.approveNoticeRules);
router.get('/:tournamentId/rules-ack', controller.getRuleAcks);
router.get('/:tournamentId/audit-logs', controller.getAuditLogs);
router.post('/:tournamentId/stats/rebuild', controller.rebuildStats);
router.post('/:tournamentId/scorers', controller.assignScorer);
router.delete('/:tournamentId/scorers/:scorerId', controller.revokeScorer);

router.post('/:tournamentId/fixtures/generate', controller.generateFixtures);
router.post('/:tournamentId/fixtures/swap', controller.swapFixtureTeams);
router.post('/:tournamentId/fixtures/schedule', controller.scheduleFixtures);
router.post('/:tournamentId/fixtures/advance-round', controller.advanceRound);
router.post('/:tournamentId/fixtures/:fixtureId/launch-match', controller.launchMatchForFixture);
router.patch('/:tournamentId/fixtures/:fixtureId', controller.updateFixture);
router.patch('/:tournamentId/media/:mediaId/moderate', controller.moderateMedia);
router.delete('/:tournamentId/media/:mediaId', controller.deleteMedia);
router.post('/:tournamentId/complete', controller.completeTournament);

// Phase 7: WhatsApp broadcast to captains (templates, opt-in, send log)
router.get('/:tournamentId/broadcasts', controller.getBroadcasts);
router.post('/:tournamentId/broadcasts', controller.sendBroadcast);
router.patch('/:tournamentId/broadcasts/opt-in', controller.setBroadcastOptIn);

export const tournamentOsRoutes = router;
