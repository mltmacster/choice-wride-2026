import Stripe from "stripe";

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error("STRIPE_SECRET_KEY is not set");
}

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2025-12-15.clover",
});

/**
 * Create a Stripe customer or retrieve existing one
 */
export async function getOrCreateStripeCustomer(params: {
  userId: number;
  email: string;
  name?: string | null;
  stripeCustomerId?: string | null;
}): Promise<string> {
  // Return existing customer ID if available
  if (params.stripeCustomerId) {
    return params.stripeCustomerId;
  }

  // Create new Stripe customer
  const customer = await stripe.customers.create({
    email: params.email,
    name: params.name || undefined,
    metadata: {
      userId: params.userId.toString(),
    },
  });

  return customer.id;
}

/**
 * Create a checkout session for delivery payment
 */
export async function createDeliveryCheckoutSession(params: {
  orderId: number;
  orderNumber: string;
  amount: number; // in dollars
  customerId: string;
  customerEmail: string;
  customerName?: string | null;
  successUrl: string;
  cancelUrl: string;
}): Promise<{ sessionId: string; url: string }> {
  const session = await stripe.checkout.sessions.create({
    customer: params.customerId,
    customer_email: params.customerEmail,
    client_reference_id: params.orderId.toString(),
    payment_method_types: ["card"],
    line_items: [
      {
        price_data: {
          currency: "usd",
          product_data: {
            name: `Delivery Service - Order ${params.orderNumber}`,
            description: "Choice Wride 2026 Delivery Fee",
          },
          unit_amount: Math.round(params.amount * 100), // Convert to cents
        },
        quantity: 1,
      },
    ],
    mode: "payment",
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    allow_promotion_codes: true,
    metadata: {
      orderId: params.orderId.toString(),
      orderNumber: params.orderNumber,
      customerEmail: params.customerEmail,
      customerName: params.customerName || "",
    },
  });

  if (!session.url) {
    throw new Error("Failed to create checkout session URL");
  }

  return {
    sessionId: session.id,
    url: session.url,
  };
}

/**
 * Retrieve payment intent details
 */
export async function getPaymentIntent(paymentIntentId: string) {
  return await stripe.paymentIntents.retrieve(paymentIntentId);
}

/**
 * Create a payout for driver (requires Stripe Connect setup)
 * Note: This is a simplified version. Full implementation requires Stripe Connect accounts
 */
export async function createDriverPayout(params: {
  driverId: number;
  amount: number;
  description: string;
  metadata?: Record<string, string>;
}): Promise<{ payoutId: string; status: string }> {
  // This is a placeholder for Stripe Connect payout
  // In production, you would:
  // 1. Have drivers create Stripe Connect accounts
  // 2. Use stripe.transfers.create() to send funds to connected accounts
  
  console.log("[Stripe] Driver payout requested:", params);
  
  // For now, return a mock response
  // TODO: Implement full Stripe Connect integration
  return {
    payoutId: `po_mock_${Date.now()}`,
    status: "pending",
  };
}

/**
 * List customer payment methods
 */
export async function listCustomerPaymentMethods(customerId: string) {
  const paymentMethods = await stripe.customers.listPaymentMethods(customerId, {
    type: "card",
  });
  
  return paymentMethods.data;
}

/**
 * Retrieve checkout session details
 */
export async function getCheckoutSession(sessionId: string) {
  return await stripe.checkout.sessions.retrieve(sessionId);
}
