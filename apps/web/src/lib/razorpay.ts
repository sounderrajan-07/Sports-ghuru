/**
 * Razorpay Checkout loader + opener shared by subscription and entry-fee
 * payments. The script is injected lazily (only when a checkout starts) so
 * the payment SDK never loads on ordinary pages.
 */
let razorpayScriptPromise: Promise<void> | null = null;

export function loadRazorpayCheckout(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if ((window as any).Razorpay) return Promise.resolve();
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      razorpayScriptPromise = null;
      reject(new Error('Unable to load the payment gateway. Check your connection and try again.'));
    };
    document.body.appendChild(script);
  });
  return razorpayScriptPromise;
}

export interface RazorpayPaymentResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

/**
 * Opens Razorpay Checkout for a server-created order and resolves with the
 * signed handler response. Rejects with a readable message on dismiss/failure.
 * The caller MUST verify the signature server-side before granting anything.
 */
export async function openRazorpayCheckout(opts: {
  keyId: string;
  amount: number;
  currency?: string;
  orderId: string;
  name?: string;
  description?: string;
  prefillName?: string;
  prefillEmail?: string;
}): Promise<RazorpayPaymentResponse> {
  await loadRazorpayCheckout();
  const RazorpayCtor = (window as any).Razorpay;
  if (!RazorpayCtor) throw new Error('Payment gateway failed to load. Please retry.');

  return new Promise<RazorpayPaymentResponse>((resolve, reject) => {
    let settled = false;
    const checkout = new RazorpayCtor({
      key: opts.keyId,
      amount: opts.amount,
      currency: opts.currency || 'INR',
      name: opts.name || 'Sports Ghuru',
      description: opts.description || '',
      order_id: opts.orderId,
      prefill: { name: opts.prefillName || '', email: opts.prefillEmail || '' },
      theme: { color: '#047857' },
      handler: (response: RazorpayPaymentResponse) => {
        settled = true;
        resolve(response);
      },
      modal: {
        ondismiss: () => {
          if (!settled) {
            settled = true;
            reject(new Error('Payment cancelled.'));
          }
        },
      },
    });
    checkout.on('payment.failed', (resp: any) => {
      if (!settled) {
        settled = true;
        reject(new Error(resp?.error?.description || 'Payment failed. Please try again.'));
      }
    });
    checkout.open();
  });
}
