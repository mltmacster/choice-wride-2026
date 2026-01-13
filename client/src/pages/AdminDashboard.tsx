import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { TruckIcon } from "lucide-react";
import { Link } from "wouter";
import { getLoginUrl } from "@/const";

export default function AdminDashboard() {
  const { user, isAuthenticated, loading } = useAuth();
  const { data: stats } = trpc.analytics.deliveryStats.useQuery(undefined, { enabled: isAuthenticated && user?.role === 'admin' });
  const { data: revenue } = trpc.analytics.revenueStats.useQuery(undefined, { enabled: isAuthenticated && user?.role === 'admin' });

  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div></div>;
  if (!isAuthenticated || user?.role !== 'admin') { window.location.href = getLoginUrl(); return null; }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b sticky top-0 z-50 bg-background">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/"><div className="flex items-center gap-2"><TruckIcon className="h-6 w-6 text-primary" /><span className="text-xl font-bold">Choice Wride 2026</span></div></Link>
          <nav className="flex items-center gap-4">
            <Link href="/admin"><Button variant="ghost">Admin Dashboard</Button></Link>
            <Link href="/dashboard"><Button variant="ghost">My Dashboard</Button></Link>
          </nav>
        </div>
      </header>
      <div className="container py-8">
        <h1 className="text-3xl font-bold mb-8">Admin Dashboard</h1>
        <div className="grid md:grid-cols-4 gap-4 mb-8">
          <Card><CardHeader><CardTitle>Total Orders</CardTitle></CardHeader><CardContent><p className="text-3xl font-bold">{stats?.totalOrders || 0}</p></CardContent></Card>
          <Card><CardHeader><CardTitle>Active Orders</CardTitle></CardHeader><CardContent><p className="text-3xl font-bold">{(stats?.pendingOrders || 0) + (stats?.assignedOrders || 0) + (stats?.inTransitOrders || 0)}</p></CardContent></Card>
          <Card><CardHeader><CardTitle>Delivered</CardTitle></CardHeader><CardContent><p className="text-3xl font-bold">{stats?.deliveredOrders || 0}</p></CardContent></Card>
          <Card><CardHeader><CardTitle>Revenue</CardTitle></CardHeader><CardContent><p className="text-3xl font-bold">${revenue?.totalRevenue || 0}</p></CardContent></Card>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          <Card><CardHeader><CardTitle>Order Status Breakdown</CardTitle></CardHeader><CardContent><div className="space-y-2"><p>Pending: {stats?.pendingOrders || 0}</p><p>Assigned: {stats?.assignedOrders || 0}</p><p>In Transit: {stats?.inTransitOrders || 0}</p><p>Delivered: {stats?.deliveredOrders || 0}</p><p>Cancelled: {stats?.cancelledOrders || 0}</p></div></CardContent></Card>
          <Card><CardHeader><CardTitle>Revenue Breakdown</CardTitle></CardHeader><CardContent><div className="space-y-2"><p>Total Revenue: ${revenue?.totalRevenue || 0}</p><p>Driver Payouts: ${revenue?.totalDriverPayouts || 0}</p><p>Platform Fees: ${revenue?.totalPlatformFees || 0}</p><p>Completed Payments: {revenue?.completedPayments || 0}</p></div></CardContent></Card>
        </div>
      </div>
    </div>
  );
}