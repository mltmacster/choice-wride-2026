import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { Package, MapPin, Clock, TruckIcon } from "lucide-react";
import { Link } from "wouter";
import { getLoginUrl } from "@/const";

export default function Dashboard() {
  const { user, isAuthenticated, loading } = useAuth();
  const { data: orders } = trpc.orders.myOrders.useQuery(undefined, { enabled: isAuthenticated });
  const { data: notifications } = trpc.notifications.unread.useQuery(undefined, { enabled: isAuthenticated });

  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div></div>;
  if (!isAuthenticated) { window.location.href = getLoginUrl(); return null; }

  const activeOrders = orders?.filter(o => ['pending', 'assigned', 'picked_up', 'in_transit'].includes(o.status)) || [];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b sticky top-0 z-50 bg-background">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/"><div className="flex items-center gap-2"><TruckIcon className="h-6 w-6 text-primary" /><span className="text-xl font-bold">Choice Wride 2026</span></div></Link>
          <nav className="flex items-center gap-4">
            <Link href="/dashboard"><Button variant="ghost">Dashboard</Button></Link>
            <Link href="/orders"><Button variant="ghost">My Orders</Button></Link>
            {user?.role === 'driver' && <Link href="/driver"><Button variant="ghost">Driver Portal</Button></Link>}
            {user?.role === 'admin' && <Link href="/admin"><Button variant="ghost">Admin</Button></Link>}
          </nav>
        </div>
      </header>
      <div className="container py-8">
        <h1 className="text-3xl font-bold mb-8">Welcome back, {user?.name || 'Customer'}!</h1>
        <div className="grid md:grid-cols-4 gap-4 mb-8">
          <Card><CardHeader><CardDescription>Active Orders</CardDescription><CardTitle className="text-3xl">{activeOrders.length}</CardTitle></CardHeader></Card>
          <Card><CardHeader><CardDescription>Total Orders</CardDescription><CardTitle className="text-3xl">{orders?.length || 0}</CardTitle></CardHeader></Card>
          <Card><CardHeader><CardDescription>Notifications</CardDescription><CardTitle className="text-3xl">{notifications?.length || 0}</CardTitle></CardHeader></Card>
        </div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold">Active Deliveries</h2>
          <Link href="/orders"><Button variant="outline">View All Orders</Button></Link>
        </div>
        {activeOrders.length === 0 ? (
          <Card><CardContent className="py-12 text-center"><Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" /><h3 className="text-lg font-semibold mb-2">No active deliveries</h3><Link href="/orders"><Button>Create Order</Button></Link></CardContent></Card>
        ) : (
          <div className="grid gap-4">{activeOrders.slice(0, 3).map((order) => (
            <Card key={order.id}><CardHeader><div className="flex items-start justify-between"><div><CardTitle className="text-lg">{order.orderNumber}</CardTitle><CardDescription>{order.deliveryAddress}</CardDescription></div><span className="px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">{order.status.replace('_', ' ').toUpperCase()}</span></div></CardHeader><CardContent><div className="flex items-center justify-between"><div className="flex items-center gap-4 text-sm text-muted-foreground"><div className="flex items-center gap-1"><MapPin className="h-4 w-4" /><span>{order.distance ? `${order.distance} km` : 'Calculating...'}</span></div></div><Link href={`/track/${order.orderNumber}`}><Button size="sm">Track Order</Button></Link></div></CardContent></Card>
          ))}</div>
        )}
      </div>
    </div>
  );
}
