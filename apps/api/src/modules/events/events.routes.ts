import { Router } from 'express';
import { EventsController } from './events.controller.js';

const router = Router();
const controller = new EventsController();

router.get('/', controller.getEvents);
router.get('/:slug', controller.getEventBySlug);

export const eventRoutes = router;

