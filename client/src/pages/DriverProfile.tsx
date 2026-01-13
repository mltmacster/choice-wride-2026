import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { TruckIcon } from "lucide-react";
import { Link } from "wouter";
import { getLoginUrl } from "@/const";

export default function DriverProfile() {
  const { user, isAuthenticated, loading } = useAuth();
  const { data: driver } = trpc.drivers.me.useQuery(undefined, { enabled: isAuthenticated && user?.role === 'driver' });

  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div></div>;
  if (!isAuthenticated || user?.role !== 'driver') { window.location.href = getLoginUrl(); return null; }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b sticky top-0 z-50 bg-background">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/"><div className="flex items-center gap-2"><TruckIcon className="h-6 w-6 text-primary" /><span className="text-xl font-bold">Choice Wride 2026</span></div></Link>
          <nav className="flex items-center gap-4">
            <Link href="/driver"><Button variant="ghost">Driver Dashboard</Button></Link>
            <Link href="/driver/profile"><Button variant="ghost">Profile</Button></Link>
          </nav>
        </div>
      </header>
      <div className="container py-8">
        <h1 className="text-3xl font-bold mb-8">Driver Profile</h1>
        {driver ? (
          <Card><CardHeader><CardTitle>Profile Information</CardTitle></CardHeader><CardContent><div className="space-y-2"><p><strong>Vehicle Type:</strong> {driver.vehicleType}</p><p><strong>Vehicle Plate:</strong> {driver.vehiclePlate}</p><p><strong>License Number:</strong> {driver.licenseNumber}</p><p><strong>Total Deliveries:</strong> {driver.totalDeliveries}</p><p><strong>Rating:</strong> {driver.rating}</p></div></CardContent></Card>
        ) : (
          <Card><CardContent className="py-12 text-center"><p className="text-muted-foreground mb-4">No driver profile found</p><p className="text-sm text-muted-foreground">Feature coming soon: Create driver profile</p></CardContent></Card>
        )}
      </div>
    </div>
  );
}