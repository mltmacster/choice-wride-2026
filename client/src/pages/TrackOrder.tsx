import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { TruckIcon } from "lucide-react";
import { Link, useParams } from "wouter";
import { getLoginUrl } from "@/const";

export default function TrackOrder() {
  const { orderNumber } = useParams();
  const { user, isAuthenticated, loading } = useAuth();
  const { data: order } = trpc.orders.getByOrderNumber.useQuery({ orderNumber: orderNumber || "" }, { enabled: isAuthenticated && !!orderNumber });

  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div></div>;
  if (!isAuthenticated) { window.location.href = getLoginUrl(); return null; }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b sticky top-0 z-50 bg-background">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/"><div className="flex items-center gap-2"><TruckIcon className="h-6 w-6 text-primary" /><span className="text-xl font-bold">Choice Wride 2026</span></div></Link>
          <nav className="flex items-center gap-4">
            <Link href="/dashboard"><Button variant="ghost">Dashboard</Button></Link>
            <Link href="/orders"><Button variant="ghost">My Orders</Button></Link>
          </nav>
        </div>
      </header>
      <div className="container py-8">
        <h1 className="text-3xl font-bold mb-8">Track Order: {orderNumber}</h1>
        {order ? (
          <Card><CardHeader><CardTitle>{order.orderNumber}</CardTitle></CardHeader><CardContent><p>Status: {order.status}</p><p className="mt-2">Delivery Address: {order.deliveryAddress}</p><p className="mt-4 text-sm text-muted-foreground">Real-time map tracking coming soon</p></CardContent></Card>
        ) : (
          <Card><CardContent className="py-12 text-center"><p className="text-muted-foreground">Order not found</p></CardContent></Card>
        )}
      </div>
    </div>
  );
}