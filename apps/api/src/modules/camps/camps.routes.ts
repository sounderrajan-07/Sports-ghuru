import { Router } from 'express';
import { CampsController } from './camps.controller.js';
import { optionalAuth } from '../../middleware/auth.js';
import { publicWriteLimiter } from '../../middleware/rateLimit.js';

const router = Router();
const controller = new CampsController();

router.get('/', controller.getCamps);
router.get('/:id', controller.getCampById);
router.post('/:id/register', publicWriteLimiter, optionalAuth, controller.registerForCamp);

export const campRoutes = router;

