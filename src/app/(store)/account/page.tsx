
"use client";

import { useEffect, useState } from "react";
import { showConfirm, showError, showSuccess } from "@/lib/sweetalert";
import { useRouter } from "next/navigation";
import Link from "next/link";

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
    PENDING: "bg-yellow-100 text-yellow-800",
    CONFIRMED: "bg-blue-100 text-blue-800",
    PROCESSING: "bg-blue-100 text-blue-800",
    SHIPPED: "bg-purple-100 text-purple-800",
    DELIVERED: "bg-green-100 text-green-800",
    PAID: "bg-green-100 text-green-800",
    FAILED: "bg-red-100 text-red-800",
    CANCELLED: "bg-red-100 text-red-800",
  };

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
        styles[normalized] ?? "bg-muted text-muted-foreground"
      }`}
    >
      {normalized.replaceAll("_", " ")}
    </span>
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
      try {
        const response = await fetch("/api/orders", {
          method: "GET",
          headers: {
            Accept: "application/json",
          },
          cache: "no-store",
        });

        const data = await response.json().catch(() => null);

        if (!response.ok || !data?.success) {
          throw new Error("ORDERS_LOAD_FAILED");
        }

        if (active) {
          setOrders(data.orders ?? []);
        }
      } catch (err) {
        if (active) {
          setError("Unable to load your orders. Please try again.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadOrders();

    return () => {
      active = false;
    };
  }, [retryCount]);

  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8">
          <p className="text-sm font-medium text-muted-foreground">
            My Account
          </p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
            My Orders
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            View and track your KINZO purchases.
          </p>
        </div>

        <section className="mb-8 rounded-xl border border-border bg-card p-5">
          <h2 className="text-base font-semibold">Account Security</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your KINZO sign-in sessions.
          </p>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              disabled={logoutLoading}
              onClick={() => performLogout("/api/auth/logout")}
              className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
            >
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
              className="rounded-lg border border-red-300 px-4 py-2.5 text-sm font-semibold text-red-600 disabled:opacity-60"
            >
              Logout Other Devices
            </button>
          </div>
        </section>
        {loading && (
          <div className="rounded-xl border border-border bg-card p-10 text-center">
            <p className="text-sm text-muted-foreground">
              Loading your orders...
            </p>
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-border bg-card p-8 text-center">
            <h2 className="text-lg font-semibold">
              Unable to load orders
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">{error}</p>
            <button
              onClick={() => setRetryCount((count) => count + 1)}
              className="mt-5 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              Try Again
            </button>
          </div>
        )}

        {!loading && !error && orders.length === 0 && (
          <div className="rounded-xl border border-border bg-card px-6 py-14 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-muted text-3xl">
              Ã°Å¸â€ºÂÃ¯Â¸Â
            </div>
            <h2 className="mt-5 text-xl font-semibold">
              No orders yet
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              You have not placed any orders yet.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground"
            >
              Start Shopping
            </Link>
          </div>
        )}

        {!loading && !error && orders.length > 0 && (
          <div className="space-y-5">
            {orders.map((order) => (
              <section
                key={order.orderId}
                className="overflow-hidden rounded-xl border border-border bg-card"
              >
                <div className="flex flex-col gap-4 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Order Number
                    </p>
                    <h2 className="mt-1 font-bold">
                      {order.orderNumber}
                    </h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {new Date(order.createdAt).toLocaleString("en-BD", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <StatusBadge value={order.status} />
                    <StatusBadge value={order.paymentStatus} />
                  </div>
                </div>

                <div className="space-y-4 p-5">
                  {order.items.map((item, index) => (
                    <div
                      key={`${order.orderId}-${index}`}
                      className="flex items-center gap-4"
                    >
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-muted">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.productName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-xl">
                            Ã°Å¸â€œÂ¦
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <h3 className="line-clamp-2 text-sm font-medium">
                          {item.productName}
                        </h3>
                        {item.sku && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            SKU: {item.sku}
                          </p>
                        )}
                        <p className="mt-1 text-xs text-muted-foreground">
                          Qty: {item.quantity}
                        </p>
                      </div>

                      <p className="shrink-0 text-sm font-semibold">
                        {money(item.lineTotalMinor)}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="border-t border-border bg-muted/30 p-5">
                  <div className="ml-auto max-w-xs space-y-2 text-sm">
                    <div className="flex justify-between gap-4">
                      <span className="text-muted-foreground">Subtotal</span>
                      <span>{money(order.subtotalMinor)}</span>
                    </div>

                    {order.discountMinor > 0 && (
                      <div className="flex justify-between gap-4">
                        <span className="text-muted-foreground">
                          Discount
                        </span>
                        <span className="text-green-600">
                          -{money(order.discountMinor)}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between gap-4">
                      <span className="text-muted-foreground">
                        Delivery Charge
                      </span>
                      <span>{money(order.shippingChargeMinor)}</span>
                    </div>

                    {order.taxMinor > 0 && (
                      <div className="flex justify-between gap-4">
                        <span className="text-muted-foreground">Tax</span>
                        <span>{money(order.taxMinor)}</span>
                      </div>
                    )}

                    <div className="flex justify-between gap-4 border-t border-border pt-3 text-base font-bold">
                      <span>Total</span>
                      <span>{money(order.totalMinor)}</span>
                    </div>

                    <div className="pt-2 text-xs text-muted-foreground">
                      Payment: {order.paymentMethod}
                    </div>

                    {order.couponCode && (
                      <div className="text-xs text-muted-foreground">
                        Coupon: {order.couponCode}
                      </div>
                    )}
                  </div>
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}




