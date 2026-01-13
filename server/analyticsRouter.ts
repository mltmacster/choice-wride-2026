import { router, protectedProcedure } from "./_core/trpc";
import { TRPCError } from "@trpc/server";
import * as db from "./db";
import { z } from "zod";

/**
 * Admin Analytics Router
 * Provides analytics data for admin dashboard
 */
export const analyticsRouter = router({
  /**
   * Get dashboard overview metrics
   */
  getDashboardMetrics: protectedProcedure
    .input(
      z.object({
        startDate: z.string().optional(),
        endDate: z.string().optional(),
      })
    )
    .query(async ({ ctx }) => {
      // Check admin role
      if (ctx.user.role !== "admin") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Admin access required",
        });
      }

      const database = await db.getDb();
      if (!database) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Database not available",
        });
      }

      const { orders, payments, drivers } = await import("../drizzle/schema");
      const { count, sum, avg, sql } = await import("drizzle-orm");

      // Get total orders
      const totalOrdersResult = await database.select({ count: count() }).from(orders);
      const totalOrders = totalOrdersResult[0]?.count || 0;

      // Get completed orders
      const completedOrdersResult = await database
        .select({ count: count() })
        .from(orders)
        .where(sql`${orders.status} = 'delivered'`);
      const completedOrders = completedOrdersResult[0]?.count || 0;

      // Get total revenue
      const revenueResult = await database
        .select({ total: sum(payments.amount) })
        .from(payments)
        .where(sql`${payments.paymentStatus} = 'completed'`);
      const totalRevenue = Number(revenueResult[0]?.total || 0);

      // Get active drivers
      const activeDriversResult = await database
        .select({ count: count() })
        .from(drivers)
        .where(sql`${drivers.isAvailable} = true`);
      const activeDrivers = activeDriversResult[0]?.count || 0;

      // Get average delivery time (in minutes)
      const avgDeliveryResult = await database
        .select({ avg: avg(orders.estimatedDuration) })
        .from(orders)
        .where(sql`${orders.status} = 'delivered'`);
      const avgDeliveryTime = Number(avgDeliveryResult[0]?.avg || 0);

      return {
        totalOrders,
        completedOrders,
        totalRevenue,
        activeDrivers,
        avgDeliveryTime,
      };
    }),

  /**
   * Get daily delivery volume chart data
   */
  getDailyDeliveryVolume: protectedProcedure
    .input(
      z.object({
        days: z.number().default(30),
      })
    )
    .query(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Admin access required",
        });
      }

      const database = await db.getDb();
      if (!database) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Database not available",
        });
      }

      const { orders } = await import("../drizzle/schema");
      const { sql } = await import("drizzle-orm");

      // Get orders grouped by date
      const result = await database
        .select({
          date: sql<string>`DATE(${orders.createdAt})`,
          count: sql<number>`COUNT(*)`,
        })
        .from(orders)
        .where(sql`${orders.createdAt} >= DATE_SUB(NOW(), INTERVAL ${input.days} DAY)`)
        .groupBy(sql`DATE(${orders.createdAt})`)
        .orderBy(sql`DATE(${orders.createdAt})`);

      return result.map((row) => ({
        date: row.date,
        count: Number(row.count),
      }));
    }),

  /**
   * Get revenue trends chart data
   */
  getRevenueTrends: protectedProcedure
    .input(
      z.object({
        days: z.number().default(30),
      })
    )
    .query(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Admin access required",
        });
      }

      const database = await db.getDb();
      if (!database) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Database not available",
        });
      }

      const { payments } = await import("../drizzle/schema");
      const { sql } = await import("drizzle-orm");

      // Get revenue grouped by date
      const result = await database
        .select({
          date: sql<string>`DATE(${payments.createdAt})`,
          revenue: sql<number>`SUM(${payments.amount})`,
        })
        .from(payments)
        .where(sql`${payments.createdAt} >= DATE_SUB(NOW(), INTERVAL ${input.days} DAY) AND ${payments.paymentStatus} = 'completed'`)
        .groupBy(sql`DATE(${payments.createdAt})`)
        .orderBy(sql`DATE(${payments.createdAt})`);

      return result.map((row) => ({
        date: row.date,
        revenue: Number(row.revenue),
      }));
    }),

  /**
   * Get driver performance metrics
   */
  getDriverPerformance: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.user.role !== "admin") {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Admin access required",
      });
    }

    const database = await db.getDb();
    if (!database) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Database not available",
      });
    }

    const { drivers, orders, users } = await import("../drizzle/schema");
    const { sql, eq } = await import("drizzle-orm");

    // Get driver stats
    const result = await database
      .select({
        driverId: drivers.id,
        driverName: users.name,
        totalDeliveries: sql<number>`COUNT(${orders.id})`,
        avgRating: sql<number>`AVG(${drivers.rating})`,
        isAvailable: drivers.isAvailable,
      })
      .from(drivers)
      .leftJoin(users, eq(drivers.userId, users.id))
      .leftJoin(orders, eq(orders.driverId, drivers.id))
      .groupBy(drivers.id, users.name, drivers.rating, drivers.isAvailable)
      .orderBy(sql`COUNT(${orders.id}) DESC`)
      .limit(10);

    return result.map((row) => ({
      driverId: row.driverId,
      driverName: row.driverName || "Unknown",
      totalDeliveries: Number(row.totalDeliveries),
      avgRating: Number(row.avgRating || 0),
      isAvailable: row.isAvailable,
    }));
  }),

  /**
   * Get peak hours analysis
   */
  getPeakHours: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.user.role !== "admin") {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Admin access required",
      });
    }

    const database = await db.getDb();
    if (!database) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Database not available",
      });
    }

    const { orders } = await import("../drizzle/schema");
    const { sql } = await import("drizzle-orm");

    // Get orders grouped by hour
    const result = await database
      .select({
        hour: sql<number>`HOUR(${orders.createdAt})`,
        count: sql<number>`COUNT(*)`,
      })
      .from(orders)
      .groupBy(sql`HOUR(${orders.createdAt})`)
      .orderBy(sql`HOUR(${orders.createdAt})`);

    return result.map((row) => ({
      hour: Number(row.hour),
      count: Number(row.count),
    }));
  }),
});
