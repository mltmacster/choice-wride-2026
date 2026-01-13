import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, decimal, boolean, index } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extended with role-based access for customers, drivers, and admins.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  stripeCustomerId: varchar("stripeCustomerId", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Driver profiles with extended information for delivery management
 */
export const drivers = mysqlTable("drivers", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  phone: varchar("phone", { length: 20 }),
  vehicleType: varchar("vehicleType", { length: 50 }), // car, bike, van, truck
  vehiclePlate: varchar("vehiclePlate", { length: 20 }),
  licenseNumber: varchar("licenseNumber", { length: 50 }),
  isAvailable: boolean("isAvailable").default(false).notNull(),
  currentLatitude: decimal("currentLatitude", { precision: 10, scale: 8 }),
  currentLongitude: decimal("currentLongitude", { precision: 11, scale: 8 }),
  lastLocationUpdate: timestamp("lastLocationUpdate"),
  rating: decimal("rating", { precision: 3, scale: 2 }).default("5.00"),
  totalDeliveries: int("totalDeliveries").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  userIdIdx: index("userId_idx").on(table.userId),
  availableIdx: index("available_idx").on(table.isAvailable),
}));

export type Driver = typeof drivers.$inferSelect;
export type InsertDriver = typeof drivers.$inferInsert;

/**
 * Delivery orders with complete tracking information
 */
export const orders = mysqlTable("orders", {
  id: int("id").autoincrement().primaryKey(),
  customerId: int("customerId").notNull().references(() => users.id),
  driverId: int("driverId").references(() => drivers.id),
  orderNumber: varchar("orderNumber", { length: 32 }).notNull().unique(),
  status: mysqlEnum("status", [
    "pending",
    "assigned",
    "picked_up",
    "in_transit",
    "delivered",
    "cancelled"
  ]).default("pending").notNull(),
  
  // Pickup details
  pickupAddress: text("pickupAddress").notNull(),
  pickupLatitude: decimal("pickupLatitude", { precision: 10, scale: 8 }).notNull(),
  pickupLongitude: decimal("pickupLongitude", { precision: 11, scale: 8 }).notNull(),
  pickupContactName: varchar("pickupContactName", { length: 100 }),
  pickupContactPhone: varchar("pickupContactPhone", { length: 20 }),
  
  // Delivery details
  deliveryAddress: text("deliveryAddress").notNull(),
  deliveryLatitude: decimal("deliveryLatitude", { precision: 10, scale: 8 }).notNull(),
  deliveryLongitude: decimal("deliveryLongitude", { precision: 11, scale: 8 }).notNull(),
  deliveryContactName: varchar("deliveryContactName", { length: 100 }).notNull(),
  deliveryContactPhone: varchar("deliveryContactPhone", { length: 20 }).notNull(),
  
  // Package details
  packageDescription: text("packageDescription"),
  packageWeight: decimal("packageWeight", { precision: 10, scale: 2 }), // in kg
  packageSize: varchar("packageSize", { length: 20 }), // small, medium, large
  
  // Pricing
  deliveryFee: decimal("deliveryFee", { precision: 10, scale: 2 }).notNull(),
  distance: decimal("distance", { precision: 10, scale: 2 }), // in km
  estimatedDuration: int("estimatedDuration"), // in minutes
  
  // Timestamps
  scheduledPickupTime: timestamp("scheduledPickupTime"),
  actualPickupTime: timestamp("actualPickupTime"),
  estimatedDeliveryTime: timestamp("estimatedDeliveryTime"),
  actualDeliveryTime: timestamp("actualDeliveryTime"),
  
  // Notes
  specialInstructions: text("specialInstructions"),
  customerNotes: text("customerNotes"),
  driverNotes: text("driverNotes"),
  
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  customerIdIdx: index("customerId_idx").on(table.customerId),
  driverIdIdx: index("driverId_idx").on(table.driverId),
  statusIdx: index("status_idx").on(table.status),
  orderNumberIdx: index("orderNumber_idx").on(table.orderNumber),
}));

export type Order = typeof orders.$inferSelect;
export type InsertOrder = typeof orders.$inferInsert;

/**
 * Real-time location tracking history for deliveries
 */
export const locationTracking = mysqlTable("locationTracking", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull().references(() => orders.id),
  driverId: int("driverId").notNull().references(() => drivers.id),
  latitude: decimal("latitude", { precision: 10, scale: 8 }).notNull(),
  longitude: decimal("longitude", { precision: 11, scale: 8 }).notNull(),
  speed: decimal("speed", { precision: 5, scale: 2 }), // in km/h
  heading: int("heading"), // 0-360 degrees
  accuracy: decimal("accuracy", { precision: 10, scale: 2 }), // in meters
  timestamp: timestamp("timestamp").defaultNow().notNull(),
}, (table) => ({
  orderIdIdx: index("orderId_idx").on(table.orderId),
  timestampIdx: index("timestamp_idx").on(table.timestamp),
}));

export type LocationTracking = typeof locationTracking.$inferSelect;
export type InsertLocationTracking = typeof locationTracking.$inferInsert;

/**
 * Driver availability schedule
 */
export const driverSchedule = mysqlTable("driverSchedule", {
  id: int("id").autoincrement().primaryKey(),
  driverId: int("driverId").notNull().references(() => drivers.id),
  dayOfWeek: int("dayOfWeek").notNull(), // 0=Sunday, 6=Saturday
  startTime: varchar("startTime", { length: 5 }).notNull(), // HH:MM format
  endTime: varchar("endTime", { length: 5 }).notNull(), // HH:MM format
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  driverIdIdx: index("driverId_idx").on(table.driverId),
}));

export type DriverSchedule = typeof driverSchedule.$inferSelect;
export type InsertDriverSchedule = typeof driverSchedule.$inferInsert;

/**
 * Notifications for order updates
 */
export const notifications = mysqlTable("notifications", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  orderId: int("orderId").references(() => orders.id),
  type: mysqlEnum("type", [
    "order_created",
    "order_assigned",
    "order_picked_up",
    "order_in_transit",
    "order_delivered",
    "order_cancelled",
    "driver_assigned",
    "payment_received"
  ]).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  message: text("message").notNull(),
  isRead: boolean("isRead").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index("userId_idx").on(table.userId),
  isReadIdx: index("isRead_idx").on(table.isRead),
}));

export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = typeof notifications.$inferInsert;

/**
 * Payment transactions
 */
export const payments = mysqlTable("payments", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull().references(() => orders.id),
  customerId: int("customerId").notNull().references(() => users.id),
  driverId: int("driverId").references(() => drivers.id),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  paymentMethod: varchar("paymentMethod", { length: 50 }), // card, cash, wallet
  paymentStatus: mysqlEnum("paymentStatus", [
    "pending",
    "completed",
    "failed",
    "refunded"
  ]).default("pending").notNull(),
  transactionId: varchar("transactionId", { length: 100 }),
  stripePaymentIntentId: varchar("stripePaymentIntentId", { length: 255 }),
  stripeSessionId: varchar("stripeSessionId", { length: 255 }),
  driverPayout: decimal("driverPayout", { precision: 10, scale: 2 }),
  platformFee: decimal("platformFee", { precision: 10, scale: 2 }),
  payoutStatus: mysqlEnum("payoutStatus", [
    "pending",
    "completed",
    "failed"
  ]).default("pending"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  orderIdIdx: index("orderId_idx").on(table.orderId),
  customerIdIdx: index("customerId_idx").on(table.customerId),
  driverIdIdx: index("driverId_idx").on(table.driverId),
}));

export type Payment = typeof payments.$inferSelect;
export type InsertPayment = typeof payments.$inferInsert;

/**
 * Driver ratings and reviews
 */
export const reviews = mysqlTable("reviews", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull().references(() => orders.id),
  customerId: int("customerId").notNull().references(() => users.id),
  driverId: int("driverId").notNull().references(() => drivers.id),
  rating: int("rating").notNull(), // 1-5
  comment: text("comment"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => ({
  driverIdIdx: index("driverId_idx").on(table.driverId),
  orderIdIdx: index("orderId_idx").on(table.orderId),
}));

export type Review = typeof reviews.$inferSelect;
export type InsertReview = typeof reviews.$inferInsert;
