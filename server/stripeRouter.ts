import { z } from "zod";
import { protectedProcedure, router } from "./_core/trpc";
import { getOrCreateStripeCustomer, createDeliveryCheckoutSession, getCheckoutSession } from "./stripe";
import { getDb } from "./db";
import { users, payments, orders } from "../drizzle/schema";
import { eq } from "drizzle-orm";

export const stripeRouter = router({
  /**
   * Create a checkout session for an order
   */
  createCheckoutSession: protectedProcedure
    .input(
      z.object({
        orderId: z.number(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");

      // Get order details
      const [order] = await db
        .select()
        .from(orders)
        .where(eq(orders.id, input.orderId))
        .limit(1);

      if (!order) {
        throw new Error("Order not found");
      }

      if (order.customerId !== ctx.user.id) {
        throw new Error("Unauthorized");
      }

      // Get or create Stripe customer
      const stripeCustomerId = await getOrCreateStripeCustomer({
        userId: ctx.user.id,
        email: ctx.user.email || "",
        name: ctx.user.name,
        stripeCustomerId: ctx.user.stripeCustomerId,
      });

      // Update user with Stripe customer ID if new
      if (!ctx.user.stripeCustomerId) {
        await db
          .update(users)
          .set({ stripeCustomerId })
          .where(eq(users.id, ctx.user.id));
      }

      // Create or get payment record
      let [payment] = await db
        .select()
        .from(payments)
        .where(eq(payments.orderId, input.orderId))
        .limit(1);

      if (!payment) {
        // Create payment record
        const [newPayment] = await db
          .insert(payments)
          .values({
            orderId: input.orderId,
            customerId: ctx.user.id,
            amount: order.deliveryFee || "0",
            paymentMethod: "card",
            paymentStatus: "pending",
          })
          .$returningId();

        [payment] = await db
          .select()
          .from(payments)
          .where(eq(payments.id, newPayment.id))
          .limit(1);
      }

      if (!payment) {
        throw new Error("Failed to create payment record");
      }

      // Create Stripe checkout session
      const origin = ctx.req.headers.origin || "http://localhost:3000";
      const session = await createDeliveryCheckoutSession({
        orderId: order.id,
        orderNumber: order.orderNumber,
        amount: parseFloat(order.deliveryFee || "0"),
        customerId: stripeCustomerId,
        customerEmail: ctx.user.email || "",
        customerName: ctx.user.name,
        successUrl: `${origin}/orders?payment=success&session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${origin}/orders?payment=cancelled`,
      });

      // Update payment with session ID
      await db
        .update(payments)
        .set({
          stripeSessionId: session.sessionId,
        })
        .where(eq(payments.id, payment.id));

      return {
        sessionId: session.sessionId,
        url: session.url,
      };
    }),

  /**
   * Get payment history for current user
   */
  getPaymentHistory: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");

    const userPayments = await db
      .select({
        id: payments.id,
        orderId: payments.orderId,
        amount: payments.amount,
        paymentMethod: payments.paymentMethod,
        paymentStatus: payments.paymentStatus,
        transactionId: payments.transactionId,
        stripeSessionId: payments.stripeSessionId,
        createdAt: payments.createdAt,
        orderNumber: orders.orderNumber,
        deliveryAddress: orders.deliveryAddress,
      })
      .from(payments)
      .innerJoin(orders, eq(payments.orderId, orders.id))
      .where(eq(payments.customerId, ctx.user.id))
      .orderBy(payments.createdAt);

    return userPayments;
  }),

  /**
   * Get payment details for an order
   */
  getOrderPayment: protectedProcedure
    .input(
      z.object({
        orderId: z.number(),
      })
    )
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");

      const [payment] = await db
        .select()
        .from(payments)
        .where(eq(payments.orderId, input.orderId))
        .limit(1);

      if (!payment) {
        return null;
      }

      // Verify ownership
      if (payment.customerId !== ctx.user.id) {
        throw new Error("Unauthorized");
      }

      return payment;
    }),

  /**
   * Verify checkout session
   */
  verifyCheckoutSession: protectedProcedure
    .input(
      z.object({
        sessionId: z.string(),
      })
    )
    .query(async ({ input }) => {
      const session = await getCheckoutSession(input.sessionId);

      return {
        status: session.payment_status,
        customerEmail: session.customer_email,
        amountTotal: session.amount_total ? session.amount_total / 100 : 0,
      };
    }),
});
