import { Router } from 'express';
import { SubscriptionsController } from './subscriptions.controller.js';
import { requireAuth, requireAcademyOwnerOrStaff } from '../../middleware/auth.js';

const router = Router();
const controller = new SubscriptionsController();

// Publicly visible plans
router.get('/plans', controller.getPlans);

// Protected academy subscription actions
router.post('/checkout', requireAuth, controller.createCheckout);
router.post('/verify', requireAuth, controller.verifyPayment);
router.get('/academy/:academyId', requireAuth, requireAcademyOwnerOrStaff, controller.getMySubscription);
router.get('/academy/:academyId/invoices', requireAuth, requireAcademyOwnerOrStaff, controller.getInvoices);

export const subscriptionRoutes = router;

