import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { getLoginUrl } from "@/const";
import { AlertCircle, ArrowLeft, MapPin, Package, TruckIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { loadStripe } from "@stripe/stripe-js";

const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY);

export default function CreateOrder() {
  const { user, isAuthenticated, loading } = useAuth();
  const [, setLocation] = useLocation();
  
  // Form state
  const [pickupAddress, setPickupAddress] = useState("");
  const [pickupLat, setPickupLat] = useState<number | null>(null);
  const [pickupLon, setPickupLon] = useState<number | null>(null);
  
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryLat, setDeliveryLat] = useState<number | null>(null);
  const [deliveryLon, setDeliveryLon] = useState<number | null>(null);
  
  const [packageType, setPackageType] = useState<string>("medium");
  const [packageWeight, setPackageWeight] = useState("");
  const [packageDescription, setPackageDescription] = useState("");
  const [specialInstructions, setSpecialInstructions] = useState("");
  
  const [distance, setDistance] = useState<number | null>(null);
  const [estimatedFee, setEstimatedFee] = useState<number | null>(null);
  const [estimatedTime, setEstimatedTime] = useState<number | null>(null);
  
  const [pickupError, setPickupError] = useState("");
  const [deliveryError, setDeliveryError] = useState("");

  const utils = trpc.useUtils();

  // tRPC mutations
  const createOrderMutation = trpc.orders.create.useMutation();
  const createPayPalCheckout = trpc.paypal.createCheckoutSession.useMutation();
  const createStripeCheckout = trpc.stripe.createCheckoutSession.useMutation();

  // Geocode addresses (simplified - in production use Google Maps Geocoding API)
  const geocodeAddress = async (address: string): Promise<{ lat: number; lon: number } | null> => {
    // For demo purposes, use approximate Atlanta area coordinates
    // In production, integrate with Google Maps Geocoding API
    if (address.toLowerCase().includes("atlanta") || address.toLowerCase().includes("ga")) {
      return {
        lat: 33.7490 + (Math.random() - 0.5) * 0.2,
        lon: -84.3880 + (Math.random() - 0.5) * 0.2,
      };
    }
    return null;
  };

  // Validate pickup address
  useEffect(() => {
    if (pickupAddress.length > 10) {
      const timer = setTimeout(async () => {
        const coords = await geocodeAddress(pickupAddress);
        if (coords) {
          setPickupLat(coords.lat);
          setPickupLon(coords.lon);
          
          // Check if within service area
          try {
            const result = await utils.client.overture.checkServiceArea.query({
              latitude: coords.lat,
              longitude: coords.lon,
            });
            
            if (!result.isWithinServiceArea) {
              setPickupError(`Pickup address is ${result.distanceFromCenter.toFixed(1)} miles from Atlanta center. Service area is 75 miles.`);
            } else {
              setPickupError("");
            }
          } catch (error) {
            console.error("Service area check error:", error);
          }
        }
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [pickupAddress, utils]);

  // Validate delivery address
  useEffect(() => {
    if (deliveryAddress.length > 10) {
      const timer = setTimeout(async () => {
        const coords = await geocodeAddress(deliveryAddress);
        if (coords) {
          setDeliveryLat(coords.lat);
          setDeliveryLon(coords.lon);
          
          // Check if within service area
          try {
            const result = await utils.client.overture.checkServiceArea.query({
              latitude: coords.lat,
              longitude: coords.lon,
            });
            
            if (!result.isWithinServiceArea) {
              setDeliveryError(`Delivery address is ${result.distanceFromCenter.toFixed(1)} miles from Atlanta center. Service area is 75 miles.`);
            } else {
              setDeliveryError("");
            }
          } catch (error) {
            console.error("Service area check error:", error);
          }
        }
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [deliveryAddress, utils]);

  // Calculate route and fees
  useEffect(() => {
    if (pickupLat && pickupLon && deliveryLat && deliveryLon && !pickupError && !deliveryError) {
      const timer = setTimeout(async () => {
        try {
          const route = await utils.client.overture.calculateRoute.query({
            start: { latitude: pickupLat, longitude: pickupLon, address: pickupAddress },
            end: { latitude: deliveryLat, longitude: deliveryLon, address: deliveryAddress },
            waypoints: [],
          });
          
          setDistance(route.distance);
          setEstimatedTime(route.estimatedTime);
          
          // Calculate fee based on distance and package type
          const baseFee = 5.00;
          const perMileFee = 1.50;
          const packageMultipliers: Record<string, number> = {
            envelope: 1.0,
            small: 1.2,
            medium: 1.5,
            large: 2.0,
          };
          const multiplier = packageMultipliers[packageType] || 1.5;
          
          const calculatedFee = (baseFee + (route.distance * perMileFee)) * multiplier;
          setEstimatedFee(Math.round(calculatedFee * 100) / 100);
          
        } catch (error) {
          console.error("Route calculation error:", error);
        }
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [pickupLat, pickupLon, deliveryLat, deliveryLon, packageType, pickupError, deliveryError, pickupAddress, deliveryAddress, utils]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!pickupAddress || !deliveryAddress) {
      toast.error("Please enter both pickup and delivery addresses");
      return;
    }
    
    if (pickupError || deliveryError) {
      toast.error("Please correct address errors before submitting");
      return;
    }
    
    if (!pickupLat || !pickupLon || !deliveryLat || !deliveryLon) {
      toast.error("Unable to geocode addresses. Please try again.");
      return;
    }

    try {
      // Create order first
      const orderResult = await createOrderMutation.mutateAsync({
        pickupAddress,
        pickupLatitude: pickupLat.toString(),
        pickupLongitude: pickupLon.toString(),
        pickupContactName: user?.name || undefined,
        pickupContactPhone: undefined,
        deliveryAddress,
        deliveryLatitude: deliveryLat.toString(),
        deliveryLongitude: deliveryLon.toString(),
        deliveryContactName: "",
        deliveryContactPhone: "",
        packageDescription,
        packageWeight: packageWeight || undefined,
        packageSize: packageType,
        deliveryFee: estimatedFee?.toFixed(2) || "0.00",
        distance: distance?.toFixed(2) || undefined,
        estimatedDuration: estimatedTime || undefined,
        specialInstructions,
      });

      toast.success("Order created! Redirecting to payment...");

      // Get order ID from the created order
      const createdOrder = await utils.client.orders.getByOrderNumber.query({
        orderNumber: orderResult.orderNumber,
      });

      // Create PayPal checkout session (primary payment method)
      const checkoutResult = await createPayPalCheckout.mutateAsync({
        orderId: createdOrder.id,
      });

      // Open PayPal checkout in new tab
      window.open(checkoutResult.url, "_blank");
      
      toast.info("Payment page opened", {
        description: "Complete your PayPal payment to confirm the order",
      });

      // Redirect to orders page
      setTimeout(() => {
        setLocation("/orders");
      }, 2000);
    } catch (error: any) {
      console.error("Order creation error:", error);
      toast.error(error.message || "Failed to create order");
    }
  };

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

      <div className="container py-8 max-w-4xl">
        <div className="flex items-center gap-4 mb-6">
          <Link href="/orders">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Orders
            </Button>
          </Link>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Create New Delivery Order</CardTitle>
            <CardDescription>
              Enter pickup and delivery details. We'll calculate the fee and estimated delivery time automatically.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Pickup Address */}
              <div className="space-y-2">
                <Label htmlFor="pickupAddress">
                  <MapPin className="inline h-4 w-4 mr-1" />
                  Pickup Address
                </Label>
                <Input
                  id="pickupAddress"
                  placeholder="123 Main St, Atlanta, GA 30303"
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  required
                />
                {pickupError && (
                  <div className="flex items-start gap-2 text-sm text-destructive">
                    <AlertCircle className="h-4 w-4 mt-0.5" />
                    <span>{pickupError}</span>
                  </div>
                )}
              </div>

              {/* Delivery Address */}
              <div className="space-y-2">
                <Label htmlFor="deliveryAddress">
                  <MapPin className="inline h-4 w-4 mr-1" />
                  Delivery Address
                </Label>
                <Input
                  id="deliveryAddress"
                  placeholder="456 Oak Ave, Atlanta, GA 30308"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  required
                />
                {deliveryError && (
                  <div className="flex items-start gap-2 text-sm text-destructive">
                    <AlertCircle className="h-4 w-4 mt-0.5" />
                    <span>{deliveryError}</span>
                  </div>
                )}
              </div>

              {/* Package Details */}
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="packageType">
                    <Package className="inline h-4 w-4 mr-1" />
                    Package Size
                  </Label>
                  <Select value={packageType} onValueChange={setPackageType}>
                    <SelectTrigger id="packageType">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="envelope">Envelope (up to 1 lb)</SelectItem>
                      <SelectItem value="small">Small Box (1-5 lbs)</SelectItem>
                      <SelectItem value="medium">Medium Box (5-20 lbs)</SelectItem>
                      <SelectItem value="large">Large Box (20-50 lbs)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="packageWeight">Weight (lbs) - Optional</Label>
                  <Input
                    id="packageWeight"
                    type="number"
                    step="0.1"
                    placeholder="10.5"
                    value={packageWeight}
                    onChange={(e) => setPackageWeight(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="packageDescription">Package Description</Label>
                <Input
                  id="packageDescription"
                  placeholder="Electronics, fragile items, documents, etc."
                  value={packageDescription}
                  onChange={(e) => setPackageDescription(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="specialInstructions">Special Instructions - Optional</Label>
                <Textarea
                  id="specialInstructions"
                  placeholder="Ring doorbell, leave at front desk, call upon arrival, etc."
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  rows={3}
                />
              </div>

              {/* Delivery Estimate */}
              {distance !== null && estimatedFee !== null && (
                <Card className="bg-muted/50">
                  <CardContent className="pt-6">
                    <div className="grid md:grid-cols-3 gap-4 text-center">
                      <div>
                        <div className="text-2xl font-bold text-primary">{distance.toFixed(1)} mi</div>
                        <div className="text-sm text-muted-foreground">Distance</div>
                      </div>
                      <div>
                        <div className="text-2xl font-bold text-primary">${estimatedFee.toFixed(2)}</div>
                        <div className="text-sm text-muted-foreground">Estimated Fee</div>
                      </div>
                      <div>
                        <div className="text-2xl font-bold text-primary">{estimatedTime} min</div>
                        <div className="text-sm text-muted-foreground">Est. Delivery Time</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              <div className="flex gap-4">
                <Button
                  type="submit"
                  className="flex-1"
                  disabled={createOrderMutation.isPending || !!pickupError || !!deliveryError}
                >
                  {createOrderMutation.isPending ? "Creating Order..." : "Create Order"}
                </Button>
                <Link href="/orders">
                  <Button type="button" variant="outline">
                    Cancel
                  </Button>
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
