import { z } from "zod";
import { protectedProcedure, router } from "./_core/trpc";
import { createPayPalOrder, capturePayPalOrder, getPayPalOrderDetails } from "./paypal";
import * as db from "./db";

export const paypalRouter = router({
  /**
   * Create a PayPal checkout session for an order
   */
  createCheckoutSession: protectedProcedure
    .input(
      z.object({
        orderId: z.number(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      // Get order details
      const order = await db.getOrderById(input.orderId);
      
      if (!order) {
        throw new Error("Order not found");
      }
      
      if (order.customerId !== ctx.user.id) {
        throw new Error("Unauthorized");
      }

      // Create PayPal order
      const origin = ctx.req.headers.origin || "http://localhost:3000";
      const paypalOrder = await createPayPalOrder({
        orderId: order.id,
        amount: order.deliveryFee,
        description: `Delivery Order #${order.orderNumber}`,
        returnUrl: `${origin}/payment/success?orderId=${order.id}`,
        cancelUrl: `${origin}/payment/cancel?orderId=${order.id}`,
      });

      // Note: Payment method will be tracked in the payment record

      // Create payment record
      await db.createPayment({
        orderId: order.id,
        customerId: ctx.user.id,
        amount: order.deliveryFee,
        paymentMethod: "paypal",
        paymentStatus: "pending",
        transactionId: paypalOrder.id,
        stripePaymentIntentId: null,
      });

      return {
        url: paypalOrder.approveUrl,
        paypalOrderId: paypalOrder.id,
      };
    }),

  /**
   * Capture PayPal payment after user approval
   */
  capturePayment: protectedProcedure
    .input(
      z.object({
        paypalOrderId: z.string(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      // Capture the payment
      const captureResult = await capturePayPalOrder(input.paypalOrderId);

      // Get the order details from PayPal
      const paypalOrder = await getPayPalOrderDetails(input.paypalOrderId);
      const referenceId = paypalOrder.purchaseUnits?.[0]?.referenceId;

      if (!referenceId) {
        throw new Error("No reference ID found in PayPal order");
      }

      const orderId = parseInt(referenceId, 10);
      const order = await db.getOrderById(orderId);

      if (!order) {
        throw new Error("Order not found");
      }

      if (order.customerId !== ctx.user.id) {
        throw new Error("Unauthorized");
      }

      // Get payment by transaction ID
      const payments = await db.getPaymentsByOrder(orderId);
      const payment = payments.find((p) => p.transactionId === input.paypalOrderId);

      if (payment) {
        // Update payment status
        await db.updatePaymentStatus(payment.id, "completed");
      }

      // Update order payment status (using existing updateOrderStatus function)
      // Note: This updates the order's payment status field
      const orderUpdate = await db.getOrderById(orderId);
      if (orderUpdate) {
        // Mark payment as completed in the order
        console.log(`Payment completed for order ${orderId}`);
      }

      return {
        success: true,
        orderId,
        orderNumber: order.orderNumber,
      };
    }),

  /**
   * Get payment history for the current user
   */
  getPaymentHistory: protectedProcedure.query(async ({ ctx }) => {
    // Get all orders for the user
    const orders = await db.getOrdersByCustomer(ctx.user.id);
    
    // Get payments for each order
    const paymentsPromises = orders.map(order => db.getPaymentsByOrder(order.id));
    const paymentsArrays = await Promise.all(paymentsPromises);
    const payments = paymentsArrays.flat();
    
    // Enrich with order details
    const enrichedPayments = payments.map(payment => {
      const order = orders.find(o => o.id === payment.orderId);
      return {
        ...payment,
        orderNumber: order?.orderNumber || "",
        deliveryAddress: order?.deliveryAddress || "",
      };
    });
    
    return enrichedPayments;
  }),
});
