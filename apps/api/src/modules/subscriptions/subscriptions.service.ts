import crypto from 'crypto';
import { prisma } from '../../utils/prisma.js';
import { config } from '../../config/index.js';
import { SubscriptionCheckoutInput } from '@sports-ghuru/shared';

export class SubscriptionsService {
  async getPlans() {
    const plans = await prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      orderBy: { priceInr: 'asc' },
    });

    return plans.map((p) => ({
      ...p,
      features: JSON.parse(p.featuresJson || '[]'),
    }));
  }

  async createCheckoutOrder(ownerId: string, input: SubscriptionCheckoutInput) {
    const academy = await prisma.academy.findUnique({
      where: { id: input.academyId },
    });

    if (!academy) {
      const error: any = new Error('Academy not found');
      error.statusCode = 404;
      throw error;
    }

    if (academy.ownerId !== ownerId) {
      const error: any = new Error('You do not own this academy');
      error.statusCode = 403;
      throw error;
    }

    const plan = await prisma.subscriptionPlan.findFirst({
      where: { tier: input.tier, isActive: true },
    });

    if (!plan) {
      const error: any = new Error('Subscription plan not found');
      error.statusCode = 404;
      throw error;
    }

    // Generate mock/test Razorpay Order ID
    const razorpayOrderId = `order_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    // Create payment transaction in CREATED state
    const transaction = await prisma.paymentTransaction.create({
      data: {
        academyId: academy.id,
        amountInr: plan.priceInr,
        razorpayOrderId,
        status: 'CREATED',
        paymentMethod: 'UPI',
      },
    });

    return {
      orderId: razorpayOrderId,
      amount: plan.priceInr * 100, // paise
      currency: 'INR',
      keyId: config.razorpay.keyId,
      plan: {
        tier: plan.tier,
        name: plan.name,
        priceInr: plan.priceInr,
      },
      academyName: academy.name,
    };
  }

  async verifyAndActivateSubscription(
    academyId: string,
    razorpayOrderId: string,
    razorpayPaymentId: string,
    tier: string
  ) {
    const plan = await prisma.subscriptionPlan.findFirst({
      where: { tier },
    });

    if (!plan) {
      const error: any = new Error('Plan not found');
      error.statusCode = 404;
      throw error;
    }

    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + 30); // 30 days active

    // Update or create active subscription
    const subscription = await prisma.academySubscription.create({
      data: {
        academyId,
        planId: plan.id,
        status: 'ACTIVE',
        startDate,
        endDate,
      },
    });

    // Update payment transaction
    await prisma.paymentTransaction.updateMany({
      where: { razorpayOrderId },
      data: {
        subscriptionId: subscription.id,
        razorpayPaymentId,
        status: 'SUCCESS',
      },
    });

    return {
      subscription,
      message: `${plan.name} subscription activated successfully! Valid until ${endDate.toLocaleDateString()}`,
    };
  }

  async getAcademySubscription(academyId: string) {
    const subscription = await prisma.academySubscription.findFirst({
      where: { academyId, status: 'ACTIVE' },
      include: {
        plan: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!subscription) return null;

    return {
      ...subscription,
      plan: {
        ...subscription.plan,
        features: JSON.parse(subscription.plan.featuresJson || '[]'),
      },
    };
  }

  async getAcademyInvoices(academyId: string) {
    const payments = await prisma.paymentTransaction.findMany({
      where: { academyId, status: 'SUCCESS' },
      include: {
        subscription: {
          include: { plan: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return payments;
  }
}

