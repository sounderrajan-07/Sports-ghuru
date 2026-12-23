import { Router } from 'express';
import { TournamentsController } from './tournaments.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { publicWriteLimiter } from '../../middleware/rateLimit.js';

const router = Router();
const controller = new TournamentsController();

router.get('/', controller.getTournaments);
router.get('/my', requireAuth, controller.getMyTournaments);
// Certificate verification must precede /:slug (single-segment capture).
router.get('/certificates/verify', controller.verifyCertificate);
router.get('/:slug', controller.getTournamentBySlug);
router.get('/:slug/certificate/:registrationId', controller.getCertificate);
router.post('/create', requireAuth, controller.createTournament);
router.post('/draft', requireAuth, controller.saveDraft);
router.patch('/:id', requireAuth, controller.updateTournament);
router.patch('/:id/status', requireAuth, controller.updateMyTournamentStatus);
router.patch('/:id/sponsors', requireAuth, controller.setSponsors);
router.post('/register', publicWriteLimiter, controller.registerParticipant);
router.patch('/registrations/:regId', requireAuth, controller.updateRegistrationStatus);
// Phase 2: entry-fee payment + receipt + QR check-in
router.post('/registrations/:regId/entry-fee/order', publicWriteLimiter, controller.createEntryFeeOrder);
router.post('/registrations/:regId/entry-fee/verify', publicWriteLimiter, controller.verifyEntryFeePayment);
router.get('/registrations/:regId/entry-fee/receipt', controller.getEntryFeeReceipt);
router.post('/registrations/:regId/check-in', requireAuth, controller.checkInById);
router.post('/:tournamentId/check-in', requireAuth, controller.checkInByToken);

export const tournamentRoutes = router;

