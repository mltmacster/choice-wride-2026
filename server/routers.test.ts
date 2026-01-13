import { describe, expect, it, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createMockContext(user?: AuthenticatedUser): TrpcContext {
  return {
    user: user || null,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as TrpcContext["res"],
  };
}

function createTestUser(role: "user" | "admin" | "driver" = "user"): AuthenticatedUser {
  return {
    id: 1,
    openId: "test-user",
    email: "test@example.com",
    name: "Test User",
    loginMethod: "manus",
    role,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };
}

describe("Auth Router", () => {
  it("should return user info when authenticated", async () => {
    const user = createTestUser();
    const ctx = createMockContext(user);
    const caller = appRouter.createCaller(ctx);

    const result = await caller.auth.me();
    expect(result).toEqual(user);
  });

  it("should return null when not authenticated", async () => {
    const ctx = createMockContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.auth.me();
    expect(result).toBeNull();
  });

  it("should successfully logout", async () => {
    const user = createTestUser();
    const ctx = createMockContext(user);
    const caller = appRouter.createCaller(ctx);

    const result = await caller.auth.logout();
    expect(result).toEqual({ success: true });
  });
});

describe("Driver Router", () => {
  it("should allow admin to list all drivers", async () => {
    const admin = createTestUser("admin");
    const ctx = createMockContext(admin);
    const caller = appRouter.createCaller(ctx);

    const result = await caller.drivers.list();
    expect(Array.isArray(result)).toBe(true);
  });

  it("should deny non-admin from listing drivers", async () => {
    const user = createTestUser("user");
    const ctx = createMockContext(user);
    const caller = appRouter.createCaller(ctx);

    await expect(caller.drivers.list()).rejects.toThrow();
  });

  it("should allow authenticated users to view available drivers", async () => {
    const user = createTestUser();
    const ctx = createMockContext(user);
    const caller = appRouter.createCaller(ctx);

    const result = await caller.drivers.available();
    expect(Array.isArray(result)).toBe(true);
  });
});

describe("Orders Router", () => {
  it("should allow authenticated users to view their orders", async () => {
    const user = createTestUser();
    const ctx = createMockContext(user);
    const caller = appRouter.createCaller(ctx);

    const result = await caller.orders.myOrders();
    expect(Array.isArray(result)).toBe(true);
  });

  it("should allow admin to list all orders", async () => {
    const admin = createTestUser("admin");
    const ctx = createMockContext(admin);
    const caller = appRouter.createCaller(ctx);

    const result = await caller.orders.list({});
    expect(Array.isArray(result)).toBe(true);
  });

  it("should allow admin to list orders by status", async () => {
    const admin = createTestUser("admin");
    const ctx = createMockContext(admin);
    const caller = appRouter.createCaller(ctx);

    const result = await caller.orders.list({ status: "pending" });
    expect(Array.isArray(result)).toBe(true);
  });

  it("should deny non-admin from listing all orders", async () => {
    const user = createTestUser("user");
    const ctx = createMockContext(user);
    const caller = appRouter.createCaller(ctx);

    await expect(caller.orders.list({})).rejects.toThrow();
  });
});

describe("Notifications Router", () => {
  it("should allow authenticated users to view their notifications", async () => {
    const user = createTestUser();
    const ctx = createMockContext(user);
    const caller = appRouter.createCaller(ctx);

    const result = await caller.notifications.list();
    expect(Array.isArray(result)).toBe(true);
  });

  it("should allow authenticated users to view unread notifications", async () => {
    const user = createTestUser();
    const ctx = createMockContext(user);
    const caller = appRouter.createCaller(ctx);

    const result = await caller.notifications.unread();
    expect(Array.isArray(result)).toBe(true);
  });

  it("should allow marking all notifications as read", async () => {
    const user = createTestUser();
    const ctx = createMockContext(user);
    const caller = appRouter.createCaller(ctx);

    const result = await caller.notifications.markAllAsRead();
    expect(result).toEqual({ success: true });
  });
});

describe("Analytics Router", () => {
  it("should allow admin to view delivery stats", async () => {
    const admin = createTestUser("admin");
    const ctx = createMockContext(admin);
    const caller = appRouter.createCaller(ctx);

    const result = await caller.analytics.deliveryStats();
    expect(result).toBeDefined();
  });

  it("should allow admin to view revenue stats", async () => {
    const admin = createTestUser("admin");
    const ctx = createMockContext(admin);
    const caller = appRouter.createCaller(ctx);

    const result = await caller.analytics.revenueStats();
    expect(result).toBeDefined();
  });

  it("should deny non-admin from viewing delivery stats", async () => {
    const user = createTestUser("user");
    const ctx = createMockContext(user);
    const caller = appRouter.createCaller(ctx);

    await expect(caller.analytics.deliveryStats()).rejects.toThrow();
  });

  it("should deny non-admin from viewing revenue stats", async () => {
    const user = createTestUser("user");
    const ctx = createMockContext(user);
    const caller = appRouter.createCaller(ctx);

    await expect(caller.analytics.revenueStats()).rejects.toThrow();
  });
});

describe("Tracking Router", () => {
  it("should allow authenticated users to view location history", async () => {
    const user = createTestUser();
    const ctx = createMockContext(user);
    const caller = appRouter.createCaller(ctx);

    const result = await caller.tracking.getHistory({ orderId: 1 });
    expect(Array.isArray(result)).toBe(true);
  });

  it("should allow authenticated users to view latest location", async () => {
    const user = createTestUser();
    const ctx = createMockContext(user);
    const caller = appRouter.createCaller(ctx);

    const result = await caller.tracking.getLatest({ orderId: 1 });
    expect(result === undefined || result !== null).toBe(true);
  });
});

describe("Payments Router", () => {
  it("should allow authenticated users to view payments for their orders", async () => {
    const user = createTestUser();
    const ctx = createMockContext(user);
    const caller = appRouter.createCaller(ctx);

    const result = await caller.payments.getByOrder({ orderId: 1 });
    expect(Array.isArray(result)).toBe(true);
  });
});

describe("Reviews Router", () => {
  it("should allow authenticated users to view reviews for a driver", async () => {
    const user = createTestUser();
    const ctx = createMockContext(user);
    const caller = appRouter.createCaller(ctx);

    const result = await caller.reviews.getByDriver({ driverId: 1 });
    expect(Array.isArray(result)).toBe(true);
  });
});
