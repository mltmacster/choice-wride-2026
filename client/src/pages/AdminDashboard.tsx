import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { DollarSign, Package, TrendingUp, Users, TruckIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { getLoginUrl } from "@/const";

export default function AdminDashboard() {
  const { user, loading, isAuthenticated } = useAuth();
  const [days, setDays] = useState(30);

  // Check admin access
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isAuthenticated || user?.role !== "admin") {
    window.location.href = getLoginUrl();
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b sticky top-0 z-50 bg-background">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/">
            <div className="flex items-center gap-2 cursor-pointer">
              <TruckIcon className="h-6 w-6 text-primary" />
              <span className="text-xl font-bold">Choice Wride 2026</span>
            </div>
          </Link>
          <nav className="flex items-center gap-4">
            <Link href="/admin">
              <Button variant="ghost">Admin Dashboard</Button>
            </Link>
            <Link href="/dashboard">
              <Button variant="ghost">My Dashboard</Button>
            </Link>
          </nav>
        </div>
      </header>

      <AdminDashboardContent days={days} setDays={setDays} />
    </div>
  );
}

function AdminDashboardContent({ days, setDays }: { days: number; setDays: (days: number) => void }) {
  const { data: metrics, isLoading: metricsLoading } = trpc.analytics.getDashboardMetrics.useQuery({});
  const { data: deliveryVolume, isLoading: volumeLoading } = trpc.analytics.getDailyDeliveryVolume.useQuery({ days });
  const { data: revenueTrends, isLoading: revenueLoading } = trpc.analytics.getRevenueTrends.useQuery({ days });
  const { data: driverPerformance, isLoading: driverLoading } = trpc.analytics.getDriverPerformance.useQuery();
  const { data: peakHours, isLoading: peakLoading } = trpc.analytics.getPeakHours.useQuery();

  return (
    <div className="container py-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Admin Analytics Dashboard</h1>
        <p className="text-muted-foreground mt-2">
          Comprehensive metrics and insights for Choice Wride 2026
        </p>
      </div>

      {/* Key Metrics Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Orders</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {metricsLoading ? "..." : metrics?.totalOrders || 0}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {metricsLoading ? "..." : `${metrics?.completedOrders || 0} completed`}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {metricsLoading ? "..." : `$${metrics?.totalRevenue.toFixed(2) || "0.00"}`}
            </div>
            <p className="text-xs text-muted-foreground mt-1">From completed payments</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Drivers</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {metricsLoading ? "..." : metrics?.activeDrivers || 0}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Currently available</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Delivery Time</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {metricsLoading ? "..." : `${Math.round(metrics?.avgDeliveryTime || 0)} min`}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Estimated duration</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Tabs */}
      <Tabs defaultValue="volume" className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <TabsList>
            <TabsTrigger value="volume">Delivery Volume</TabsTrigger>
            <TabsTrigger value="revenue">Revenue Trends</TabsTrigger>
            <TabsTrigger value="drivers">Driver Performance</TabsTrigger>
            <TabsTrigger value="peak">Peak Hours</TabsTrigger>
          </TabsList>

          <div className="flex gap-2">
            <button
              onClick={() => setDays(7)}
              className={`px-3 py-1 text-sm rounded ${
                days === 7 ? "bg-primary text-primary-foreground" : "bg-muted"
              }`}
            >
              7 Days
            </button>
            <button
              onClick={() => setDays(30)}
              className={`px-3 py-1 text-sm rounded ${
                days === 30 ? "bg-primary text-primary-foreground" : "bg-muted"
              }`}
            >
              30 Days
            </button>
            <button
              onClick={() => setDays(90)}
              className={`px-3 py-1 text-sm rounded ${
                days === 90 ? "bg-primary text-primary-foreground" : "bg-muted"
              }`}
            >
              90 Days
            </button>
          </div>
        </div>

        {/* Delivery Volume Chart */}
        <TabsContent value="volume" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Daily Delivery Volume</CardTitle>
              <CardDescription>Number of orders created per day</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              {volumeLoading ? (
                <div className="h-[400px] flex items-center justify-center">Loading...</div>
              ) : (
                <ResponsiveContainer width="100%" height={400}>
                  <LineChart data={deliveryVolume || []}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="count" stroke="#2563eb" name="Orders" />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Revenue Trends Chart */}
        <TabsContent value="revenue" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Revenue Trends</CardTitle>
              <CardDescription>Daily revenue from completed payments</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              {revenueLoading ? (
                <div className="h-[400px] flex items-center justify-center">Loading...</div>
              ) : (
                <ResponsiveContainer width="100%" height={400}>
                  <LineChart data={revenueTrends || []}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="revenue" stroke="#16a34a" name="Revenue ($)" />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Driver Performance Chart */}
        <TabsContent value="drivers" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Top Driver Performance</CardTitle>
              <CardDescription>Top 10 drivers by total deliveries</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              {driverLoading ? (
                <div className="h-[400px] flex items-center justify-center">Loading...</div>
              ) : (
                <ResponsiveContainer width="100%" height={400}>
                  <BarChart data={driverPerformance || []}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="driverName" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="totalDeliveries" fill="#2563eb" name="Total Deliveries" />
                    <Bar dataKey="avgRating" fill="#16a34a" name="Avg Rating" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Peak Hours Chart */}
        <TabsContent value="peak" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Peak Hours Analysis</CardTitle>
              <CardDescription>Order volume by hour of day</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              {peakLoading ? (
                <div className="h-[400px] flex items-center justify-center">Loading...</div>
              ) : (
                <ResponsiveContainer width="100%" height={400}>
                  <BarChart data={peakHours || []}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="hour" label={{ value: "Hour of Day", position: "insideBottom", offset: -5 }} />
                    <YAxis label={{ value: "Orders", angle: -90, position: "insideLeft" }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="count" fill="#f97316" name="Order Count" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
