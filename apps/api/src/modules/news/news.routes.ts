import { Router } from 'express';
import { NewsController } from './news.controller.js';

const router = Router();
const controller = new NewsController();

router.get('/', controller.getNews);
router.get('/breaking', controller.getBreakingNews);
router.get('/trending', controller.getTrendingNews);
router.get('/:slug', controller.getNewsBySlug);

export const newsRoutes = router;

