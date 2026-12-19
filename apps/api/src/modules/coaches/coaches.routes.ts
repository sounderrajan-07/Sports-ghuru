import { Router } from 'express';
import { CoachesController } from './coaches.controller.js';
import { requireAuth } from '../../middleware/auth.js';

const router = Router();
const controller = new CoachesController();

router.get('/', controller.getCoaches);
router.get('/me', requireAuth, controller.getMyCoachProfile);
router.post('/me', requireAuth, controller.upsertMyCoachProfile);
router.get('/:id', controller.getCoachById);

export const coachRoutes = router;

