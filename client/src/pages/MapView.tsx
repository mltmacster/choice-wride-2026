import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { TruckIcon } from "lucide-react";
import { Link } from "wouter";
import { getLoginUrl } from "@/const";
import DeliveryMap from "@/components/DeliveryMap";
import { trpc } from "@/lib/trpc";

export default function MapView() {
  const { user, isAuthenticated, loading } = useAuth();
  const { data: orders } = trpc.orders.myOrders.useQuery(undefined, { enabled: isAuthenticated });

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    window.location.href = getLoginUrl();
    return null;
  }

  // Get active orders with locations
  const activeOrders = orders?.filter(
    (o) => ["assigned", "picked_up", "in_transit"].includes(o.status)
  ) || [];

  // Create markers for active orders
  const markers = activeOrders.flatMap((order) => {
    const result = [];
    
    if (order.pickupLatitude && order.pickupLongitude) {
      result.push({
        id: `pickup-${order.id}`,
        lat: parseFloat(order.pickupLatitude),
        lng: parseFloat(order.pickupLongitude),
        label: `Pickup: ${order.orderNumber}`,
        type: "pickup" as const,
      });
    }
    
    if (order.deliveryLatitude && order.deliveryLongitude) {
      result.push({
        id: `delivery-${order.id}`,
        lat: parseFloat(order.deliveryLatitude),
        lng: parseFloat(order.deliveryLongitude),
        label: `Delivery: ${order.orderNumber}`,
        type: "delivery" as const,
      });
    }
    
    return result;
  });

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b sticky top-0 z-50 bg-background">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/">
            <div className="flex items-center gap-2">
              <TruckIcon className="h-6 w-6 text-primary" />
              <span className="text-xl font-bold">Choice Wride 2026</span>
            </div>
          </Link>
          <nav className="flex items-center gap-4">
            <Link href="/dashboard">
              <Button variant="ghost">Dashboard</Button>
            </Link>
            <Link href="/orders">
              <Button variant="ghost">My Orders</Button>
            </Link>
            <Link href="/map">
              <Button variant="default">Map View</Button>
            </Link>
          </nav>
        </div>
      </header>

      <div className="container py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold mb-2">Delivery Map</h1>
          <p className="text-muted-foreground">
            View real-time locations, highways, and traffic incidents across the Greater Atlanta area
          </p>
        </div>

        <DeliveryMap
          center={{ lat: 33.7490, lng: -84.3880 }}
          zoom={11}
          markers={markers}
          showHighways={true}
          showTraffic={true}
        />

        {activeOrders.length > 0 && (
          <div className="mt-6">
            <h2 className="text-xl font-semibold mb-4">Active Deliveries on Map</h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeOrders.map((order) => (
                <div
                  key={order.id}
                  className="p-4 rounded-lg border bg-card hover:shadow-md transition-shadow"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-sm font-semibold">{order.orderNumber}</span>
                    <span className="px-2 py-1 rounded-full text-xs bg-blue-100 text-blue-800">
                      {order.status.replace("_", " ").toUpperCase()}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground mb-1">
                    From: {order.pickupAddress}
                  </p>
                  <p className="text-sm text-muted-foreground mb-3">
                    To: {order.deliveryAddress}
                  </p>
                  <Link href={`/track/${order.orderNumber}`}>
                    <Button size="sm" variant="outline" className="w-full">
                      Track Order
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
