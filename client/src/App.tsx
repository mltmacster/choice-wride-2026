import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import CreateOrder from "./pages/CreateOrder";
import MapView from "./pages/MapView";
import Dashboard from "./pages/Dashboard";
import MyOrders from "./pages/MyOrders";
import TrackOrder from "./pages/TrackOrder";
import DriverDashboard from "./pages/DriverDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import DriverProfile from "./pages/DriverProfile";
import PaymentHistory from "./pages/PaymentHistory";

function Router() {
  return (
    <Switch>
      <Route path={"/"} component={Home} />
      <Route path="/create-order" component={CreateOrder} />
      <Route path="/map" component={MapView} />
       <Route path="/dashboard" component={Dashboard} />
      <Route path={"/orders"} component={MyOrders} />
      <Route path={"/track/:orderNumber"} component={TrackOrder} />
      <Route path={"/driver"} component={DriverDashboard} />
      <Route path={"/driver/profile"} component={DriverProfile} />
      <Route path={"/admin"} component={AdminDashboard} />
      <Route path={"/payments"} component={PaymentHistory} />
      <Route path={"/404"} component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
