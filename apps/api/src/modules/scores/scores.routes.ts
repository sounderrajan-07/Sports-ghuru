import { Router } from 'express';
import { ScoresController } from './scores.controller.js';

const router = Router();
const controller = new ScoresController();

router.get('/live', controller.getLiveScores);
router.get('/:id', controller.getMatchById);

export const scoreRoutes = router;

