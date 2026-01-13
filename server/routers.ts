import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { overtureRouter } from "./overtureRouter";
import { stripeRouter } from "./stripeRouter";
import { paypalRouter } from "./paypalRouter";
import * as db from "./db";
import { nanoid } from "nanoid";

// Helper to check if user is admin
const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== 'admin') {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin access required' });
  }
  return next({ ctx });
});

// Helper to check if user is driver
const driverProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  if (ctx.user.role !== 'driver' && ctx.user.role !== 'admin') {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Driver access required' });
  }
  return next({ ctx });
});

export const appRouter = router({
  system: systemRouter,
  
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // ============================================================================
  // DRIVER MANAGEMENT
  // ============================================================================
  drivers: router({
    // Create driver profile
    create: protectedProcedure
      .input(z.object({
        phone: z.string().optional(),
        vehicleType: z.string(),
        vehiclePlate: z.string(),
        licenseNumber: z.string(),
      }))
      .mutation(async ({ ctx, input }) => {
        // Check if driver profile already exists
        const existing = await db.getDriverByUserId(ctx.user.id);
        if (existing) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'Driver profile already exists' });
        }

        await db.createDriver({
          userId: ctx.user.id,
          ...input,
          isAvailable: false,
        });

        return { success: true };
      }),

    // Get current driver profile
    me: driverProcedure.query(async ({ ctx }) => {
      const driver = await db.getDriverByUserId(ctx.user.id);
      if (!driver) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Driver profile not found' });
      }
      return driver;
    }),

    // Get all drivers (admin only)
    list: adminProcedure.query(async () => {
      return db.getAllDrivers();
    }),

    // Get available drivers
    available: protectedProcedure.query(async () => {
      return db.getAvailableDrivers();
    }),

    // Update driver location
    updateLocation: driverProcedure
      .input(z.object({
        latitude: z.string(),
        longitude: z.string(),
      }))
      .mutation(async ({ ctx, input }) => {
        const driver = await db.getDriverByUserId(ctx.user.id);
        if (!driver) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Driver profile not found' });
        }

        await db.updateDriverLocation(driver.id, input.latitude, input.longitude);
        return { success: true };
      }),

    // Toggle availability
    toggleAvailability: driverProcedure
      .input(z.object({
        isAvailable: z.boolean(),
      }))
      .mutation(async ({ ctx, input }) => {
        const driver = await db.getDriverByUserId(ctx.user.id);
        if (!driver) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Driver profile not found' });
        }

        await db.updateDriverAvailability(driver.id, input.isAvailable);
        return { success: true };
      }),

    // Get driver schedule
    getSchedule: driverProcedure.query(async ({ ctx }) => {
      const driver = await db.getDriverByUserId(ctx.user.id);
      if (!driver) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Driver profile not found' });
      }

      return db.getDriverSchedule(driver.id);
    }),

    // Create schedule
    createSchedule: driverProcedure
      .input(z.object({
        dayOfWeek: z.number().min(0).max(6),
        startTime: z.string(),
        endTime: z.string(),
      }))
      .mutation(async ({ ctx, input }) => {
        const driver = await db.getDriverByUserId(ctx.user.id);
        if (!driver) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Driver profile not found' });
        }

        await db.createDriverSchedule({
          driverId: driver.id,
          ...input,
        });

        return { success: true };
      }),

    // Get driver performance stats
    getStats: driverProcedure.query(async ({ ctx }) => {
      const driver = await db.getDriverByUserId(ctx.user.id);
      if (!driver) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Driver profile not found' });
      }

      return db.getDriverPerformanceStats(driver.id);
    }),
  }),

  // ============================================================================
  // ORDER MANAGEMENT
  // ============================================================================
  orders: router({
    // Create new order
    create: protectedProcedure
      .input(z.object({
        pickupAddress: z.string(),
        pickupLatitude: z.string(),
        pickupLongitude: z.string(),
        pickupContactName: z.string().optional(),
        pickupContactPhone: z.string().optional(),
        deliveryAddress: z.string(),
        deliveryLatitude: z.string(),
        deliveryLongitude: z.string(),
        deliveryContactName: z.string(),
        deliveryContactPhone: z.string(),
        packageDescription: z.string().optional(),
        packageWeight: z.string().optional(),
        packageSize: z.string().optional(),
        deliveryFee: z.string(),
        distance: z.string().optional(),
        estimatedDuration: z.number().optional(),
        scheduledPickupTime: z.date().optional(),
        specialInstructions: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const orderNumber = `CW${Date.now()}-${nanoid(6).toUpperCase()}`;

        await db.createOrder({
          customerId: ctx.user.id,
          orderNumber,
          ...input,
          status: 'pending',
        });

        // Create notification for customer
        await db.createNotification({
          userId: ctx.user.id,
          type: 'order_created',
          title: 'Order Created',
          message: `Your order ${orderNumber} has been created and is waiting for driver assignment.`,
        });

        return { orderNumber, success: true };
      }),

    // Get order by ID
    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        const order = await db.getOrderById(input.id);
        if (!order) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Order not found' });
        }
        return order;
      }),

    // Get order by order number
    getByOrderNumber: protectedProcedure
      .input(z.object({ orderNumber: z.string() }))
      .query(async ({ input }) => {
        const order = await db.getOrderByOrderNumber(input.orderNumber);
        if (!order) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Order not found' });
        }
        return order;
      }),

    // Get my orders (customer)
    myOrders: protectedProcedure.query(async ({ ctx }) => {
      return db.getOrdersByCustomer(ctx.user.id);
    }),

    // Get assigned orders (driver)
    myDeliveries: driverProcedure.query(async ({ ctx }) => {
      const driver = await db.getDriverByUserId(ctx.user.id);
      if (!driver) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Driver profile not found' });
      }

      return db.getOrdersByDriver(driver.id);
    }),

    // Get all orders (admin)
    list: adminProcedure
      .input(z.object({
        status: z.string().optional(),
      }))
      .query(async ({ input }) => {
        if (input.status) {
          return db.getOrdersByStatus(input.status);
        }
        return db.getAllOrders();
      }),

    // Assign order to driver (admin)
    assign: adminProcedure
      .input(z.object({
        orderId: z.number(),
        driverId: z.number(),
      }))
      .mutation(async ({ input }) => {
        await db.assignOrderToDriver(input.orderId, input.driverId);

        const order = await db.getOrderById(input.orderId);
        const driver = await db.getDriverById(input.driverId);

        if (order && driver) {
          // Notify customer
          await db.createNotification({
            userId: order.customerId,
            orderId: order.id,
            type: 'order_assigned',
            title: 'Driver Assigned',
            message: `Your order ${order.orderNumber} has been assigned to a driver.`,
          });

          // Notify driver
          await db.createNotification({
            userId: driver.userId,
            orderId: order.id,
            type: 'driver_assigned',
            title: 'New Delivery',
            message: `You have been assigned to order ${order.orderNumber}.`,
          });
        }

        return { success: true };
      }),

    // Update order status
    updateStatus: protectedProcedure
      .input(z.object({
        orderId: z.number(),
        status: z.enum(['pending', 'assigned', 'picked_up', 'in_transit', 'delivered', 'cancelled']),
        notes: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const order = await db.getOrderById(input.orderId);
        if (!order) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Order not found' });
        }

        // Check permissions
        const driver = await db.getDriverByUserId(ctx.user.id);
        const isDriver = driver && order.driverId === driver.id;
        const isCustomer = order.customerId === ctx.user.id;
        const isAdmin = ctx.user.role === 'admin';

        if (!isDriver && !isAdmin && !(isCustomer && input.status === 'cancelled')) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Not authorized to update this order' });
        }

        const additionalData: any = {};
        
        if (input.status === 'picked_up') {
          additionalData.actualPickupTime = new Date();
        } else if (input.status === 'delivered') {
          additionalData.actualDeliveryTime = new Date();
        }

        if (input.notes && isDriver) {
          additionalData.driverNotes = input.notes;
        }

        await db.updateOrderStatus(input.orderId, input.status, additionalData);

        // Create notification
        const notificationTypes: Record<string, string> = {
          'picked_up': 'order_picked_up',
          'in_transit': 'order_in_transit',
          'delivered': 'order_delivered',
          'cancelled': 'order_cancelled',
        };

        if (notificationTypes[input.status]) {
          await db.createNotification({
            userId: order.customerId,
            orderId: order.id,
            type: notificationTypes[input.status] as any,
            title: `Order ${input.status.replace('_', ' ')}`,
            message: `Your order ${order.orderNumber} is now ${input.status.replace('_', ' ')}.`,
          });
        }

        return { success: true };
      }),
  }),

  // ============================================================================
  // LOCATION TRACKING
  // ============================================================================
  tracking: router({
    // Add location update (driver)
    addLocation: driverProcedure
      .input(z.object({
        orderId: z.number(),
        latitude: z.string(),
        longitude: z.string(),
        speed: z.string().optional(),
        heading: z.number().optional(),
        accuracy: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const driver = await db.getDriverByUserId(ctx.user.id);
        if (!driver) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Driver profile not found' });
        }

        await db.addLocationTracking({
          orderId: input.orderId,
          driverId: driver.id,
          latitude: input.latitude,
          longitude: input.longitude,
          speed: input.speed,
          heading: input.heading,
          accuracy: input.accuracy,
        });

        // Also update driver's current location
        await db.updateDriverLocation(driver.id, input.latitude, input.longitude);

        return { success: true };
      }),

    // Get location history for order
    getHistory: protectedProcedure
      .input(z.object({ orderId: z.number() }))
      .query(async ({ input }) => {
        return db.getLocationTrackingByOrder(input.orderId);
      }),

    // Get latest location for order
    getLatest: protectedProcedure
      .input(z.object({ orderId: z.number() }))
      .query(async ({ input }) => {
        return db.getLatestLocationForOrder(input.orderId);
      }),
  }),

  // ============================================================================
  // NOTIFICATIONS
  // ============================================================================
  notifications: router({
    // Get my notifications
    list: protectedProcedure.query(async ({ ctx }) => {
      return db.getNotificationsByUser(ctx.user.id);
    }),

    // Get unread notifications
    unread: protectedProcedure.query(async ({ ctx }) => {
      return db.getUnreadNotifications(ctx.user.id);
    }),

    // Mark as read
    markAsRead: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await db.markNotificationAsRead(input.id);
        return { success: true };
      }),

    // Mark all as read
    markAllAsRead: protectedProcedure.mutation(async ({ ctx }) => {
      await db.markAllNotificationsAsRead(ctx.user.id);
      return { success: true };
    }),
  }),

  // ============================================================================
  // PAYMENTS
  // ============================================================================
  payments: router({
    // Create payment for order
    create: protectedProcedure
      .input(z.object({
        orderId: z.number(),
        amount: z.string(),
        paymentMethod: z.string(),
      }))
      .mutation(async ({ ctx, input }) => {
        const order = await db.getOrderById(input.orderId);
        if (!order) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Order not found' });
        }

        if (order.customerId !== ctx.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Not authorized' });
        }

        // Calculate platform fee (20%) and driver payout (80%)
        const amount = parseFloat(input.amount);
        const platformFee = (amount * 0.20).toFixed(2);
        const driverPayout = (amount * 0.80).toFixed(2);

        await db.createPayment({
          orderId: input.orderId,
          customerId: ctx.user.id,
          driverId: order.driverId || undefined,
          amount: input.amount,
          paymentMethod: input.paymentMethod,
          platformFee,
          driverPayout,
          paymentStatus: 'completed',
          transactionId: `TXN-${Date.now()}-${nanoid(8).toUpperCase()}`,
        });

        await db.createNotification({
          userId: ctx.user.id,
          orderId: order.id,
          type: 'payment_received',
          title: 'Payment Processed',
          message: `Payment of $${amount} for order ${order.orderNumber} has been processed.`,
        });

        return { success: true };
      }),

    // Get payments for order
    getByOrder: protectedProcedure
      .input(z.object({ orderId: z.number() }))
      .query(async ({ input }) => {
        return db.getPaymentsByOrder(input.orderId);
      }),

    // Get driver payouts
    myPayouts: driverProcedure.query(async ({ ctx }) => {
      const driver = await db.getDriverByUserId(ctx.user.id);
      if (!driver) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Driver profile not found' });
      }

      return db.getPaymentsByDriver(driver.id);
    }),
  }),

  // ============================================================================
  // REVIEWS
  // ============================================================================
  reviews: router({
    // Create review
    create: protectedProcedure
      .input(z.object({
        orderId: z.number(),
        rating: z.number().min(1).max(5),
        comment: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const order = await db.getOrderById(input.orderId);
        if (!order) {
          throw new TRPCError({ code: 'NOT_FOUND', message: 'Order not found' });
        }

        if (order.customerId !== ctx.user.id) {
          throw new TRPCError({ code: 'FORBIDDEN', message: 'Not authorized' });
        }

        if (!order.driverId) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'Order has no assigned driver' });
        }

        // Check if review already exists
        const existing = await db.getReviewByOrder(input.orderId);
        if (existing) {
          throw new TRPCError({ code: 'BAD_REQUEST', message: 'Review already exists for this order' });
        }

        await db.createReview({
          orderId: input.orderId,
          customerId: ctx.user.id,
          driverId: order.driverId,
          rating: input.rating,
          comment: input.comment,
        });

        return { success: true };
      }),

    // Get reviews for driver
    getByDriver: protectedProcedure
      .input(z.object({ driverId: z.number() }))
      .query(async ({ input }) => {
        return db.getReviewsByDriver(input.driverId);
      }),
  }),

  // ============================================================================
  // ANALYTICS (Admin)
  // ============================================================================
  analytics: router({
    // Get delivery statistics
    deliveryStats: adminProcedure.query(async () => {
      return db.getDeliveryStats();
    }),

    // Get revenue statistics
    revenueStats: adminProcedure.query(async () => {
      return db.getRevenueStats();
    }),

    // Get driver performance
    driverPerformance: adminProcedure
      .input(z.object({ driverId: z.number() }))
      .query(async ({ input }) => {
        return db.getDriverPerformanceStats(input.driverId);
      }),
  }),

  // ============================================================================
  // OVERTURE MAPS & GEOSPATIAL
  // ============================================================================
  overture: overtureRouter,

  // ============================================================================
  // STRIPE PAYMENTS
  // ============================================================================
  stripe: stripeRouter,

  // ============================================================================
  // PAYPAL PAYMENTS
  // ============================================================================
  paypal: paypalRouter,
});

export type AppRouter = typeof appRouter;
