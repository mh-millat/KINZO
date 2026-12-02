"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  LogOut,
  Package,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  UserRound,
} from "lucide-react";
import { MotionFadeIn } from "@/components/shared/motion-primitives";
import { showConfirm, showError, showSuccess } from "@/lib/sweetalert";

type OrderItem = {
  productName: string;
  sku: string | null;
  image: string | null;
  quantity: number;
  unitPriceMinor: number;
  discountMinor: number;
  lineTotalMinor: number;
};

type Order = {
  orderId: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  subtotalMinor: number;
  discountMinor: number;
  shippingChargeMinor: number;
  taxMinor: number;
  totalMinor: number;
  currency: string;
  couponCode: string | null;
  createdAt: string;
  items: OrderItem[];
};

const money = (amountMinor: number) =>
  new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    minimumFractionDigits: 2,
  }).format(amountMinor / 100);

function StatusBadge({ value }: { value: string }) {
  const normalized = value.toUpperCase();

  const styles: Record<string, string> = {
    PENDING: "border border-secondary/35 bg-secondary/15 text-secondary",
    CONFIRMED: "border border-primary/35 bg-primary/15 text-primary",
    PROCESSING: "border border-primary/35 bg-primary/15 text-primary",
    SHIPPED: "border border-primary/35 bg-primary/15 text-primary",
    DELIVERED: "border border-primary/35 bg-primary/15 text-primary",
    PAID: "border border-primary/35 bg-primary/15 text-primary",
    FAILED: "border border-secondary/35 bg-secondary/15 text-secondary",
    CANCELLED: "border border-secondary/35 bg-secondary/15 text-secondary",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
        styles[normalized] ?? "border border-border bg-muted text-muted-foreground"
      }`}
    >
      {normalized.replaceAll("_", " ")}
    </span>
  );
}

function OrderItemThumbnail({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-[#151922]/80 text-muted-foreground">
        <Package size={16} />
      </div>
    );
  }

  return (
    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
    </div>
  );
}

export default function OrderHistoryPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const router = useRouter();

  async function performLogout(endpoint: "/api/auth/logout" | "/api/auth/logout-all") {
    setLogoutLoading(true);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.success) {
        throw new Error("LOGOUT_FAILED");
      }

      if (endpoint === "/api/auth/logout-all") {
        await showSuccess({
          title: "Other devices logged out",
          text: "This device remains signed in.",
        });
        setLogoutLoading(false);
      } else {
        router.replace("/");
        router.refresh();
      }
    } catch {
      await showError({
        title: "Logout unsuccessful",
        text: "Unable to log out. Please try again.",
      });
      setLogoutLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function loadOrders() {
      setLoading(true);
      setError("");

      try {
        const response = await fetch("/api/orders", {
          method: "GET",
          headers: { Accept: "application/json" },
          cache: "no-store",
        });

        const data = await response.json().catch(() => null);

        if (!response.ok || !data?.success) {
          throw new Error("ORDERS_LOAD_FAILED");
        }

        if (active) {
          setOrders(data.orders ?? []);
        }
      } catch {
        if (active) {
          setError("Unable to load your orders. Please try again.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadOrders();

    return () => {
      active = false;
    };
  }, [retryCount]);

  return (
    <main className="mx-auto min-h-[65vh] max-w-6xl space-y-5 px-4 py-6 text-foreground sm:px-6">
      <MotionFadeIn>
        <section className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 sm:p-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
              My Account
            </p>
            <h1 className="mt-0.5 text-lg font-bold tracking-tight sm:text-xl">
              My Orders
            </h1>
            <p className="mt-0.5 text-xs text-muted-foreground">
              View and track your KINZO purchases.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/profile"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary/15 px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary hover:text-white"
            >
              <UserRound size={13} />
              Profile
            </Link>
            <button
              type="button"
              disabled={logoutLoading}
              onClick={() => void performLogout("/api/auth/logout")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-muted disabled:opacity-60"
            >
              <LogOut size={13} />
              {logoutLoading ? "Please wait..." : "Logout"}
            </button>
            <button
              type="button"
              disabled={logoutLoading}
              onClick={async () => {
                const confirmed = await showConfirm({
                  title: "Log out other devices?",
                  text: "Other browsers and devices will be signed out. You will remain signed in on this device.",
                  confirmButtonText: "Log out other devices",
                  cancelButtonText: "Cancel",
                });

                if (confirmed) {
                  await performLogout("/api/auth/logout-all");
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-secondary/35 bg-secondary/10 px-3 py-1.5 text-xs font-semibold text-secondary transition hover:bg-secondary hover:text-secondary-foreground disabled:opacity-60"
            >
              <ShieldCheck size={13} />
              Logout Other Devices
            </button>
          </div>
        </section>
      </MotionFadeIn>

      {loading && (
        <div className="glass-card rounded-2xl p-8 text-center text-xs text-muted-foreground">
          <RefreshCw className="mx-auto mb-2 h-5 w-5 animate-spin text-primary" />
          Loading your orders...
        </div>
      )}

      {!loading && error && (
        <div className="glass-card rounded-2xl p-6 text-center">
          <h2 className="text-sm font-semibold">Unable to load orders</h2>
          <p className="mt-1 text-xs text-muted-foreground">{error}</p>
          <button
            type="button"
            onClick={() => setRetryCount((count) => count + 1)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white"
          >
            <RefreshCw size={13} /> Try Again
          </button>
        </div>
      )}

      {!loading && !error && orders.length === 0 && (
        <div className="glass-card rounded-2xl px-6 py-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary">
            <ShoppingBag size={22} />
          </div>
          <h2 className="mt-3 text-sm font-semibold">No orders yet</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            You have not placed any orders yet.
          </p>
          <Link
            href="/shop"
            className="mt-4 inline-flex rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition hover:bg-secondary hover:text-secondary-foreground"
          >
            Start Shopping
          </Link>
        </div>
      )}

      {!loading && !error && orders.length > 0 && (
        <div className="space-y-4">
          {orders.map((order) => (
            <MotionFadeIn key={order.orderId}>
              <section className="glass-card overflow-hidden rounded-2xl">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-muted-foreground">Order</span>
                      <h2 className="text-xs font-bold text-foreground sm:text-sm">
                        {order.orderNumber}
                      </h2>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {new Date(order.createdAt).toLocaleString("en-BD", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <StatusBadge value={order.status} />
                    <StatusBadge value={order.paymentStatus} />
                  </div>
                </div>

                <div className="divide-y divide-border/60 px-4">
                  {order.items.map((item, index) => (
                    <div
                      key={`${order.orderId}-${index}`}
                      className="flex items-center gap-3 py-2.5"
                    >
                      <OrderItemThumbnail src={item.image} alt={item.productName} />

                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-xs font-medium text-foreground">
                          {item.productName}
                        </h3>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Qty: {item.quantity}
                          {item.sku ? ` • SKU: ${item.sku}` : ""}
                        </p>
                      </div>

                      <p className="shrink-0 text-xs font-semibold text-foreground">
                        {money(item.lineTotalMinor)}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="border-t border-border bg-muted/25 px-4 py-3">
                  <div className="ml-auto max-w-xs space-y-1 text-xs">
                    <div className="flex justify-between gap-4">
                      <span className="text-muted-foreground">Subtotal</span>
                      <span>{money(order.subtotalMinor)}</span>
                    </div>

                    {order.discountMinor > 0 && (
                      <div className="flex justify-between gap-4">
                        <span className="text-muted-foreground">Discount</span>
                        <span className="text-secondary">
                          -{money(order.discountMinor)}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between gap-4">
                      <span className="text-muted-foreground">Delivery Charge</span>
                      <span>{money(order.shippingChargeMinor)}</span>
                    </div>

                    {order.taxMinor > 0 && (
                      <div className="flex justify-between gap-4">
                        <span className="text-muted-foreground">Tax</span>
                        <span>{money(order.taxMinor)}</span>
                      </div>
                    )}

                    <div className="flex justify-between gap-4 border-t border-border pt-2 text-xs font-bold">
                      <span>Total</span>
                      <span className="text-primary">{money(order.totalMinor)}</span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-muted-foreground">
                      <span>Payment: {order.paymentMethod}</span>
                      {order.couponCode && <span>Coupon: {order.couponCode}</span>}
                    </div>
                  </div>
                </div>
              </section>
            </MotionFadeIn>
          ))}
        </div>
      )}
    </main>
  );
}
