import { and, desc, eq, gte, lte, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { 
  InsertUser, users, 
  drivers, InsertDriver, Driver,
  orders, InsertOrder, Order,
  locationTracking, InsertLocationTracking,
  driverSchedule, InsertDriverSchedule,
  notifications, InsertNotification,
  payments, InsertPayment,
  reviews, InsertReview
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ============================================================================
// USER MANAGEMENT
// ============================================================================

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getUserById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result[0];
}

export async function getAllUsers() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(users).orderBy(desc(users.createdAt));
}

// ============================================================================
// DRIVER MANAGEMENT
// ============================================================================

export async function createDriver(driver: InsertDriver) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(drivers).values(driver);
  return result;
}

export async function getDriverByUserId(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(drivers).where(eq(drivers.userId, userId)).limit(1);
  return result[0];
}

export async function getDriverById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(drivers).where(eq(drivers.id, id)).limit(1);
  return result[0];
}

export async function getAllDrivers() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(drivers).orderBy(desc(drivers.createdAt));
}

export async function getAvailableDrivers() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(drivers).where(eq(drivers.isAvailable, true));
}

export async function updateDriverLocation(driverId: number, latitude: string, longitude: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(drivers)
    .set({ 
      currentLatitude: latitude, 
      currentLongitude: longitude,
      lastLocationUpdate: new Date()
    })
    .where(eq(drivers.id, driverId));
}

export async function updateDriverAvailability(driverId: number, isAvailable: boolean) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(drivers)
    .set({ isAvailable })
    .where(eq(drivers.id, driverId));
}

export async function updateDriverRating(driverId: number, newRating: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const driver = await getDriverById(driverId);
  if (!driver) throw new Error("Driver not found");
  
  const totalDeliveries = driver.totalDeliveries || 0;
  const currentRating = parseFloat(driver.rating || "5.00");
  const updatedRating = ((currentRating * totalDeliveries) + newRating) / (totalDeliveries + 1);
  
  await db.update(drivers)
    .set({ 
      rating: updatedRating.toFixed(2),
      totalDeliveries: totalDeliveries + 1
    })
    .where(eq(drivers.id, driverId));
}

// ============================================================================
// ORDER MANAGEMENT
// ============================================================================

export async function createOrder(order: InsertOrder) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(orders).values(order);
  return result;
}

export async function getOrderById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  return result[0];
}

export async function getOrderByOrderNumber(orderNumber: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(orders).where(eq(orders.orderNumber, orderNumber)).limit(1);
  return result[0];
}

export async function getOrdersByCustomer(customerId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(orders)
    .where(eq(orders.customerId, customerId))
    .orderBy(desc(orders.createdAt));
}

export async function getOrdersByDriver(driverId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(orders)
    .where(eq(orders.driverId, driverId))
    .orderBy(desc(orders.createdAt));
}

export async function getOrdersByStatus(status: string) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(orders)
    .where(eq(orders.status, status as any))
    .orderBy(desc(orders.createdAt));
}

export async function getAllOrders() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(orders).orderBy(desc(orders.createdAt));
}

export async function updateOrderStatus(orderId: number, status: string, additionalData?: Partial<Order>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const updateData: any = { status, ...additionalData };
  
  await db.update(orders)
    .set(updateData)
    .where(eq(orders.id, orderId));
}

export async function assignOrderToDriver(orderId: number, driverId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(orders)
    .set({ 
      driverId,
      status: "assigned"
    })
    .where(eq(orders.id, orderId));
}

// ============================================================================
// LOCATION TRACKING
// ============================================================================

export async function addLocationTracking(tracking: InsertLocationTracking) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(locationTracking).values(tracking);
}

export async function getLocationTrackingByOrder(orderId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(locationTracking)
    .where(eq(locationTracking.orderId, orderId))
    .orderBy(desc(locationTracking.timestamp));
}

export async function getLatestLocationForOrder(orderId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(locationTracking)
    .where(eq(locationTracking.orderId, orderId))
    .orderBy(desc(locationTracking.timestamp))
    .limit(1);
  return result[0];
}

// ============================================================================
// DRIVER SCHEDULE
// ============================================================================

export async function createDriverSchedule(schedule: InsertDriverSchedule) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(driverSchedule).values(schedule);
}

export async function getDriverSchedule(driverId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(driverSchedule)
    .where(and(
      eq(driverSchedule.driverId, driverId),
      eq(driverSchedule.isActive, true)
    ))
    .orderBy(driverSchedule.dayOfWeek);
}

export async function updateDriverSchedule(scheduleId: number, updates: Partial<InsertDriverSchedule>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(driverSchedule)
    .set(updates)
    .where(eq(driverSchedule.id, scheduleId));
}

// ============================================================================
// NOTIFICATIONS
// ============================================================================

export async function createNotification(notification: InsertNotification) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(notifications).values(notification);
}

export async function getNotificationsByUser(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt));
}

export async function getUnreadNotifications(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(notifications)
    .where(and(
      eq(notifications.userId, userId),
      eq(notifications.isRead, false)
    ))
    .orderBy(desc(notifications.createdAt));
}

export async function markNotificationAsRead(notificationId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(notifications)
    .set({ isRead: true })
    .where(eq(notifications.id, notificationId));
}

export async function markAllNotificationsAsRead(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(notifications)
    .set({ isRead: true })
    .where(and(
      eq(notifications.userId, userId),
      eq(notifications.isRead, false)
    ));
}

// ============================================================================
// PAYMENTS
// ============================================================================

export async function createPayment(payment: InsertPayment) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(payments).values(payment);
  return result;
}

export async function getPaymentsByOrder(orderId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(payments)
    .where(eq(payments.orderId, orderId));
}

export async function getPaymentsByDriver(driverId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(payments)
    .where(eq(payments.driverId, driverId))
    .orderBy(desc(payments.createdAt));
}

export async function updatePaymentStatus(paymentId: number, paymentStatus: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(payments)
    .set({ paymentStatus: paymentStatus as any })
    .where(eq(payments.id, paymentId));
}

export async function updatePayoutStatus(paymentId: number, payoutStatus: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(payments)
    .set({ payoutStatus: payoutStatus as any })
    .where(eq(payments.id, paymentId));
}

// ============================================================================
// REVIEWS
// ============================================================================

export async function createReview(review: InsertReview) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(reviews).values(review);
  
  // Update driver rating
  await updateDriverRating(review.driverId, review.rating);
}

export async function getReviewsByDriver(driverId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(reviews)
    .where(eq(reviews.driverId, driverId))
    .orderBy(desc(reviews.createdAt));
}

export async function getReviewByOrder(orderId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(reviews)
    .where(eq(reviews.orderId, orderId))
    .limit(1);
  return result[0];
}

// ============================================================================
// ANALYTICS & REPORTING
// ============================================================================

export async function getDeliveryStats() {
  const db = await getDb();
  if (!db) return null;
  
  const result = await db.select({
    totalOrders: sql<number>`count(*)`,
    pendingOrders: sql<number>`sum(case when ${orders.status} = 'pending' then 1 else 0 end)`,
    assignedOrders: sql<number>`sum(case when ${orders.status} = 'assigned' then 1 else 0 end)`,
    inTransitOrders: sql<number>`sum(case when ${orders.status} = 'in_transit' then 1 else 0 end)`,
    deliveredOrders: sql<number>`sum(case when ${orders.status} = 'delivered' then 1 else 0 end)`,
    cancelledOrders: sql<number>`sum(case when ${orders.status} = 'cancelled' then 1 else 0 end)`,
  }).from(orders);
  
  return result[0];
}

export async function getDriverPerformanceStats(driverId: number) {
  const db = await getDb();
  if (!db) return null;
  
  const driver = await getDriverById(driverId);
  if (!driver) return null;
  
  const orderStats = await db.select({
    totalDeliveries: sql<number>`count(*)`,
    completedDeliveries: sql<number>`sum(case when ${orders.status} = 'delivered' then 1 else 0 end)`,
    averageDeliveryTime: sql<number>`avg(timestampdiff(minute, ${orders.actualPickupTime}, ${orders.actualDeliveryTime}))`,
  }).from(orders)
    .where(eq(orders.driverId, driverId));
  
  return {
    ...driver,
    ...orderStats[0]
  };
}

export async function getRevenueStats() {
  const db = await getDb();
  if (!db) return null;
  
  const result = await db.select({
    totalRevenue: sql<number>`sum(${payments.amount})`,
    totalDriverPayouts: sql<number>`sum(${payments.driverPayout})`,
    totalPlatformFees: sql<number>`sum(${payments.platformFee})`,
    completedPayments: sql<number>`sum(case when ${payments.paymentStatus} = 'completed' then 1 else 0 end)`,
    pendingPayments: sql<number>`sum(case when ${payments.paymentStatus} = 'pending' then 1 else 0 end)`,
  }).from(payments);
  
  return result[0];
}
