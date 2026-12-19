import { Router } from 'express';
import { TrialsController } from './trials.controller.js';
import { requireAuth, optionalAuth, requireAcademyOwnerOrStaff } from '../../middleware/auth.js';
import { publicWriteLimiter } from '../../middleware/rateLimit.js';

const router = Router();
const controller = new TrialsController();

// Public / Authenticated guest booking
router.post('/request', publicWriteLimiter, optionalAuth, controller.createTrialRequest);

// Guardian's own requests
router.get('/my-requests', requireAuth, controller.getUserTrials);

// Academy management endpoints
router.get('/academy/:academyId', requireAuth, requireAcademyOwnerOrStaff, controller.getAcademyTrials);
router.get('/academy/:academyId/stats', requireAuth, requireAcademyOwnerOrStaff, controller.getAcademyStats);
router.patch('/:trialId/status', requireAuth, controller.updateStatus);
router.post('/:trialId/enrol', requireAuth, controller.recordEnrolment);

export const trialRoutes = router;

