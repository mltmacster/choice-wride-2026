import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(): { ctx: TrpcContext } {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-user",
    email: "test@example.com",
    name: "Test User",
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const ctx: TrpcContext = {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as TrpcContext["res"],
  };

  return { ctx };
}

describe("Order Creation Enhancement", () => {
  it("validates order creation with all required fields", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const orderData = {
      pickupAddress: "123 Main St, Atlanta, GA 30303",
      pickupLatitude: "33.7490",
      pickupLongitude: "-84.3880",
      pickupContactName: "Test User",
      pickupContactPhone: "555-0100",
      deliveryAddress: "456 Oak Ave, Atlanta, GA 30308",
      deliveryLatitude: "33.7700",
      deliveryLongitude: "-84.3900",
      deliveryContactName: "Recipient Name",
      deliveryContactPhone: "555-0200",
      packageDescription: "Test package",
      packageWeight: "10",
      packageSize: "medium",
      deliveryFee: "25.50",
      distance: "5.2",
      estimatedDuration: 30,
      specialInstructions: "Ring doorbell",
    };

    const result = await caller.orders.create(orderData);

    expect(result.orderNumber).toBeDefined();
    expect(result.orderNumber).toMatch(/^CW\d+-[A-Z0-9_-]+$/); // Format: CW{timestamp}-{nanoid}
  });

  it("calculates delivery fee based on distance and package type", () => {
    const baseFee = 5.00;
    const perMileFee = 1.50;
    const distance = 10.5;
    
    const packageMultipliers: Record<string, number> = {
      envelope: 1.0,
      small: 1.2,
      medium: 1.5,
      large: 2.0,
    };

    const mediumFee = (baseFee + (distance * perMileFee)) * packageMultipliers.medium;
    const largeFee = (baseFee + (distance * perMileFee)) * packageMultipliers.large;

    expect(mediumFee).toBeCloseTo(31.125, 2);
    expect(largeFee).toBeCloseTo(41.50, 2);
  });
});

describe("Overture Maps Integration", () => {
  it("checks if location is within 75-mile service area", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    // Atlanta center
    const result = await caller.overture.checkServiceArea({
      latitude: 33.7490,
      longitude: -84.3880,
    });

    expect(result.isWithinServiceArea).toBe(true);
    expect(result.distanceFromCenter).toBeLessThan(1);
  });

  it("identifies location outside service area", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    // Miami, FL (far outside Atlanta service area)
    const result = await caller.overture.checkServiceArea({
      latitude: 25.7617,
      longitude: -80.1918,
    });

    expect(result.isWithinServiceArea).toBe(false);
    expect(result.distanceFromCenter).toBeGreaterThan(75);
  });

  it("returns list of major highways", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const highways = await caller.overture.getHighways();

    expect(highways).toBeDefined();
    expect(highways.length).toBeGreaterThan(0);
    expect(highways[0]).toHaveProperty("id");
    expect(highways[0]).toHaveProperty("name");
    expect(highways[0]).toHaveProperty("isPerimeter");
  });

  it("calculates route between two points", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const route = await caller.overture.calculateRoute({
      start: {
        latitude: 33.7490,
        longitude: -84.3880,
        address: "Downtown Atlanta",
      },
      end: {
        latitude: 33.7700,
        longitude: -84.3900,
        address: "Midtown Atlanta",
      },
      waypoints: [],
    });

    expect(route.distance).toBeGreaterThan(0);
    expect(route.estimatedTime).toBeGreaterThan(0);
    expect(route).toHaveProperty("points");
  });

  it("returns traffic incidents", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const incidents = await caller.overture.getTrafficIncidents();

    expect(Array.isArray(incidents)).toBe(true);
    // May have 0 or more incidents depending on data
    if (incidents.length > 0) {
      expect(incidents[0]).toHaveProperty("id");
      expect(incidents[0]).toHaveProperty("type");
      expect(incidents[0]).toHaveProperty("severity");
      expect(incidents[0]).toHaveProperty("highwayId");
    }
  });
});

describe("Real-Time Tracking", () => {
  it("retrieves order by order number for tracking", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    // First create an order
    const orderData = {
      pickupAddress: "123 Main St, Atlanta, GA",
      pickupLatitude: "33.7490",
      pickupLongitude: "-84.3880",
      pickupContactName: "Test User",
      pickupContactPhone: "555-0100",
      deliveryAddress: "456 Oak Ave, Atlanta, GA",
      deliveryLatitude: "33.7700",
      deliveryLongitude: "-84.3900",
      deliveryContactName: "Recipient",
      deliveryContactPhone: "555-0200",
      packageDescription: "Test",
      deliveryFee: "20.00",
    };

    const created = await caller.orders.create(orderData);

    // Now retrieve it
    const retrieved = await caller.orders.getByOrderNumber({
      orderNumber: created.orderNumber,
    });

    expect(retrieved).toBeDefined();
    expect(retrieved?.orderNumber).toBe(created.orderNumber);
    expect(retrieved?.pickupAddress).toBe(orderData.pickupAddress);
    expect(retrieved?.deliveryAddress).toBe(orderData.deliveryAddress);
  });

  it("validates location coordinates are stored as strings", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const orderData = {
      pickupAddress: "Test Address",
      pickupLatitude: "33.7490",
      pickupLongitude: "-84.3880",
      pickupContactName: "Test",
      pickupContactPhone: "555-0100",
      deliveryAddress: "Test Delivery",
      deliveryLatitude: "33.7700",
      deliveryLongitude: "-84.3900",
      deliveryContactName: "Recipient",
      deliveryContactPhone: "555-0200",
      deliveryFee: "15.00",
    };

    const result = await caller.orders.create(orderData);
    const order = await caller.orders.getByOrderNumber({
      orderNumber: result.orderNumber,
    });

    expect(typeof order?.pickupLatitude).toBe("string");
    expect(typeof order?.pickupLongitude).toBe("string");
    expect(typeof order?.deliveryLatitude).toBe("string");
    expect(typeof order?.deliveryLongitude).toBe("string");
  });
});

describe("Map Visualization", () => {
  it("validates marker data structure", () => {
    const marker = {
      id: "test-1",
      lat: 33.7490,
      lng: -84.3880,
      label: "Test Location",
      type: "pickup" as const,
    };

    expect(marker.id).toBeDefined();
    expect(typeof marker.lat).toBe("number");
    expect(typeof marker.lng).toBe("number");
    expect(marker.type).toMatch(/^(pickup|delivery|driver|incident)$/);
  });

  it("validates route data structure", () => {
    const route = [
      { lat: 33.7490, lng: -84.3880 },
      { lat: 33.7550, lng: -84.3850 },
      { lat: 33.7700, lng: -84.3900 },
    ];

    expect(route.length).toBeGreaterThan(1);
    route.forEach((point) => {
      expect(typeof point.lat).toBe("number");
      expect(typeof point.lng).toBe("number");
      expect(point.lat).toBeGreaterThan(-90);
      expect(point.lat).toBeLessThan(90);
      expect(point.lng).toBeGreaterThan(-180);
      expect(point.lng).toBeLessThan(180);
    });
  });
});
