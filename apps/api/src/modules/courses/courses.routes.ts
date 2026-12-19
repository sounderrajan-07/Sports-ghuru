import { Router } from 'express';
import { CoursesController } from './courses.controller.js';
import { requireAuth, requireRoles } from '../../middleware/auth.js';

const router = Router();
const controller = new CoursesController();

router.get('/', controller.listPublic.bind(controller));
router.get('/my', requireAuth, controller.getMy.bind(controller));
router.get('/:id', controller.getOne.bind(controller));

router.post(
  '/',
  requireAuth,
  requireRoles('ACADEMY_OWNER', 'COACH', 'SUPER_ADMIN', 'SPORTS_ADMIN'),
  controller.create.bind(controller)
);
router.patch('/:id', requireAuth, controller.update.bind(controller));
router.post('/:id/enrol', requireAuth, controller.enrol.bind(controller));
router.patch('/enrolments/:enrolId/progress', requireAuth, controller.updateProgress.bind(controller));
router.post('/enrolments/:enrolId/attendance', requireAuth, controller.markAttendance.bind(controller));
router.post('/enrolments/:enrolId/pay', requireAuth, controller.recordPayment.bind(controller));

export const courseRoutes = router;
