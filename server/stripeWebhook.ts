import type { Request, Response } from "express";
import Stripe from "stripe";
import { stripe } from "./stripe";
import { getDb } from "./db";
import { payments } from "../drizzle/schema";
import { eq } from "drizzle-orm";

const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET;

if (!WEBHOOK_SECRET) {
  console.warn("[Stripe Webhook] STRIPE_WEBHOOK_SECRET not set - webhooks will not work");
}

/**
 * Handle Stripe webhook events
 * This endpoint must be registered with express.raw() middleware
 */
export async function handleStripeWebhook(req: Request, res: Response) {
  const sig = req.headers["stripe-signature"];

  if (!sig || !WEBHOOK_SECRET) {
    console.error("[Stripe Webhook] Missing signature or webhook secret");
    return res.status(400).send("Webhook Error: Missing signature");
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      WEBHOOK_SECRET
    );
  } catch (err) {
    const error = err as Error;
    console.error("[Stripe Webhook] Signature verification failed:", error.message);
    return res.status(400).send(`Webhook Error: ${error.message}`);
  }

  // Handle test events
  if (event.id.startsWith("evt_test_")) {
    console.log("[Stripe Webhook] Test event detected, returning verification response");
    return res.json({ verified: true });
  }

  console.log("[Stripe Webhook] Received event:", event.type, event.id);

  try {
    switch (event.type) {
      case "checkout.session.completed":
        await handleCheckoutSessionCompleted(event.data.object as Stripe.Checkout.Session);
        break;

      case "payment_intent.succeeded":
        await handlePaymentIntentSucceeded(event.data.object as Stripe.PaymentIntent);
        break;

      case "payment_intent.payment_failed":
        await handlePaymentIntentFailed(event.data.object as Stripe.PaymentIntent);
        break;

      case "customer.created":
        console.log("[Stripe Webhook] Customer created:", event.data.object.id);
        break;

      default:
        console.log("[Stripe Webhook] Unhandled event type:", event.type);
    }

    res.json({ received: true });
  } catch (error) {
    console.error("[Stripe Webhook] Error processing event:", error);
    res.status(500).send("Webhook processing error");
  }
}

/**
 * Handle successful checkout session completion
 */
async function handleCheckoutSessionCompleted(session: Stripe.Checkout.Session) {
  console.log("[Stripe Webhook] Checkout session completed:", session.id);

  const orderId = session.metadata?.orderId;
  if (!orderId) {
    console.error("[Stripe Webhook] No orderId in session metadata");
    return;
  }

  const db = await getDb();
  if (!db) {
    console.error("[Stripe Webhook] Database not available");
    return;
  }

  // Update payment record
  try {
    await db
      .update(payments)
      .set({
        stripePaymentIntentId: session.payment_intent as string,
        stripeSessionId: session.id,
        paymentStatus: "completed",
        updatedAt: new Date(),
      })
      .where(eq(payments.orderId, parseInt(orderId)));

    console.log("[Stripe Webhook] Payment record updated for order:", orderId);
  } catch (error) {
    console.error("[Stripe Webhook] Failed to update payment:", error);
  }
}

/**
 * Handle successful payment intent
 */
async function handlePaymentIntentSucceeded(paymentIntent: Stripe.PaymentIntent) {
  console.log("[Stripe Webhook] Payment intent succeeded:", paymentIntent.id);

  const db = await getDb();
  if (!db) {
    console.error("[Stripe Webhook] Database not available");
    return;
  }

  try {
    await db
      .update(payments)
      .set({
        paymentStatus: "completed",
        updatedAt: new Date(),
      })
      .where(eq(payments.stripePaymentIntentId, paymentIntent.id));

    console.log("[Stripe Webhook] Payment status updated to completed");
  } catch (error) {
    console.error("[Stripe Webhook] Failed to update payment status:", error);
  }
}

/**
 * Handle failed payment intent
 */
async function handlePaymentIntentFailed(paymentIntent: Stripe.PaymentIntent) {
  console.log("[Stripe Webhook] Payment intent failed:", paymentIntent.id);

  const db = await getDb();
  if (!db) {
    console.error("[Stripe Webhook] Database not available");
    return;
  }

  try {
    await db
      .update(payments)
      .set({
        paymentStatus: "failed",
        updatedAt: new Date(),
      })
      .where(eq(payments.stripePaymentIntentId, paymentIntent.id));

    console.log("[Stripe Webhook] Payment status updated to failed");
  } catch (error) {
    console.error("[Stripe Webhook] Failed to update payment status:", error);
  }
}
