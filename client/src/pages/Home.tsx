import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getLoginUrl } from "@/const";
import { Package, MapPin, TruckIcon, BarChart3, Shield, Clock } from "lucide-react";
import { Link } from "wouter";

export default function Home() {
  const { user, isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center gap-2">
            <TruckIcon className="h-6 w-6 text-primary" />
            <span className="text-xl font-bold">Choice Wride 2026</span>
          </div>
          <nav className="flex items-center gap-4">
            {isAuthenticated ? (
              <>
                <Link href="/dashboard">
                  <Button variant="ghost">Dashboard</Button>
                </Link>
                <Link href="/orders">
                  <Button variant="ghost">My Orders</Button>
                </Link>
                {user?.role === 'driver' && (
                  <Link href="/driver">
                    <Button variant="ghost">Driver Portal</Button>
                  </Link>
                )}
                {user?.role === 'admin' && (
                  <Link href="/admin">
                    <Button variant="ghost">Admin</Button>
                  </Link>
                )}
              </>
            ) : (
              <Button asChild>
                <a href={getLoginUrl()}>Sign In</a>
              </Button>
            )}
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 bg-gradient-to-b from-primary/5 to-background">
        <div className="container">
          <div className="max-w-3xl mx-auto text-center space-y-6">
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight">
              Real-Time Delivery Management
            </h1>
            <p className="text-xl text-muted-foreground">
              Connect customers, drivers, and administrators in a seamless logistics ecosystem with live tracking, route optimization, and comprehensive analytics.
            </p>
            <div className="flex gap-4 justify-center flex-wrap">
              {isAuthenticated ? (
                <>
                  <Link href="/dashboard">
                    <Button size="lg">Go to Dashboard</Button>
                  </Link>
                  <Link href="/orders">
                    <Button size="lg" variant="outline">View Orders</Button>
                  </Link>
                </>
              ) : (
                <>
                  <Button size="lg" asChild>
                    <a href={getLoginUrl()}>Get Started</a>
                  </Button>
                  <Button size="lg" variant="outline" asChild>
                    <a href="#features">Learn More</a>
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20">
        <div className="container">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Everything You Need for Delivery Management
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              A comprehensive platform designed for modern logistics operations
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            <Card>
              <CardHeader>
                <MapPin className="h-10 w-10 text-primary mb-2" />
                <CardTitle>Real-Time Tracking</CardTitle>
                <CardDescription>
                  Track deliveries in real-time with live map visualization and driver location updates
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <TruckIcon className="h-10 w-10 text-primary mb-2" />
                <CardTitle>Driver Management</CardTitle>
                <CardDescription>
                  Manage driver profiles, availability schedules, and performance metrics all in one place
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <Package className="h-10 w-10 text-primary mb-2" />
                <CardTitle>Order Management</CardTitle>
                <CardDescription>
                  Create, assign, and track delivery orders with automated status updates and notifications
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <BarChart3 className="h-10 w-10 text-primary mb-2" />
                <CardTitle>Analytics Dashboard</CardTitle>
                <CardDescription>
                  Gain insights with comprehensive analytics on deliveries, driver performance, and revenue
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <Shield className="h-10 w-10 text-primary mb-2" />
                <CardTitle>Secure Payments</CardTitle>
                <CardDescription>
                  Process delivery fees and driver payouts securely with integrated payment processing
                </CardDescription>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <Clock className="h-10 w-10 text-primary mb-2" />
                <CardTitle>Route Optimization</CardTitle>
                <CardDescription>
                  Calculate efficient delivery routes with multiple stops and real-time traffic data
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-20 bg-muted/50">
        <div className="container">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              How It Works
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Simple steps to get your deliveries moving
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-2xl font-bold mx-auto">
                1
              </div>
              <h3 className="text-xl font-semibold">Create Order</h3>
              <p className="text-muted-foreground">
                Enter pickup and delivery details with package information
              </p>
            </div>

            <div className="text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-2xl font-bold mx-auto">
                2
              </div>
              <h3 className="text-xl font-semibold">Assign Driver</h3>
              <p className="text-muted-foreground">
                System automatically assigns the best available driver
              </p>
            </div>

            <div className="text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-2xl font-bold mx-auto">
                3
              </div>
              <h3 className="text-xl font-semibold">Track & Deliver</h3>
              <p className="text-muted-foreground">
                Monitor delivery progress in real-time until completion
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      {!isAuthenticated && (
        <section className="py-20">
          <div className="container">
            <Card className="bg-primary text-primary-foreground">
              <CardHeader className="text-center space-y-4 py-12">
                <CardTitle className="text-3xl md:text-4xl">
                  Ready to Transform Your Delivery Operations?
                </CardTitle>
                <CardDescription className="text-primary-foreground/80 text-lg">
                  Join Choice Wride 2026 today and experience the future of logistics management
                </CardDescription>
                <div className="pt-4">
                  <Button size="lg" variant="secondary" asChild>
                    <a href={getLoginUrl()}>Get Started Now</a>
                  </Button>
                </div>
              </CardHeader>
            </Card>
          </div>
        </section>
      )}

      {/* Footer */}
      <footer className="border-t py-8 mt-auto">
        <div className="container">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-2">
              <TruckIcon className="h-5 w-5 text-primary" />
              <span className="font-semibold">Choice Wride 2026</span>
            </div>
            <p className="text-sm text-muted-foreground">
              Powered by - D3V GURUs
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
