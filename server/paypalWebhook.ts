import { Request, Response } from "express";
import { verifyPayPalWebhook } from "./paypal";
import * as db from "./db";

/**
 * PayPal Webhook Handler
 * Handles payment events from PayPal
 */
export async function handlePayPalWebhook(req: Request, res: Response) {
  try {
    // Verify webhook signature
    const headers: Record<string, string> = {};
    Object.keys(req.headers).forEach((key) => {
      const value = req.headers[key];
      if (typeof value === "string") {
        headers[key] = value;
      }
    });

    const body = JSON.stringify(req.body);
    const isValid = verifyPayPalWebhook(headers, body);

    if (!isValid) {
      console.error("[PayPal Webhook] Invalid signature");
      return res.status(401).json({ error: "Invalid signature" });
    }

    const event = req.body;
    console.log(`[PayPal Webhook] Received event: ${event.event_type}`);

    // Handle different event types
    switch (event.event_type) {
      case "PAYMENT.CAPTURE.COMPLETED":
        await handlePaymentCaptureCompleted(event);
        break;

      case "PAYMENT.CAPTURE.DENIED":
        await handlePaymentCaptureDenied(event);
        break;

      case "CHECKOUT.ORDER.APPROVED":
        console.log("[PayPal Webhook] Order approved, waiting for capture");
        break;

      case "CHECKOUT.ORDER.COMPLETED":
        await handleCheckoutOrderCompleted(event);
        break;

      default:
        console.log(`[PayPal Webhook] Unhandled event type: ${event.event_type}`);
    }

    // Acknowledge receipt
    res.json({ received: true });
  } catch (error) {
    console.error("[PayPal Webhook] Error processing webhook:", error);
    res.status(500).json({ error: "Webhook processing failed" });
  }
}

/**
 * Handle PAYMENT.CAPTURE.COMPLETED event
 */
async function handlePaymentCaptureCompleted(event: any) {
  try {
    const resource = event.resource;
    const paypalOrderId = resource.supplementary_data?.related_ids?.order_id;
    const captureId = resource.id;
    const amount = resource.amount?.value;
    const currency = resource.amount?.currency_code;

    console.log(`[PayPal Webhook] Payment captured: ${captureId} for order ${paypalOrderId}`);

    if (!paypalOrderId) {
      console.error("[PayPal Webhook] No PayPal order ID found in event");
      return;
    }

    // Find payment by transaction ID (PayPal order ID)
    const payments = await db.getDb().then(async (database) => {
      if (!database) return [];
      const { payments } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      return database.select().from(payments).where(eq(payments.transactionId, paypalOrderId));
    });

    if (payments.length === 0) {
      console.error(`[PayPal Webhook] No payment found for PayPal order ${paypalOrderId}`);
      return;
    }

    const payment = payments[0];

    // Update payment status
    await db.updatePaymentStatus(payment.id, "completed");

    // Get order and update status
    const order = await db.getOrderById(payment.orderId);
    if (order) {
      await db.updateOrderStatus(order.id, "confirmed");
      console.log(`[PayPal Webhook] Order ${order.orderNumber} marked as confirmed`);

      // TODO: Send notification to customer
      console.log(`[PayPal Webhook] Should send notification to customer ${order.customerId}`);
    }

    console.log(`[PayPal Webhook] Payment ${payment.id} marked as completed`);
  } catch (error) {
    console.error("[PayPal Webhook] Error handling payment capture completed:", error);
  }
}

/**
 * Handle PAYMENT.CAPTURE.DENIED event
 */
async function handlePaymentCaptureDenied(event: any) {
  try {
    const resource = event.resource;
    const paypalOrderId = resource.supplementary_data?.related_ids?.order_id;
    const captureId = resource.id;

    console.log(`[PayPal Webhook] Payment denied: ${captureId} for order ${paypalOrderId}`);

    if (!paypalOrderId) {
      console.error("[PayPal Webhook] No PayPal order ID found in event");
      return;
    }

    // Find payment by transaction ID
    const payments = await db.getDb().then(async (database) => {
      if (!database) return [];
      const { payments } = await import("../drizzle/schema");
      const { eq } = await import("drizzle-orm");
      return database.select().from(payments).where(eq(payments.transactionId, paypalOrderId));
    });

    if (payments.length === 0) {
      console.error(`[PayPal Webhook] No payment found for PayPal order ${paypalOrderId}`);
      return;
    }

    const payment = payments[0];

    // Update payment status
    await db.updatePaymentStatus(payment.id, "failed");

    // Get order and update status
    const order = await db.getOrderById(payment.orderId);
    if (order) {
      await db.updateOrderStatus(order.id, "cancelled");
      console.log(`[PayPal Webhook] Order ${order.orderNumber} marked as cancelled`);

      // TODO: Send notification to customer
      console.log(`[PayPal Webhook] Should send notification to customer ${order.customerId}`);
    }

    console.log(`[PayPal Webhook] Payment ${payment.id} marked as failed`);
  } catch (error) {
    console.error("[PayPal Webhook] Error handling payment capture denied:", error);
  }
}

/**
 * Handle CHECKOUT.ORDER.COMPLETED event
 */
async function handleCheckoutOrderCompleted(event: any) {
  try {
    const resource = event.resource;
    const paypalOrderId = resource.id;
    const purchaseUnits = resource.purchase_units || [];
    
    if (purchaseUnits.length > 0) {
      const referenceId = purchaseUnits[0].reference_id;
      console.log(`[PayPal Webhook] Checkout completed for order reference: ${referenceId}`);
      
      // The actual payment capture will be handled by PAYMENT.CAPTURE.COMPLETED
      // This event just confirms the checkout flow completed
    }
  } catch (error) {
    console.error("[PayPal Webhook] Error handling checkout order completed:", error);
  }
}
