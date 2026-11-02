import { Request, Response, NextFunction } from 'express';
import { SubscriptionsService } from './subscriptions.service.js';
import { subscriptionCheckoutSchema } from '@sports-ghuru/shared';
import { AuthenticatedRequest } from '../../middleware/auth.js';

const subscriptionsService = new SubscriptionsService();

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
      const order = await subscriptionsService.createCheckoutOrder(req.user.userId, validated);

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
      const { academyId, razorpayOrderId, razorpayPaymentId, tier } = req.body;
      const result = await subscriptionsService.verifyAndActivateSubscription(
        academyId,
        razorpayOrderId,
        razorpayPaymentId || `pay_${Date.now()}`,
        tier
      );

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

      res.json({
        success: true,
        data: invoices,
      });
    } catch (err) {
      next(err);
    }
  }
}

