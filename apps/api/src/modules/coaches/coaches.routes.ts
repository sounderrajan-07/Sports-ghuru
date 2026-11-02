import { Router } from 'express';
import { CoachesController } from './coaches.controller.js';

const router = Router();
const controller = new CoachesController();

router.get('/', controller.getCoaches);
router.get('/:id', controller.getCoachById);

export const coachRoutes = router;

