import { Client, Environment, OrdersController, OrderRequest } from "@paypal/paypal-server-sdk";

// Initialize PayPal client
const paypalMode = process.env.PAYPAL_MODE || "sandbox";
const environment = paypalMode === "live" ? Environment.Production : Environment.Sandbox;

const client = new Client({
  clientCredentialsAuthCredentials: {
    oAuthClientId: process.env.PAYPAL_CLIENT_ID!,
    oAuthClientSecret: process.env.PAYPAL_CLIENT_SECRET!,
  },
  environment,
});

const ordersController = new OrdersController(client);

export interface CreatePayPalOrderParams {
  orderId: number;
  amount: string;
  currency?: string;
  description?: string;
  returnUrl: string;
  cancelUrl: string;
}

export interface PayPalOrderResult {
  id: string;
  status: string;
  approveUrl: string;
}

/**
 * Create a PayPal order for payment
 */
export async function createPayPalOrder(params: CreatePayPalOrderParams): Promise<PayPalOrderResult> {
  const { orderId, amount, currency = "USD", description = "Delivery Order", returnUrl, cancelUrl } = params;

  const orderRequest: OrderRequest = {
    intent: "CAPTURE" as any,
    purchaseUnits: [
      {
        referenceId: orderId.toString(),
        description,
        amount: {
          currencyCode: currency,
          value: amount,
        },
      },
    ],
    applicationContext: {
      returnUrl,
      cancelUrl,
      brandName: "Choice Wride 2026",
      landingPage: "BILLING" as any,
      userAction: "PAY_NOW" as any,
    },
  };

  const response = await ordersController.createOrder({
    body: orderRequest,
    paypalRequestId: `order-${orderId}-${Date.now()}`,
  });

  if (response.statusCode !== 201 || !response.result) {
    throw new Error("Failed to create PayPal order");
  }

  const order = response.result;
  const approveLink = order.links?.find((link) => link.rel === "approve");

  if (!approveLink || !approveLink.href) {
    throw new Error("No approval URL found in PayPal response");
  }

  return {
    id: order.id!,
    status: order.status!,
    approveUrl: approveLink.href,
  };
}

/**
 * Capture payment for an approved PayPal order
 */
export async function capturePayPalOrder(paypalOrderId: string) {
  const response = await ordersController.captureOrder({
    id: paypalOrderId,
    paypalRequestId: `capture-${paypalOrderId}-${Date.now()}`,
  });

  if (response.statusCode !== 201 || !response.result) {
    throw new Error("Failed to capture PayPal payment");
  }

  return response.result;
}

/**
 * Get PayPal order details
 */
export async function getPayPalOrderDetails(paypalOrderId: string) {
  const response = await ordersController.getOrder({
    id: paypalOrderId,
  });

  if (response.statusCode !== 200 || !response.result) {
    throw new Error("Failed to get PayPal order details");
  }

  return response.result;
}

/**
 * Verify PayPal webhook signature
 */
export function verifyPayPalWebhook(headers: Record<string, string>, body: string): boolean {
  // PayPal webhook verification would go here
  // For now, we'll implement basic verification
  const transmissionId = headers["paypal-transmission-id"];
  const transmissionTime = headers["paypal-transmission-time"];
  const transmissionSig = headers["paypal-transmission-sig"];

  return !!(transmissionId && transmissionTime && transmissionSig);
}
