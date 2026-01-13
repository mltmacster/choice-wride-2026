import { useEffect, useRef, useState } from "react";
import { Card } from "./ui/card";
import { Button } from "./ui/button";
import { AlertTriangle, Navigation, TrendingUp, Zap } from "lucide-react";
import { trpc } from "@/lib/trpc";

interface DeliveryMapProps {
  center?: { lat: number; lng: number };
  zoom?: number;
  markers?: Array<{
    id: string;
    lat: number;
    lng: number;
    label: string;
    type: "pickup" | "delivery" | "driver" | "incident";
  }>;
  route?: Array<{ lat: number; lng: number }>;
  showHighways?: boolean;
  showTraffic?: boolean;
  className?: string;
}

export default function DeliveryMap({
  center = { lat: 33.7490, lng: -84.3880 }, // Atlanta center
  zoom = 11,
  markers = [],
  route = [],
  showHighways = true,
  showTraffic = true,
  className = "",
}: DeliveryMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const [mapReady, setMapReady] = useState(false);
  const [selectedHighway, setSelectedHighway] = useState<string | null>(null);

  // Fetch highways and traffic data
  const { data: highways } = trpc.overture.getHighways.useQuery();
  const { data: incidents } = trpc.overture.getTrafficIncidents.useQuery();

  useEffect(() => {
    // Initialize map (using simple canvas-based rendering for demo)
    if (mapContainerRef.current && !mapReady) {
      setMapReady(true);
    }
  }, [mapReady]);

  // Render simple map visualization
  const renderMap = () => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    canvas.width = 800;
    canvas.height = 600;

    // Draw background
    ctx.fillStyle = "#f0f0f0";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw grid
    ctx.strokeStyle = "#ddd";
    ctx.lineWidth = 1;
    for (let i = 0; i < canvas.width; i += 50) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, canvas.height);
      ctx.stroke();
    }
    for (let i = 0; i < canvas.height; i += 50) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(canvas.width, i);
      ctx.stroke();
    }

    // Draw Atlanta center
    ctx.fillStyle = "#3b82f6";
    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2, 8, 0, 2 * Math.PI);
    ctx.fill();

    // Draw markers
    markers.forEach((marker) => {
      const x = canvas.width / 2 + (marker.lng + 84.3880) * 1000;
      const y = canvas.height / 2 - (marker.lat - 33.7490) * 1000;

      const colors = {
        pickup: "#10b981",
        delivery: "#ef4444",
        driver: "#8b5cf6",
        incident: "#f59e0b",
      };

      ctx.fillStyle = colors[marker.type];
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, 2 * Math.PI);
      ctx.fill();

      // Label
      ctx.fillStyle = "#000";
      ctx.font = "12px sans-serif";
      ctx.fillText(marker.label, x + 10, y + 4);
    });

    // Draw route
    if (route.length > 1) {
      ctx.strokeStyle = "#3b82f6";
      ctx.lineWidth = 3;
      ctx.beginPath();
      route.forEach((point, i) => {
        const x = canvas.width / 2 + (point.lng + 84.3880) * 1000;
        const y = canvas.height / 2 - (point.lat - 33.7490) * 1000;
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.stroke();
    }

    return canvas.toDataURL();
  };

  const mapImage = mapReady ? renderMap() : null;

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Map Container */}
      <Card className="relative overflow-hidden">
        <div
          ref={mapContainerRef}
          className="w-full h-[500px] bg-muted flex items-center justify-center"
        >
          {mapImage ? (
            <img src={mapImage} alt="Delivery Map" className="w-full h-full object-cover" />
          ) : (
            <div className="flex flex-col items-center gap-2 text-muted-foreground">
              <Navigation className="h-12 w-12" />
              <p>Loading map...</p>
            </div>
          )}
        </div>

        {/* Map Controls */}
        <div className="absolute top-4 right-4 flex flex-col gap-2">
          <Button
            size="sm"
            variant={showHighways ? "default" : "outline"}
            className="bg-background/90 backdrop-blur"
          >
            Highways
          </Button>
          <Button
            size="sm"
            variant={showTraffic ? "default" : "outline"}
            className="bg-background/90 backdrop-blur"
          >
            Traffic
          </Button>
        </div>

        {/* Legend */}
        <div className="absolute bottom-4 left-4 bg-background/90 backdrop-blur p-3 rounded-lg space-y-2">
          <div className="text-xs font-semibold mb-2">Map Legend</div>
          <div className="flex items-center gap-2 text-xs">
            <div className="w-3 h-3 rounded-full bg-green-500"></div>
            <span>Pickup Location</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <div className="w-3 h-3 rounded-full bg-red-500"></div>
            <span>Delivery Location</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <div className="w-3 h-3 rounded-full bg-purple-500"></div>
            <span>Driver Location</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <div className="w-3 h-3 rounded-full bg-amber-500"></div>
            <span>Traffic Incident</span>
          </div>
        </div>
      </Card>

      {/* Highways Panel */}
      {showHighways && highways && (
        <Card className="p-4">
          <h3 className="font-semibold mb-3 flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Major Highways
          </h3>
          <div className="grid md:grid-cols-2 gap-2">
            {highways.map((highway) => (
              <Button
                key={highway.id}
                variant={selectedHighway === highway.id ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedHighway(highway.id)}
                className="justify-start"
              >
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${highway.isPerimeter ? "bg-blue-500" : "bg-gray-500"}`}></div>
                  <span className="font-mono text-xs">{highway.id}</span>
                  <span className="text-xs truncate">{highway.name}</span>
                </div>
              </Button>
            ))}
          </div>
        </Card>
      )}

      {/* Traffic Incidents Panel */}
      {showTraffic && incidents && incidents.length > 0 && (
        <Card className="p-4">
          <h3 className="font-semibold mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            Traffic Incidents ({incidents.length})
          </h3>
          <div className="space-y-2 max-h-[200px] overflow-y-auto">
            {incidents.map((incident) => (
              <div
                key={incident.id}
                className="flex items-start gap-3 p-2 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
              >
                <div className={`mt-1 ${
                  incident.severity === "high" ? "text-red-500" :
                  incident.severity === "medium" ? "text-amber-500" :
                  "text-gray-500"
                }`}>
                  {incident.type === "accident" && <Zap className="h-4 w-4" />}
                  {incident.type === "construction" && <AlertTriangle className="h-4 w-4" />}
                  {incident.type === "congestion" && <TrendingUp className="h-4 w-4" />}
                  {incident.type === "closure" && <AlertTriangle className="h-4 w-4" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-xs font-semibold">{incident.highwayId}</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs ${
                      incident.severity === "high" ? "bg-red-100 text-red-800" :
                      incident.severity === "medium" ? "bg-amber-100 text-amber-800" :
                      "bg-gray-100 text-gray-800"
                    }`}>
                      {incident.severity}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">{incident.description}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
