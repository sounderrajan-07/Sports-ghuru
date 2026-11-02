import { Router } from 'express';
import { AcademiesController } from './academies.controller.js';
import { requireAuth, requireAcademyOwnerOrStaff } from '../../middleware/auth.js';

const router = Router();
const controller = new AcademiesController();

// Public routes
router.get('/', controller.getPublicAcademies);
router.get('/featured', controller.getFeaturedAcademies);
router.get('/:slug', controller.getAcademyBySlug);

// Academy Portal routes
router.post('/register', requireAuth, controller.createAcademy);
router.get('/portal/my-academy', requireAuth, controller.getMyAcademy);
router.put('/:id', requireAuth, requireAcademyOwnerOrStaff, controller.updateAcademy);

export const academyRoutes = router;

