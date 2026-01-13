import { z } from "zod";
import { protectedProcedure, router } from "./_core/trpc";
import {
  getHighways,
  getHighwaySegments,
  getTrafficIncidents,
  addTrafficIncident,
  calculateOptimalRoute,
  isWithinAtlantaPerimeter,
  getDistanceFromAtlanta,
  ATLANTA_BOUNDS,
  ATLANTA_CENTER,
} from "./overtureMaps";

// Overture Maps router - geospatial queries for Atlanta metro area

export const overtureRouter = router({
  /**
   * Get Atlanta metro area bounds
   */
  getBounds: protectedProcedure.query(() => {
    return {
      center: ATLANTA_CENTER,
      bounds: ATLANTA_BOUNDS,
      perimeterMiles: 75,
    };
  }),

  /**
   * Check if a location is within the service area
   */
  checkServiceArea: protectedProcedure
    .input(
      z.object({
        latitude: z.number(),
        longitude: z.number(),
      })
    )
    .query(({ input }) => {
      const isWithin = isWithinAtlantaPerimeter(input.latitude, input.longitude);
      const distance = getDistanceFromAtlanta(input.latitude, input.longitude);

      return {
        isWithinServiceArea: isWithin,
        distanceFromCenter: Math.round(distance * 10) / 10,
        message: isWithin
          ? 'Location is within our service area'
          : `Location is ${Math.round(distance - 75)} miles outside our service area`,
      };
    }),

  /**
   * Get all highways in Atlanta metro area
   */
  getHighways: protectedProcedure.query(async () => {
    return await getHighways();
  }),

  /**
   * Get highway segments within a bounding box
   */
  getHighwaySegments: protectedProcedure
    .input(
      z.object({
        minLat: z.number(),
        maxLat: z.number(),
        minLon: z.number(),
        maxLon: z.number(),
      })
    )
    .query(async ({ input }) => {
      return await getHighwaySegments(
        input.minLat,
        input.maxLat,
        input.minLon,
        input.maxLon
      );
    }),

  /**
   * Get current traffic incidents
   */
  getTrafficIncidents: protectedProcedure.query(async () => {
    return await getTrafficIncidents();
  }),

  /**
   * Report a traffic incident
   */
  reportIncident: protectedProcedure
    .input(
      z.object({
        type: z.enum(['accident', 'construction', 'congestion', 'closure']),
        highwayId: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        severity: z.enum(['low', 'medium', 'high']),
        description: z.string(),
      })
    )
    .mutation(async ({ input }) => {
      await addTrafficIncident({
        ...input,
        timestamp: new Date(),
      });

      return { success: true, message: 'Incident reported successfully' };
    }),

  /**
   * Calculate optimal route between points
   */
  calculateRoute: protectedProcedure
    .input(
      z.object({
        start: z.object({
          latitude: z.number(),
          longitude: z.number(),
          address: z.string().optional(),
        }),
        end: z.object({
          latitude: z.number(),
          longitude: z.number(),
          address: z.string().optional(),
        }),
        waypoints: z
          .array(
            z.object({
              latitude: z.number(),
              longitude: z.number(),
              address: z.string().optional(),
            })
          )
          .optional(),
      })
    )
    .query(async ({ input }) => {
      // Check if start and end are within service area
      const startInArea = isWithinAtlantaPerimeter(input.start.latitude, input.start.longitude);
      const endInArea = isWithinAtlantaPerimeter(input.end.latitude, input.end.longitude);

      if (!startInArea || !endInArea) {
        throw new Error('Route must be within the Atlanta metro service area (75-mile perimeter)');
      }

      const route = await calculateOptimalRoute(
        input.start,
        input.end,
        input.waypoints || []
      );

      return route;
    }),

  /**
   * Get traffic status for a specific highway
   */
  getHighwayTraffic: protectedProcedure
    .input(z.object({ highwayId: z.string() }))
    .query(async ({ input }) => {
      const incidents = await getTrafficIncidents();
      const highwayIncidents = incidents.filter(
        (inc) => inc.highwayId === input.highwayId
      );

      // Calculate overall traffic status
      let status: 'clear' | 'moderate' | 'heavy' | 'blocked' = 'clear';
      
      if (highwayIncidents.length > 0) {
        const hasBlocked = highwayIncidents.some(inc => inc.type === 'closure');
        const hasHeavy = highwayIncidents.some(inc => inc.severity === 'high');
        const hasModerate = highwayIncidents.some(inc => inc.severity === 'medium');

        if (hasBlocked) status = 'blocked';
        else if (hasHeavy) status = 'heavy';
        else if (hasModerate) status = 'moderate';
      }

      return {
        highwayId: input.highwayId,
        status,
        incidents: highwayIncidents,
        incidentCount: highwayIncidents.length,
      };
    }),
});
