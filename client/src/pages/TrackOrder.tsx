import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { ArrowLeft, CheckCircle, Clock, MapPin, Package, TruckIcon, User } from "lucide-react";
import { Link, useParams } from "wouter";
import { getLoginUrl } from "@/const";
import DeliveryMap from "@/components/DeliveryMap";
import { useEffect } from "react";

export default function TrackOrder() {
  const { orderNumber } = useParams();
  const { user, isAuthenticated, loading } = useAuth();
  
  const { data: order, refetch } = trpc.orders.getByOrderNumber.useQuery(
    { orderNumber: orderNumber || "" },
    { 
      enabled: isAuthenticated && !!orderNumber,
      refetchInterval: 10000, // Refresh every 10 seconds for real-time updates
    }
  );

  // Poll for location updates on active orders
  useEffect(() => {
    if (order && ['assigned', 'picked_up', 'in_transit'].includes(order.status)) {
      const interval = setInterval(() => {
        refetch();
      }, 10000);
      return () => clearInterval(interval);
    }
  }, [order, refetch]);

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

  if (!order) {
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
          </div>
        </header>
        <div className="container py-8">
          <Card>
            <CardContent className="py-12 text-center">
              <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Order Not Found</h3>
              <p className="text-muted-foreground mb-4">
                We couldn't find an order with number: {orderNumber}
              </p>
              <Link href="/orders">
                <Button>View All Orders</Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Create markers for the map
  const markers = [];
  
  if (order.pickupLatitude && order.pickupLongitude) {
    markers.push({
      id: "pickup",
      lat: parseFloat(order.pickupLatitude),
      lng: parseFloat(order.pickupLongitude),
      label: "Pickup",
      type: "pickup" as const,
    });
  }
  
  if (order.deliveryLatitude && order.deliveryLongitude) {
    markers.push({
      id: "delivery",
      lat: parseFloat(order.deliveryLatitude),
      lng: parseFloat(order.deliveryLongitude),
      label: "Delivery",
      type: "delivery" as const,
    });
  }

  // Status timeline
  const statusTimeline = [
    { status: "pending", label: "Order Placed", icon: Package, completed: true },
    { status: "assigned", label: "Driver Assigned", icon: User, completed: ["assigned", "picked_up", "in_transit", "delivered"].includes(order.status) },
    { status: "picked_up", label: "Package Picked Up", icon: CheckCircle, completed: ["picked_up", "in_transit", "delivered"].includes(order.status) },
    { status: "in_transit", label: "In Transit", icon: TruckIcon, completed: ["in_transit", "delivered"].includes(order.status) },
    { status: "delivered", label: "Delivered", icon: CheckCircle, completed: order.status === "delivered" },
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending": return "bg-gray-100 text-gray-800";
      case "assigned": return "bg-blue-100 text-blue-800";
      case "picked_up": return "bg-purple-100 text-purple-800";
      case "in_transit": return "bg-amber-100 text-amber-800";
      case "delivered": return "bg-green-100 text-green-800";
      case "cancelled": return "bg-red-100 text-red-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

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
          </nav>
        </div>
      </header>

      <div className="container py-8 max-w-6xl">
        <div className="flex items-center gap-4 mb-6">
          <Link href="/orders">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Orders
            </Button>
          </Link>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Order Details */}
          <div className="lg:col-span-1 space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">{order.orderNumber}</CardTitle>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(order.status)}`}>
                    {order.status.replace("_", " ").toUpperCase()}
                  </span>
                </div>
                <CardDescription>
                  {['assigned', 'picked_up', 'in_transit'].includes(order.status) && (
                    <span className="flex items-center gap-1 text-green-600">
                      <div className="w-2 h-2 rounded-full bg-green-600 animate-pulse"></div>
                      Live tracking active
                    </span>
                  )}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="flex items-start gap-2 mb-2">
                    <MapPin className="h-4 w-4 text-green-600 mt-1" />
                    <div className="flex-1">
                      <div className="text-xs text-muted-foreground mb-1">Pickup</div>
                      <div className="text-sm">{order.pickupAddress}</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="h-4 w-4 text-red-600 mt-1" />
                    <div className="flex-1">
                      <div className="text-xs text-muted-foreground mb-1">Delivery</div>
                      <div className="text-sm">{order.deliveryAddress}</div>
                    </div>
                  </div>
                </div>

                {order.distance && (
                  <div className="flex items-center justify-between py-2 border-t">
                    <span className="text-sm text-muted-foreground">Distance</span>
                    <span className="text-sm font-medium">{order.distance} km</span>
                  </div>
                )}

                {order.deliveryFee && (
                  <div className="flex items-center justify-between py-2 border-t">
                    <span className="text-sm text-muted-foreground">Delivery Fee</span>
                    <span className="text-sm font-medium">${parseFloat(order.deliveryFee).toFixed(2)}</span>
                  </div>
                )}

                {order.estimatedDuration && (
                  <div className="flex items-center justify-between py-2 border-t">
                    <span className="text-sm text-muted-foreground">Est. Duration</span>
                    <span className="text-sm font-medium">{order.estimatedDuration} min</span>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Status Timeline */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Delivery Progress</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {statusTimeline.map((item, index) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.status} className="flex items-start gap-3">
                        <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                          item.completed ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                        }`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="flex-1 pt-1">
                          <div className={`text-sm font-medium ${item.completed ? "text-foreground" : "text-muted-foreground"}`}>
                            {item.label}
                          </div>
                          {item.completed && order.status === item.status && (
                            <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              Current status
                            </div>
                          )}
                        </div>
                        {index < statusTimeline.length - 1 && (
                          <div className={`absolute left-[1rem] mt-10 w-0.5 h-8 ${
                            item.completed ? "bg-primary" : "bg-muted"
                          }`} style={{ marginLeft: "0.875rem" }}></div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Map */}
          <div className="lg:col-span-2">
            <DeliveryMap
              center={
                markers.length > 0
                  ? { lat: markers[0].lat, lng: markers[0].lng }
                  : { lat: 33.7490, lng: -84.3880 }
              }
              zoom={12}
              markers={markers}
              showHighways={true}
              showTraffic={true}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
