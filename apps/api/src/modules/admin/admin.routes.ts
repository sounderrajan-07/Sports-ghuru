import { Router } from 'express';
import { AdminController } from './admin.controller.js';
import { requireAuth, requireRoles } from '../../middleware/auth.js';

const router = Router();
const controller = new AdminController();

// Restrict all admin endpoints to SUPER_ADMIN & SPORTS_ADMIN
router.use(requireAuth, requireRoles('SUPER_ADMIN', 'SPORTS_ADMIN'));

router.get('/stats', controller.getDashboardStats);
router.get('/academies/pending', controller.getPendingAcademies);
router.post('/academies/:id/verify', controller.verifyAcademy);
router.post('/academies/:id/reject', controller.rejectAcademy);
router.post('/academies/:id/request-changes', controller.requestAcademyChanges);
router.get('/users', controller.getUsers);
router.patch('/users/:id/status', controller.updateUserStatus);

export const adminRoutes = router;

