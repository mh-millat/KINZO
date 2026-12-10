import Link from "next/link";
import {
  Package,
  ShoppingBag,
  Users,
  Wallet,
  ArrowUpRight,
  ClipboardList,
  Tag,
  Truck,
  Clock3,
  Boxes,
  AlertTriangle,
  CalendarDays,
  TrendingUp,
  Layers,
  UserRound,
  PanelsTopLeft,
  BarChart3,
} from "lucide-react";

import { getAdminDashboardMetrics, getRecentAdminOrders } from "@/lib/admin/admin-dashboard.service";
import { MotionFadeIn } from "@/components/shared/motion-primitives";

const numberFormatter = new Intl.NumberFormat("en-BD");
const dateFormatter = new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeStyle: "short" });

const currencyFormatter = new Intl.NumberFormat("en-BD", {
  style: "currency",
  currency: "BDT",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const quickActions = [
  { title: "New / Unconfirmed Orders", description: "Confirm or cancel incoming PENDING orders", icon: Clock3, href: "/admin/orders/unconfirmed" },
  { title: "Confirmed Orders", description: "Advance Processing, Shipped, and Delivered stages", icon: ClipboardList, href: "/admin/orders/confirmed" },
  { title: "Manage Products", description: "Add, edit, and assign Flash Sale items", icon: Package, href: "/admin/products" },
  { title: "Manage Categories", description: "Organize categories, banners & homepage", icon: Layers, href: "/admin/categories" },
  { title: "Manage Inventory", description: "Monitor and update stock", icon: Boxes, href: "/admin/inventory" },
  { title: "Low Stock Alerts", description: "Review items that need restocking", icon: AlertTriangle, href: "/admin/inventory/low-stock" },
  { title: "Manage Users", description: "Inspect user access, IP/location & activity", icon: UserRound, href: "/admin/customers" },
  { title: "Coupons & Offers", description: "Manage discounts and promotions", icon: Tag, href: "/admin/coupons" },
  { title: "Homepage & Banners", description: "Manage hero & promo banners", icon: PanelsTopLeft, href: "/admin/homepage" },
  { title: "Delivery Settings", description: "Configure delivery areas and charges", icon: Truck, href: "/admin/delivery" },
  { title: "Sales Reports", description: "Review sales and payment performance", icon: BarChart3, href: "/admin/reports" },
];

function getStatusClass(status: string, type: "order" | "payment") {
  const normalized = status.toUpperCase();

  if (
    normalized === "PAID" ||
    normalized === "DELIVERED" ||
    normalized === "COMPLETED"
  ) {
    return "border-primary/30 bg-primary/15 text-primary";
  }

  if (
    normalized === "PENDING" ||
    normalized === "PROCESSING" ||
    normalized === "CANCELLED" ||
    normalized === "FAILED" ||
    normalized === "REJECTED"
  ) {
    return "border-secondary/30 bg-secondary/15 text-secondary";
  }

  if (type === "order") {
    return "border-primary/25 bg-primary/10 text-primary";
  }

  return "border-border bg-muted text-muted-foreground";
}

export default async function AdminPage() {
  const [metrics, recentOrders] = await Promise.all([
    getAdminDashboardMetrics(),
    getRecentAdminOrders(),
  ]);

  const overviewCards = [
    { title: "Total Products", value: numberFormatter.format(metrics.totalProducts), description: "Products in your store", icon: Package },
    { title: "Total Orders", value: numberFormatter.format(metrics.totalOrders), description: "Orders received", icon: ShoppingBag },
    { title: "Total Customers", value: numberFormatter.format(metrics.totalCustomers), description: "Registered customers", icon: Users },
    { title: "Total Sales", value: currencyFormatter.format(metrics.totalSalesMinor / 100), description: "Successfully paid orders", icon: Wallet },
    { title: "Today's Sales", value: currencyFormatter.format(metrics.todaySalesMinor / 100), description: "Paid sales today · Dhaka time", icon: CalendarDays },
    { title: "Last 7 Days Sales", value: currencyFormatter.format(metrics.lastSevenDaysSalesMinor / 100), description: "Paid sales across 7 calendar days", icon: TrendingUp },
    { title: "Pending Orders", value: numberFormatter.format(metrics.pendingOrders), description: "Orders awaiting processing", icon: ClipboardList },
    { title: "Low Stock Items", value: numberFormatter.format(metrics.lowStockItems), description: "Inventory at or below alert level", icon: AlertTriangle },
    { title: "Out of Stock", value: numberFormatter.format(metrics.outOfStockItems), description: "Inventory items with zero available stock", icon: Boxes },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <MotionFadeIn>
        <section className="glass-card relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary/20 via-card to-secondary/10 p-6 sm:p-8">
          <div className="relative z-10 max-w-2xl">
            <span className="inline-flex rounded-full bg-secondary/15 px-3 py-1 text-[11px] font-semibold tracking-wider text-secondary">
              KINZO STORE MANAGEMENT
            </span>
            <h1 className="mt-3 text-2xl font-bold sm:text-3xl">Welcome to your dashboard</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
              Manage your products, orders, customers and store operations from one place.
            </p>
          </div>
          <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border-[35px] border-primary/15" />
          <div className="pointer-events-none absolute -bottom-28 right-24 h-64 w-64 rounded-full border-[35px] border-secondary/10" />
          <div className="absolute bottom-6 right-6 hidden h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 text-primary sm:flex">
            <ArrowUpRight size={28} />
          </div>
        </section>
      </MotionFadeIn>

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Store Overview</h2>
            <p className="mt-1 text-sm text-muted-foreground">Your store performance at a glance</p>
          </div>
          <span className="rounded-full border border-border px-3 py-1 text-xs font-medium text-muted-foreground">Live data</span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {overviewCards.map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.title} className="glass-card rounded-2xl p-5 hover:-translate-y-0.5">
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon size={21} />
                  </div>
                  <span className="text-xs text-muted-foreground">Overview</span>
                </div>
                <p className="mt-5 text-sm text-muted-foreground">{card.title}</p>
                <p className="mt-1 break-words text-2xl font-bold tabular-nums sm:text-3xl">{card.value}</p>
                <p className="mt-2 text-xs text-muted-foreground">{card.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold">Quick Actions</h2>
          <p className="mt-1 text-sm text-muted-foreground">Jump directly to store management tasks</p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {quickActions.map((action) => {
            const Icon = action.icon;

            return (
              <Link
                key={action.title}
                href={action.href}
                className="glass-card group flex min-w-0 items-center gap-4 rounded-2xl p-4 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
                  <Icon size={22} />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold">{action.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{action.description}</p>
                </div>
                <ArrowUpRight size={18} className="shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
              </Link>
            );
          })}
        </div>
      </section>

      <section className="glass-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              <Clock3 size={21} />
            </div>
            <div>
              <h2 className="font-bold">Recent Orders</h2>
              <p className="mt-1 text-sm text-muted-foreground">Your latest customer orders</p>
            </div>
          </div>
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium transition-colors hover:border-primary/40 hover:bg-muted"
          >
            View All Orders
            <ArrowUpRight size={15} />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-border px-4 py-10 text-center">
            <ShoppingBag size={28} className="mx-auto text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">No orders yet</p>
            <p className="mt-1 text-xs text-muted-foreground">New customer orders will appear here.</p>
          </div>
        ) : (
          <div className="mt-5 overflow-hidden rounded-xl border border-border">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="bg-muted/60 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Order</th>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Order Status</th>
                    <th className="px-4 py-3 font-medium">Payment</th>
                    <th className="px-4 py-3 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {recentOrders.map((order) => (
                    <tr key={order.orderId} className="transition-colors hover:bg-muted/30">
                      <td className="whitespace-nowrap px-4 py-4 font-semibold">
                        <Link
                          href={`/admin/orders/${encodeURIComponent(order.orderId)}`}
                          className="text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          {order.orderNumber}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-muted-foreground">{dateFormatter.format(new Date(order.placedAt))}</td>
                      <td className="px-4 py-4">
                        <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${getStatusClass(order.status, "order")}`}>
                          {order.status.replaceAll("_", " ")}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${getStatusClass(order.paymentStatus, "payment")}`}>
                          {order.paymentStatus.replaceAll("_", " ")}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-right font-semibold tabular-nums">{currencyFormatter.format(order.totalMinor / 100)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
