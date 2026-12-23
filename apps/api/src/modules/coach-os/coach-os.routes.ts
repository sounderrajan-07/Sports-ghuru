import { Router } from 'express';
import { CoachOsController } from './coach-os.controller.js';
import { requireAuth } from '../../middleware/auth.js';

const router = Router();
const controller = new CoachOsController();

router.use(requireAuth);

router.get('/overview', controller.getOverview);
router.get('/athletes', controller.getAthleteLinks);
router.post('/invitations', controller.inviteAthlete);
router.get('/my-invitations', controller.getMyAthleteInvitations);
router.patch('/invitations/:id/respond', controller.respondToInvitation);

router.get('/training-plans', controller.getTrainingPlans);
router.post('/training-plans', controller.createTrainingPlan);
router.post('/training-plans/:id/assign', controller.assignTrainingPlan);
router.get('/assignments', controller.getAssignments);
router.patch('/assignments/:id/status', controller.updateAssignmentStatus);

router.get('/assessments', controller.getAssessments);
router.post('/assessments', controller.createAssessment);

router.get('/bookings', controller.getBookings);
router.post('/bookings', controller.createBooking);
router.patch('/bookings/:id/status', controller.updateBookingStatus);

// Phase 6: Squad Builder Suggestion, Opposition Scouting, Parent Progress Report & Trial Pipeline CRM
router.get('/squad-suggestion', controller.getSquadSuggestion);
router.get('/scouting', controller.getOppositionScouting);
router.post('/parent-report', controller.generateParentReport);
router.get('/trial-pipeline', controller.getTrialPipeline);
router.patch('/trial-pipeline/:id/stage', controller.updateTrialPipelineStage);

export const coachOsRoutes = router;
