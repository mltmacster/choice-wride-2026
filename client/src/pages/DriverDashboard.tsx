import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { TruckIcon } from "lucide-react";
import { Link } from "wouter";
import { getLoginUrl } from "@/const";

export default function DriverDashboard() {
  const { user, isAuthenticated, loading } = useAuth();
  const { data: driver } = trpc.drivers.me.useQuery(undefined, { enabled: isAuthenticated && user?.role === 'driver' });
  const { data: deliveries } = trpc.orders.myDeliveries.useQuery(undefined, { enabled: isAuthenticated && user?.role === 'driver' });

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
        <h1 className="text-3xl font-bold mb-8">Driver Dashboard</h1>
        <div className="grid md:grid-cols-3 gap-4 mb-8">
          <Card><CardHeader><CardTitle>Total Deliveries</CardTitle></CardHeader><CardContent><p className="text-3xl font-bold">{driver?.totalDeliveries || 0}</p></CardContent></Card>
          <Card><CardHeader><CardTitle>Rating</CardTitle></CardHeader><CardContent><p className="text-3xl font-bold">{driver?.rating || '5.00'}</p></CardContent></Card>
          <Card><CardHeader><CardTitle>Status</CardTitle></CardHeader><CardContent><p className="text-xl">{driver?.isAvailable ? 'Available' : 'Offline'}</p></CardContent></Card>
        </div>
        <h2 className="text-2xl font-bold mb-4">My Deliveries</h2>
        {!deliveries || deliveries.length === 0 ? (
          <Card><CardContent className="py-12 text-center"><p className="text-muted-foreground">No deliveries assigned yet</p></CardContent></Card>
        ) : (
          <div className="grid gap-4">{deliveries.map((order) => (
            <Card key={order.id}><CardHeader><CardTitle>{order.orderNumber}</CardTitle></CardHeader><CardContent><p>Status: {order.status}</p><p>Delivery: {order.deliveryAddress}</p></CardContent></Card>
          ))}</div>
        )}
      </div>
    </div>
  );
}