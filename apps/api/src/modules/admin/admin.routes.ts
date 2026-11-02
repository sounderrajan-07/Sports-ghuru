import { Router } from 'express';
import { AdminController } from './admin.controller.js';
import { requireAuth, requireRoles } from '../../middleware/auth.js';

const router = Router();
const controller = new AdminController();

// Restrict all admin endpoints to SUPER_ADMIN & SPORTS_ADMIN
router.use(requireAuth, requireRoles('SUPER_ADMIN', 'SPORTS_ADMIN'));

router.get('/stats', controller.getDashboardStats);

// Academies
router.get('/academies/pending', controller.getPendingAcademies);
router.get('/academies/all', controller.getAllAcademies);
router.post('/academies/:id/verify', controller.verifyAcademy);
router.post('/academies/:id/reject', controller.rejectAcademy);
router.post('/academies/:id/request-changes', controller.requestAcademyChanges);
router.patch('/academies/:id/featured', controller.toggleFeaturedAcademy);

// Users
router.get('/users', controller.getUsers);
router.patch('/users/:id/status', controller.updateUserStatus);
router.patch('/users/:id/role', controller.updateUserRole);

// News Management
router.get('/news', controller.getNews);
router.post('/news', controller.createNews);
router.patch('/news/:id', controller.updateNews);
router.delete('/news/:id', controller.deleteNews);

// Events & Competitions Management
router.get('/events', controller.getEvents);
router.post('/events', controller.createEvent);
router.patch('/events/:id', controller.updateEvent);
router.delete('/events/:id', controller.deleteEvent);

// Live Scores Management
router.get('/scores', controller.getMatches);
router.post('/scores', controller.createMatch);
router.patch('/scores/:id', controller.updateMatch);
router.delete('/scores/:id', controller.deleteMatch);

export const adminRoutes = router;

