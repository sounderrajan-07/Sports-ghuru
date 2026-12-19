import { Request, Response, NextFunction } from 'express';
import { SubscriptionsService } from './subscriptions.service.js';
import { subscriptionCheckoutSchema, subscriptionVerifySchema } from '@sports-ghuru/shared';
import { AuthenticatedRequest } from '../../middleware/auth.js';

const subscriptionsService = new SubscriptionsService();

function actorOf(req: AuthenticatedRequest) {
  // requireAuth guarantees this exists on protected routes.
  return { userId: req.user!.userId, role: req.user!.role };
}

export class SubscriptionsController {
  async getPlans(req: Request, res: Response, next: NextFunction) {
    try {
      const plans = await subscriptionsService.getPlans();
      res.json({
        success: true,
        data: plans,
      });
    } catch (err) {
      next(err);
    }
  }

  async createCheckout(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Auth required' } });
      }

      const validated = subscriptionCheckoutSchema.parse(req.body);
      const order = await subscriptionsService.createCheckoutOrder(actorOf(req), validated);

      res.setHeader('Cache-Control', 'no-store');
      res.status(201).json({
        success: true,
        data: order,
      });
    } catch (err) {
      next(err);
    }
  }

  async verifyPayment(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Auth required' } });
      }

      // Validated (not blindly destructured) and the academy ownership + payment
      // signature are enforced in the service. The old handler accepted any
      // academy id and fabricated a payment id, activating paid plans for free.
      const input = subscriptionVerifySchema.parse(req.body);
      const result = await subscriptionsService.verifyAndActivateSubscription({
        actor: actorOf(req),
        academyId: input.academyId,
        razorpayOrderId: input.razorpayOrderId,
        razorpayPaymentId: input.razorpayPaymentId,
        razorpaySignature: input.razorpaySignature,
        tier: input.tier,
      });

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async getMySubscription(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const academyId = req.params.academyId;
      const subscription = await subscriptionsService.getAcademySubscription(academyId);

      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        success: true,
        data: subscription,
      });
    } catch (err) {
      next(err);
    }
  }

  async getInvoices(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const academyId = req.params.academyId;
      const invoices = await subscriptionsService.getAcademyInvoices(academyId);

      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        success: true,
        data: invoices,
      });
    } catch (err) {
      next(err);
    }
  }
}
