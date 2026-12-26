import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { InvitesController } from './invites.controller.js';

const router = Router();
const controller = new InvitesController();

// Authenticated organiser / captain / admin routes (API-enforced privacy)
router.get('/', requireAuth, controller.list.bind(controller));
router.post('/', requireAuth, controller.create.bind(controller));
router.post('/remind-all', requireAuth, controller.remindAll.bind(controller));
router.post('/:id/resend', requireAuth, controller.resend.bind(controller));
router.post('/:id/revoke', requireAuth, controller.revoke.bind(controller));

// Public single-purpose token landing routes (NEVER expose phone numbers)
router.get('/token/:token', controller.getByToken.bind(controller));
router.post('/token/:token/accept', controller.accept.bind(controller));
router.post('/token/:token/decline', controller.decline.bind(controller));
router.post('/token/:token/report-spam', controller.reportSpam.bind(controller));

export const inviteRoutes = router;
