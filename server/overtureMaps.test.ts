import { describe, expect, it } from "vitest";
import {
  ATLANTA_CENTER,
  ATLANTA_BOUNDS,
  ATLANTA_HIGHWAYS,
  isWithinAtlantaPerimeter,
  calculateDistance,
  getDistanceFromAtlanta,
  getHighways,
  getTrafficIncidents,
  addTrafficIncident,
  calculateOptimalRoute,
} from "./overtureMaps";

describe("Overture Maps - Atlanta Metro Area", () => {
  describe("Atlanta Center and Bounds", () => {
    it("should have correct Atlanta center coordinates", () => {
      expect(ATLANTA_CENTER.latitude).toBe(33.7490);
      expect(ATLANTA_CENTER.longitude).toBe(-84.3880);
    });

    it("should have valid bounds for 75-mile perimeter", () => {
      expect(ATLANTA_BOUNDS.minLat).toBeLessThan(ATLANTA_CENTER.latitude);
      expect(ATLANTA_BOUNDS.maxLat).toBeGreaterThan(ATLANTA_CENTER.latitude);
      expect(ATLANTA_BOUNDS.minLon).toBeLessThan(ATLANTA_CENTER.longitude);
      expect(ATLANTA_BOUNDS.maxLon).toBeGreaterThan(ATLANTA_CENTER.longitude);
    });
  });

  describe("Service Area Validation", () => {
    it("should confirm Atlanta center is within perimeter", () => {
      const isWithin = isWithinAtlantaPerimeter(
        ATLANTA_CENTER.latitude,
        ATLANTA_CENTER.longitude
      );
      expect(isWithin).toBe(true);
    });

    it("should reject coordinates outside perimeter", () => {
      // Miami, FL - definitely outside Atlanta perimeter
      const isWithin = isWithinAtlantaPerimeter(25.7617, -80.1918);
      expect(isWithin).toBe(false);
    });

    it("should accept coordinates within perimeter", () => {
      // Marietta, GA - within Atlanta metro
      const isWithin = isWithinAtlantaPerimeter(33.9526, -84.5499);
      expect(isWithin).toBe(true);
    });
  });

  describe("Distance Calculations", () => {
    it("should calculate distance between two points", () => {
      // Atlanta to Marietta (approximately 15 miles)
      const distance = calculateDistance(33.7490, -84.3880, 33.9526, -84.5499);
      expect(distance).toBeGreaterThan(10);
      expect(distance).toBeLessThan(20);
    });

    it("should return zero distance for same point", () => {
      const distance = calculateDistance(
        ATLANTA_CENTER.latitude,
        ATLANTA_CENTER.longitude,
        ATLANTA_CENTER.latitude,
        ATLANTA_CENTER.longitude
      );
      expect(distance).toBe(0);
    });

    it("should calculate distance from Atlanta center", () => {
      // Marietta, GA
      const distance = getDistanceFromAtlanta(33.9526, -84.5499);
      expect(distance).toBeGreaterThan(10);
      expect(distance).toBeLessThan(20);
    });
  });

  describe("Highway Data", () => {
    it("should return all Atlanta highways", async () => {
      const highways = await getHighways();
      expect(highways).toEqual(ATLANTA_HIGHWAYS);
      expect(highways.length).toBe(10);
    });

    it("should include I-285 perimeter highway", async () => {
      const highways = await getHighways();
      const i285 = highways.find((h) => h.id === "I-285");
      expect(i285).toBeDefined();
      expect(i285?.isPerimeter).toBe(true);
    });

    it("should include major interstates", async () => {
      const highways = await getHighways();
      const highwayIds = highways.map((h) => h.id);
      expect(highwayIds).toContain("I-75");
      expect(highwayIds).toContain("I-85");
      expect(highwayIds).toContain("I-20");
    });
  });

  describe("Traffic Incidents", () => {
    it("should add and retrieve traffic incidents", async () => {
      await addTrafficIncident({
        type: "accident",
        highwayId: "I-75",
        latitude: 33.7490,
        longitude: -84.3880,
        severity: "high",
        description: "Test incident",
        timestamp: new Date(),
      });

      const incidents = await getTrafficIncidents();
      expect(incidents.length).toBeGreaterThan(0);
      
      const testIncident = incidents.find((inc) => inc.description === "Test incident");
      expect(testIncident).toBeDefined();
      expect(testIncident?.type).toBe("accident");
      expect(testIncident?.severity).toBe("high");
    });

    it("should filter incidents by 24-hour window", async () => {
      // Add old incident (25 hours ago)
      const oldDate = new Date(Date.now() - 25 * 60 * 60 * 1000);
      await addTrafficIncident({
        type: "construction",
        highwayId: "I-85",
        latitude: 33.8,
        longitude: -84.4,
        severity: "low",
        description: "Old incident",
        timestamp: oldDate,
      });

      const incidents = await getTrafficIncidents();
      const oldIncident = incidents.find((inc) => inc.description === "Old incident");
      expect(oldIncident).toBeUndefined();
    });
  });

  describe("Route Calculation", () => {
    it("should calculate route between two points", async () => {
      const start = { latitude: 33.7490, longitude: -84.3880 };
      const end = { latitude: 33.9526, longitude: -84.5499 };

      const route = await calculateOptimalRoute(start, end);

      expect(route.points).toHaveLength(2);
      expect(route.distance).toBeGreaterThan(0);
      expect(route.estimatedTime).toBeGreaterThan(0);
      expect(route.highways).toBeDefined();
      expect(route.trafficImpact).toBeDefined();
    });

    it("should include waypoints in route", async () => {
      const start = { latitude: 33.7490, longitude: -84.3880 };
      const waypoint = { latitude: 33.85, longitude: -84.42 };
      const end = { latitude: 33.9526, longitude: -84.5499 };

      const route = await calculateOptimalRoute(start, end, [waypoint]);

      expect(route.points).toHaveLength(3);
      expect(route.points[1]).toEqual(waypoint);
    });

    it("should calculate estimated time based on distance", async () => {
      const start = { latitude: 33.7490, longitude: -84.3880 };
      const end = { latitude: 33.9526, longitude: -84.5499 };

      const route = await calculateOptimalRoute(start, end);

      // Estimated time should be roughly distance / 45 mph * 60 minutes
      const expectedTime = Math.ceil((route.distance / 45) * 60);
      expect(route.estimatedTime).toBe(expectedTime);
    });

    it("should assess traffic impact", async () => {
      const start = { latitude: 33.7490, longitude: -84.3880 };
      const end = { latitude: 33.9526, longitude: -84.5499 };

      const route = await calculateOptimalRoute(start, end);

      expect(["none", "low", "medium", "high"]).toContain(route.trafficImpact);
    });
  });
});
