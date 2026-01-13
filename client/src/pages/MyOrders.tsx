import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { TruckIcon } from "lucide-react";
import { Link } from "wouter";
import { getLoginUrl } from "@/const";

export default function MyOrders() {
  const { user, isAuthenticated, loading } = useAuth();
  const { data: orders, isLoading } = trpc.orders.myOrders.useQuery(undefined, { enabled: isAuthenticated });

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
            {user?.role === 'driver' && <Link href="/driver"><Button variant="ghost">Driver Portal</Button></Link>}
            {user?.role === 'admin' && <Link href="/admin"><Button variant="ghost">Admin</Button></Link>}
          </nav>
        </div>
      </header>
      <div className="container py-8">
        <h1 className="text-3xl font-bold mb-8">My Orders</h1>
        {isLoading ? (
          <div className="text-center py-12"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div></div>
        ) : !orders || orders.length === 0 ? (
          <Card><CardContent className="py-12 text-center"><p className="text-muted-foreground mb-4">No orders yet</p><p className="text-sm text-muted-foreground">Feature coming soon: Create new order</p></CardContent></Card>
        ) : (
          <div className="grid gap-4">{orders.map((order) => (
            <Card key={order.id}><CardHeader><div className="flex items-start justify-between"><div><CardTitle>{order.orderNumber}</CardTitle><CardDescription>{order.deliveryAddress}</CardDescription></div><span className="px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">{order.status.toUpperCase()}</span></div></CardHeader><CardContent><Link href={`/track/${order.orderNumber}`}><Button size="sm">Track Order</Button></Link></CardContent></Card>
          ))}</div>
        )}
      </div>
    </div>
  );
}