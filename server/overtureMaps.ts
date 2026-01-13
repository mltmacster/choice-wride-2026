// Overture Maps integration for Atlanta Metro Area
// This implementation provides geospatial utilities and highway monitoring
// DuckDB integration will be added in a future phase for advanced querying

// Atlanta, Georgia coordinates
export const ATLANTA_CENTER = {
  latitude: 33.7490,
  longitude: -84.3880
};

// 75-mile perimeter in degrees (approximately)
const PERIMETER_MILES = 75;
const MILES_TO_DEGREES = 0.0145; // Rough conversion at Atlanta's latitude
const PERIMETER_DEGREES = PERIMETER_MILES * MILES_TO_DEGREES;

// Bounding box for Atlanta metro area + 75-mile perimeter
export const ATLANTA_BOUNDS = {
  minLat: ATLANTA_CENTER.latitude - PERIMETER_DEGREES,
  maxLat: ATLANTA_CENTER.latitude + PERIMETER_DEGREES,
  minLon: ATLANTA_CENTER.longitude - PERIMETER_DEGREES,
  maxLon: ATLANTA_CENTER.longitude + PERIMETER_DEGREES,
};

/**
 * Check if a point is within the Atlanta metro perimeter
 */
export function isWithinAtlantaPerimeter(lat: number, lon: number): boolean {
  return (
    lat >= ATLANTA_BOUNDS.minLat &&
    lat <= ATLANTA_BOUNDS.maxLat &&
    lon >= ATLANTA_BOUNDS.minLon &&
    lon <= ATLANTA_BOUNDS.maxLon
  );
}

/**
 * Calculate distance between two points using Haversine formula (in miles)
 */
export function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 3959; // Earth's radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Get distance from Atlanta center
 */
export function getDistanceFromAtlanta(lat: number, lon: number): number {
  return calculateDistance(
    ATLANTA_CENTER.latitude,
    ATLANTA_CENTER.longitude,
    lat,
    lon
  );
}

// Major highways in Atlanta metro area
export const ATLANTA_HIGHWAYS = [
  { id: 'I-285', name: 'Interstate 285 (Perimeter)', type: 'interstate', isPerimeter: true },
  { id: 'I-75', name: 'Interstate 75', type: 'interstate', isPerimeter: false },
  { id: 'I-85', name: 'Interstate 85', type: 'interstate', isPerimeter: false },
  { id: 'I-20', name: 'Interstate 20', type: 'interstate', isPerimeter: false },
  { id: 'GA-400', name: 'Georgia State Route 400', type: 'state', isPerimeter: false },
  { id: 'I-575', name: 'Interstate 575', type: 'interstate', isPerimeter: false },
  { id: 'I-675', name: 'Interstate 675', type: 'interstate', isPerimeter: false },
  { id: 'US-19', name: 'US Route 19', type: 'us', isPerimeter: false },
  { id: 'US-41', name: 'US Route 41', type: 'us', isPerimeter: false },
  { id: 'US-78', name: 'US Route 78', type: 'us', isPerimeter: false },
];

/**
 * Highway segment data structure
 */
export interface HighwaySegment {
  id: string;
  highwayId: string;
  startLat: number;
  startLon: number;
  endLat: number;
  endLon: number;
  length: number; // in miles
  trafficStatus?: 'clear' | 'moderate' | 'heavy' | 'blocked';
  speedLimit?: number;
  currentSpeed?: number;
}

/**
 * Traffic incident data structure
 */
export interface TrafficIncident {
  id: string;
  type: 'accident' | 'construction' | 'congestion' | 'closure';
  highwayId: string;
  latitude: number;
  longitude: number;
  severity: 'low' | 'medium' | 'high';
  description: string;
  timestamp: Date;
}

// In-memory storage for traffic incidents (will be replaced with database)
let trafficIncidents: TrafficIncident[] = [];

/**
 * Get all highways
 */
export async function getHighways(): Promise<typeof ATLANTA_HIGHWAYS> {
  return ATLANTA_HIGHWAYS;
}

/**
 * Get highway segments within bounds
 */
export async function getHighwaySegments(
  minLat: number,
  maxLat: number,
  minLon: number,
  maxLon: number
): Promise<HighwaySegment[]> {
  // Return empty for now - will be populated with actual Overture Maps data
  return [];
}

/**
 * Get traffic incidents
 */
export async function getTrafficIncidents(): Promise<TrafficIncident[]> {
  // Filter incidents from last 24 hours
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return trafficIncidents.filter(inc => inc.timestamp > oneDayAgo);
}

/**
 * Add traffic incident
 */
export async function addTrafficIncident(incident: Omit<TrafficIncident, 'id'>): Promise<void> {
  const id = `INC-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  trafficIncidents.push({ id, ...incident });
}

/**
 * Calculate optimal route considering traffic
 */
export interface RoutePoint {
  latitude: number;
  longitude: number;
  address?: string;
}

export interface RouteResult {
  points: RoutePoint[];
  distance: number; // in miles
  estimatedTime: number; // in minutes
  highways: string[];
  trafficImpact: 'none' | 'low' | 'medium' | 'high';
}

export async function calculateOptimalRoute(
  start: RoutePoint,
  end: RoutePoint,
  waypoints: RoutePoint[] = []
): Promise<RouteResult> {
  // Simple straight-line calculation for now
  // In production, this would use actual road network data from Overture Maps
  
  const allPoints = [start, ...waypoints, end];
  let totalDistance = 0;

  for (let i = 0; i < allPoints.length - 1; i++) {
    const dist = calculateDistance(
      allPoints[i].latitude,
      allPoints[i].longitude,
      allPoints[i + 1].latitude,
      allPoints[i + 1].longitude
    );
    totalDistance += dist;
  }

  // Estimate time: average 45 mph in metro area
  const estimatedTime = Math.ceil((totalDistance / 45) * 60);

  // Check for traffic incidents along route
  const incidents = await getTrafficIncidents();
  let trafficImpact: RouteResult['trafficImpact'] = 'none';

  if (incidents.length > 0) {
    // Simple proximity check
    const hasHighSeverity = incidents.some(inc => inc.severity === 'high');
    const hasMediumSeverity = incidents.some(inc => inc.severity === 'medium');
    
    if (hasHighSeverity) trafficImpact = 'high';
    else if (hasMediumSeverity) trafficImpact = 'medium';
    else trafficImpact = 'low';
  }

  return {
    points: allPoints,
    distance: Math.round(totalDistance * 10) / 10,
    estimatedTime,
    highways: ['I-285', 'I-75'], // Simplified
    trafficImpact,
  };
}

// Initialize with some sample traffic data for demonstration
setTimeout(() => {
  addTrafficIncident({
    type: 'congestion',
    highwayId: 'I-285',
    latitude: 33.8490,
    longitude: -84.3680,
    severity: 'medium',
    description: 'Heavy traffic on I-285 Northbound near GA-400',
    timestamp: new Date(),
  });

  addTrafficIncident({
    type: 'construction',
    highwayId: 'I-75',
    latitude: 33.7590,
    longitude: -84.3910,
    severity: 'low',
    description: 'Lane closure on I-75 Southbound for maintenance',
    timestamp: new Date(),
  });
}, 1000);
