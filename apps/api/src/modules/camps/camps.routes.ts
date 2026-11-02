import { Router } from 'express';
import { CampsController } from './camps.controller.js';

const router = Router();
const controller = new CampsController();

router.get('/', controller.getCamps);
router.get('/:id', controller.getCampById);

export const campRoutes = router;

