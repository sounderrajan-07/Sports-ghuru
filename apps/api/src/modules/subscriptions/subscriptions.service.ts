import crypto from 'crypto';
import { prisma } from '../../utils/prisma.js';
import { config } from '../../config/index.js';
import { SubscriptionCheckoutInput } from '@sports-ghuru/shared';

type Actor = { userId: string; role: string };

const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'SPORTS_ADMIN']);

function fail(message: string, statusCode: number, code: string): never {
  throw Object.assign(new Error(message), { statusCode, code });
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function periodEnd(start: Date, billingInterval: string): Date {
  const end = new Date(start);
  if (billingInterval === 'ANNUAL') end.setFullYear(end.getFullYear() + 1);
  else end.setMonth(end.getMonth() + 1);
  return end;
}

async function razorpayRequest(path: string, init: RequestInit = {}) {
  const auth = Buffer.from(`${config.razorpay.keyId}:${config.razorpay.keySecret}`).toString('base64');
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    ...init,
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const body: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    fail(
      `Payment provider rejected the request: ${body?.error?.description || res.statusText}`,
      502,
      'PAYMENT_PROVIDER_ERROR'
    );
  }
  return body;
}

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

  private async authorizeAcademy(actor: Actor, academyId: string) {
    const academy = await prisma.academy.findUnique({ where: { id: academyId } });
    if (!academy) fail('Academy not found', 404, 'NOT_FOUND');
    if (academy.ownerId !== actor.userId && !ADMIN_ROLES.has(actor.role)) {
      fail('You do not have permission to manage this academy subscription', 403, 'FORBIDDEN');
    }
    return academy;
  }

  async createCheckoutOrder(actor: Actor, input: SubscriptionCheckoutInput) {
    const academy = await this.authorizeAcademy(actor, input.academyId);

    const plan = await prisma.subscriptionPlan.findFirst({
      where: { tier: input.tier, isActive: true },
    });

    if (!plan) fail('Subscription plan not found', 404, 'PLAN_NOT_FOUND');

    const amountPaise = plan.priceInr * 100;
    let razorpayOrderId: string;

    if (config.paymentsMode === 'razorpay') {
      // Real order so the amount is fixed server-side; the client can never
      // submit its own price.
      const order = await razorpayRequest('/orders', {
        method: 'POST',
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: `academy_${academy.id.slice(0, 8)}_${Date.now()}`,
          notes: { academyId: academy.id, tier: plan.tier },
        }),
      });
      if (!order?.id) fail('Payment provider did not return an order id', 502, 'PAYMENT_PROVIDER_ERROR');
      razorpayOrderId = String(order.id);
    } else {
      // Explicit sandbox mode (never active in production).
      razorpayOrderId = `order_mock_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
    }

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
      transactionId: transaction.id,
      amount: amountPaise,
      currency: 'INR',
      keyId: config.razorpay.keyId,
      mode: config.paymentsMode,
      plan: {
        tier: plan.tier,
        name: plan.name,
        priceInr: plan.priceInr,
      },
      academyName: academy.name,
    };
  }

  async verifyAndActivateSubscription(params: {
    actor: Actor;
    academyId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature?: string;
    tier: string;
  }) {
    const { actor, academyId, razorpayOrderId, razorpayPaymentId, razorpaySignature, tier } = params;

    await this.authorizeAcademy(actor, academyId);

    const plan = await prisma.subscriptionPlan.findFirst({ where: { tier, isActive: true } });
    if (!plan) fail('Subscription plan not found', 404, 'PLAN_NOT_FOUND');

    // The order must have been created by *this* academy, for *this* amount.
    // Previously any authenticated user could activate any academy by posting a
    // made-up order id, which bypassed payment entirely.
    const transaction = await prisma.paymentTransaction.findUnique({
      where: { razorpayOrderId },
    });

    if (!transaction) fail('Payment order not found', 404, 'PAYMENT_ORDER_NOT_FOUND');
    if (transaction.academyId !== academyId) {
      fail('Payment order does not belong to this academy', 403, 'PAYMENT_ORDER_MISMATCH');
    }
    if (transaction.amountInr !== plan.priceInr) {
      fail('Payment amount does not match the selected plan', 400, 'PAYMENT_AMOUNT_MISMATCH');
    }

    // Idempotency: repeating the same successful verification is safe.
    if (transaction.status === 'SUCCESS') {
      if (transaction.razorpayPaymentId && transaction.razorpayPaymentId === razorpayPaymentId) {
        const existing = await prisma.academySubscription.findFirst({
          where: { id: transaction.subscriptionId || '__none__' },
          include: { plan: true },
        });
        if (existing) {
          return {
            subscription: existing,
            message: `${existing.plan.name} subscription is already active.`,
          };
        }
      }
      fail('This payment order has already been used', 409, 'PAYMENT_ALREADY_USED');
    }
    if (transaction.status !== 'CREATED') {
      fail('This payment order is no longer payable', 409, 'PAYMENT_ORDER_CLOSED');
    }

    if (config.paymentsMode === 'razorpay') {
      if (!razorpaySignature) {
        fail('Payment signature is required', 400, 'PAYMENT_SIGNATURE_MISSING');
      }
      const expected = crypto
        .createHmac('sha256', config.razorpay.keySecret)
        .update(`${razorpayOrderId}|${razorpayPaymentId}`)
        .digest('hex');
      if (!safeEqualHex(expected, String(razorpaySignature))) {
        fail('Payment signature verification failed', 400, 'PAYMENT_SIGNATURE_INVALID');
      }

      // Confirm with the provider that the payment is captured, for the right
      // order and the right amount. A valid signature alone does not prove the
      // amount was paid as expected.
      const payment = await razorpayRequest(`/payments/${encodeURIComponent(razorpayPaymentId)}`);
      const paidAmount = Number(payment?.amount);
      const orderMatches = payment?.order_id === razorpayOrderId;
      const statusOk = payment?.status === 'captured' || payment?.status === 'authorized';
      if (!orderMatches || paidAmount !== transaction.amountInr * 100 || !statusOk) {
        fail('Payment could not be verified with the provider', 400, 'PAYMENT_VERIFICATION_FAILED');
      }
    }

    const startDate = new Date();
    const endDate = periodEnd(startDate, plan.billingInterval);

    const result = await prisma.$transaction(async (tx) => {
      // Claim the transaction first: the conditional update makes double-spend
      // (two concurrent verify calls) impossible.
      const claimed = await tx.paymentTransaction.updateMany({
        where: { id: transaction.id, status: 'CREATED' },
        data: {
          razorpayPaymentId,
          status: 'SUCCESS',
        },
      });
      if (claimed.count === 0) {
        fail('This payment order has already been used', 409, 'PAYMENT_ALREADY_USED');
      }

      const subscription = await tx.academySubscription.create({
        data: {
          academyId,
          planId: plan.id,
          status: 'ACTIVE',
          startDate,
          endDate,
        },
      });

      await tx.paymentTransaction.update({
        where: { id: transaction.id },
        data: { subscriptionId: subscription.id },
      });

      return subscription;
    });

    return {
      subscription: result,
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
      take: 200,
    });

    return payments;
  }
}
