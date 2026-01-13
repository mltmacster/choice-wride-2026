import { describe, expect, it } from "vitest";
import { createPayPalOrder } from "./paypal";

describe("PayPal Integration", () => {
  it("should validate PayPal credentials by creating a test order", async () => {
    // Skip test if credentials are not provided
    if (!process.env.PAYPAL_CLIENT_ID || !process.env.PAYPAL_CLIENT_SECRET) {
      console.warn("PayPal credentials not found, skipping test");
      return;
    }

    // Create a minimal test order to validate credentials
    const result = await createPayPalOrder({
      orderId: 999999,
      amount: "10.00",
      currency: "USD",
      description: "Test Order - Credential Validation",
      returnUrl: "https://example.com/success",
      cancelUrl: "https://example.com/cancel",
    });

    // Verify the response structure
    expect(result).toBeDefined();
    expect(result.id).toBeDefined();
    expect(result.status).toBeDefined();
    expect(result.approveUrl).toBeDefined();
    expect(result.approveUrl).toContain("paypal.com");
    
    console.log("✅ PayPal credentials validated successfully");
    console.log(`Test order created: ${result.id}`);
  }, 30000); // 30 second timeout for API call
});
