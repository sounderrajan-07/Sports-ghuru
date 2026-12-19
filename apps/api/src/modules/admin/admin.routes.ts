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

// Athletes & Verification Claims
router.get('/athletes', controller.getAthletes);
router.patch('/athletes/:id/verify', controller.verifyAthlete);
router.patch('/athletes/:id/visibility', controller.toggleAthleteVisibility);
router.get('/athlete-claims', controller.getAthleteClaims);
router.patch('/athlete-claims/:id', controller.resolveAthleteClaim);

// Coaches & Tournaments
router.get('/coaches', controller.getCoaches);
router.patch('/coaches/:id/verify', controller.verifyCoach);
router.get('/tournaments', controller.getTournaments);
router.patch('/tournaments/:id/status', controller.updateTournamentStatus);
router.patch('/tournaments/:id/moderate', controller.moderateTournament);
router.delete('/tournaments/:id', controller.deleteTournament);
router.get('/tournament-media', controller.getTournamentMedia);
router.patch('/users/:id/verify-roles', controller.verifyUserRoles);

// Trial Bookings Governance
router.get('/trials', controller.getTrialBookings);
router.patch('/trials/:id/archive', controller.archiveTrialBooking);
router.delete('/trials/:id', controller.deleteTrialBooking);

export const adminRoutes = router;

