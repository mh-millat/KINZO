"use client";

import { useCallback, useEffect, useState } from "react";
import ArrivalCards from "@/components/shared/arrival-cards";
import Link from "next/link";
import { CheckCircle2, ChevronLeft, ChevronRight, Clock3, Eye, Package, Search, ShoppingBag, Truck, X, XCircle } from "lucide-react";
import { showConfirm, showErrorToast, showSuccess } from "@/lib/sweetalert";

type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED";

type OrderRow = {
  orderId: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: string;
  paymentMethod: string | null;
  subtotalMinor: number;
  discountMinor: number;
  shippingChargeMinor: number;
  taxMinor: number;
  totalMinor: number;
  couponCodes: string[];
  currency: string;
  shippingAddress: Record<string, unknown> | null;
  confirmedAt?: string | null;
  createdAt: string;
  customer: {
    name: string;
    email: string | null;
    phone: string | null;
  } | null;
  payment: {
    provider: string;
    status: string;
    transactionId: string | null;
    amountMinor: number;
    paidAt: string | null;
  } | null;
  items: {
    productName: string;
    sku: string | null;
    quantity: number;
    unitPriceMinor: number;
    discountMinor: number;
    couponDiscounts: { code?: string; discountMinor?: number }[];
    lineTotalMinor: number;
  }[];
};

type OrderSummary = {
  total: number;
  pending: number;
  confirmed: number;
  processing: number;
  shipped: number;
  delivered: number;
  cancelled: number;
};

type OrdersResponse = {
  success: boolean;
  message?: string;
  data: OrderRow[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: OrderSummary;
};

const emptySummary: OrderSummary = {
  total: 0,
  pending: 0,
  confirmed: 0,
  processing: 0,
  shipped: 0,
  delivered: 0,
  cancelled: 0,
};

const currencyFormatter = new Intl.NumberFormat("en-BD", {
  style: "currency",
  currency: "BDT",
  maximumFractionDigits: 2,
});

function formatPrice(amountMinor: number) {
  return currencyFormatter.format(amountMinor / 100);
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-BD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function statusClass(status: string) {
  switch (status) {
    case "DELIVERED":
    case "PAID":
      return "bg-emerald-500/15 text-emerald-500 border border-emerald-500/25";
    case "CONFIRMED":
    case "PROCESSING":
      return "bg-primary/15 text-primary border border-primary/25";
    case "SHIPPED":
      return "bg-sky-500/15 text-sky-400 border border-sky-500/25";
    case "CANCELLED":
    case "FAILED":
      return "bg-red-500/15 text-red-500 border border-red-500/25";
    case "PENDING":
    default:
      return "bg-secondary/15 text-secondary border border-secondary/30";
  }
}

export default function AdminOrdersBoard({
  view,
}: {
  view: "UNCONFIRMED" | "CONFIRMED" | "ALL";
}) {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [summary, setSummary] = useState<OrderSummary>(emptySummary);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const [shipOrder, setShipOrder] = useState<OrderRow | null>(null);
  const [courierName, setCourierName] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");

  const loadOrders = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");

      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "20",
        });

        if (view !== "ALL") {
          params.set("view", view);
        }
        if (stageFilter) {
          params.set("status", stageFilter);
        }
        if (search) params.set("search", search);
        if (paymentMethod) params.set("paymentMethod", paymentMethod);

        const response = await fetch(`/api/admin/orders?${params.toString()}`, {
          method: "GET",
          cache: "no-store",
        });
        const result = (await response.json().catch(() => null)) as OrdersResponse | null;

        if (!response.ok || !result?.success) {
          throw new Error(result?.message || "Orders could not be loaded.");
        }

        setOrders(Array.isArray(result.data) ? result.data : []);
        setSummary(result.summary ?? emptySummary);
        setTotal(result.pagination?.total ?? 0);
        setTotalPages(result.pagination?.totalPages ?? 0);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load orders.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [page, view, stageFilter, search, paymentMethod],
  );

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  async function transitionOrder(
    order: OrderRow,
    payload: {
      status: OrderStatus;
      courierName?: string;
      trackingNumber?: string | null;
      trackingUrl?: string | null;
    },
    successTitle: string,
  ) {
    if (payload.status === "CANCELLED") {
      const confirmed = await showConfirm({
        title: `Cancel order ${order.orderNumber}?`,
        text: "Reserved stock and any applied coupon will be released back to the store.",
        confirmButtonText: "Yes, cancel order",
        cancelButtonText: "Keep order",
        icon: "warning",
      });
      if (!confirmed) return;
    }

    setBusyOrderId(order.orderId);
    try {
      const response = await fetch(
        `/api/admin/orders/${encodeURIComponent(order.orderId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Order update failed.");
      }

      await showSuccess({
        title: successTitle,
        text: `${order.orderNumber} updated to ${payload.status}.`,
      });
      await loadOrders(true);
    } catch (err) {
      await showErrorToast({
        title: "Order update failed",
        text: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setBusyOrderId(null);
    }
  }

  async function handleShipSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!shipOrder) return;
    const targetOrder = shipOrder;
    setShipOrder(null);
    await transitionOrder(
      targetOrder,
      {
        status: "SHIPPED",
        courierName: courierName.trim(),
        trackingNumber: trackingNumber.trim() || null,
        trackingUrl: trackingUrl.trim() || null,
      },
      "Order Marked Shipped",
    );
    setCourierName("");
    setTrackingNumber("");
    setTrackingUrl("");
  }

  const pageTitle =
    view === "UNCONFIRMED"
      ? "New / Unconfirmed Orders"
      : view === "CONFIRMED"
        ? "Confirmed Orders"
        : "All Orders";

  const pageSubtitle =
    view === "UNCONFIRMED"
      ? "Review incoming PENDING orders (today's and earlier) and confirm or cancel them."
      : view === "CONFIRMED"
        ? "Advance confirmed orders step-by-step through Processing, Shipped, and Delivered."
        : "Unified overview across all order statuses.";

  const confirmedStageTabs = [
    { key: "", label: "All Confirmed", count: summary.confirmed + summary.processing + summary.shipped + summary.delivered + summary.cancelled },
    { key: "CONFIRMED", label: "Confirmed", count: summary.confirmed },
    { key: "PROCESSING", label: "Processing", count: summary.processing },
    { key: "SHIPPED", label: "Shipped", count: summary.shipped },
    { key: "DELIVERED", label: "Delivered", count: summary.delivered },
    { key: "CANCELLED", label: "Cancelled", count: summary.cancelled },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Order Management</p>
          <h1 className="mt-0.5 text-xl font-bold tracking-tight">{pageTitle}</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">{pageSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {view !== "UNCONFIRMED" && (
            <Link
              href="/admin/orders/unconfirmed"
              className="inline-flex items-center gap-1.5 rounded-xl border border-secondary/35 bg-secondary/10 px-3.5 py-2 text-xs font-semibold text-secondary transition hover:bg-secondary/20"
            >
              <Clock3 size={14} />
              Unconfirmed ({summary.pending})
            </Link>
          )}
          {view !== "CONFIRMED" && (
            <Link
              href="/admin/orders/confirmed"
              className="inline-flex items-center gap-1.5 rounded-xl border border-primary/35 bg-primary/10 px-3.5 py-2 text-xs font-semibold text-primary transition hover:bg-primary/20"
            >
              <CheckCircle2 size={14} />
              Confirmed Orders
            </Link>
          )}
          <button
            type="button"
            onClick={() => void loadOrders(true)}
            disabled={loading || refreshing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3.5 py-2 text-xs font-medium transition hover:bg-muted disabled:opacity-50"
          >

            Refresh
          </button>
        </div>
      </div>

      {view === "CONFIRMED" && (
        <div className="flex flex-wrap gap-2">
          {confirmedStageTabs.map((tab) => {
            const active = stageFilter === tab.key;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => {
                  setStageFilter(tab.key);
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-primary text-white shadow-sm"
                    : "glass-card text-foreground/85 hover:text-primary"
                }`}
              >
                <span>{tab.label}</span>
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${active ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"}`}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <section className="glass-card overflow-hidden rounded-2xl">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSearch(searchInput.trim());
              setPage(1);
            }}
            className="flex flex-1 gap-2"
          >
            <div className="relative flex-1 max-w-sm">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search order #, name, email, phone..."
                className="h-9 w-full rounded-xl border border-border bg-background pl-8 pr-3 text-xs outline-none focus:border-primary"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white transition hover:opacity-90"
            >
              Search
            </button>
          </form>

          <select
            value={paymentMethod}
            onChange={(e) => {
              setPaymentMethod(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by payment method"
            className="h-9 rounded-xl border border-border bg-background px-3 text-xs outline-none focus:border-primary"
          >
            <option value="">All payments</option>
            <option value="COD">Cash on Delivery</option>
            <option value="SSLCOMMERZ">SSLCommerz</option>
            <option value="BKASH">bKash</option>
            <option value="NAGAD">Nagad</option>
            <option value="ROCKET">Rocket</option>
          </select>
        </div>

        {error && (
          <div role="alert" className="m-4 rounded-xl border border-red-500/25 bg-red-500/10 p-3 text-xs text-red-500">
            {error}
          </div>
        )}

        {loading && orders.length === 0 ? (
          <ArrivalCards layout="compact-rows" count={5} />
        ) : orders.length === 0 ? (
          <div className="flex min-h-56 flex-col items-center justify-center p-8 text-center">
            <ShoppingBag size={28} className="text-muted-foreground" />
            <p className="mt-3 text-sm font-semibold text-foreground">
              {view === "UNCONFIRMED" ? "No unconfirmed orders waiting" : "No orders found"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {view === "UNCONFIRMED"
                ? "All incoming orders have been reviewed."
                : "Try adjusting your stage tab or search query."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-xs">
                <thead className="bg-muted/50 text-[11px] text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Order</th>
                    <th className="px-4 py-3 font-semibold">Customer</th>
                    <th className="px-4 py-3 font-semibold">Items</th>
                    <th className="px-4 py-3 font-semibold">Payment</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Total</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {orders.map((order) => {
                    const busy = busyOrderId === order.orderId;
                    const itemCount = order.items.reduce((sum, i) => sum + i.quantity, 0);

                    return (
                      <tr key={order.orderId} className="transition hover:bg-muted/25">
                        <td className="px-4 py-3">
                          <Link
                            href={`/admin/orders/${encodeURIComponent(order.orderId)}`}
                            className="font-semibold text-primary hover:underline"
                          >
                            {order.orderNumber}
                          </Link>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {formatDate(order.createdAt)}
                          </p>
                        </td>

                        <td className="px-4 py-3">
                          <p className="font-medium text-foreground">
                            {order.customer?.name ?? "Customer"}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {order.customer?.phone ?? "—"}
                          </p>
                          {typeof order.shippingAddress?.fullName === "string" && <p className="mt-1 text-[10px] text-muted-foreground">Delivery to: {order.shippingAddress.fullName}</p>}
                          {typeof order.shippingAddress?.phone === "string" && <p className="text-[10px] text-muted-foreground">Delivery phone: {order.shippingAddress.phone}</p>}
                          {order.customer?.email && <p className="mt-0.5 break-all text-[10px] text-muted-foreground">{order.customer.email}</p>}
                          {order.shippingAddress && <p className="mt-1 max-w-64 break-words text-[10px] leading-4 text-muted-foreground">
                            {[order.shippingAddress.addressLine1, order.shippingAddress.addressLine2, order.shippingAddress.area, order.shippingAddress.city, `Division: ${String(order.shippingAddress.division ?? order.shippingAddress.district ?? "—")}`].filter(Boolean).join(", ")}
                          </p>}
                        </td>

                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 text-foreground">
                            <Package size={12} className="text-muted-foreground" />
                            {itemCount} {itemCount === 1 ? "item" : "items"}
                          </span>
                          <div className="mt-1 max-w-56 space-y-0.5 text-[10px] leading-4 text-muted-foreground">
                            {order.items.map((item, index) => <div key={`${item.productName}-${index}`} className="break-words">
                              <p>{item.productName} × {item.quantity} · {formatPrice(item.unitPriceMinor)} each · {formatPrice(item.lineTotalMinor)} line total</p>
                              {item.discountMinor > 0 && <p className="text-emerald-700">Discount −{formatPrice(item.discountMinor)}{item.couponDiscounts.length ? ` (${item.couponDiscounts.map((discount) => discount.code).filter(Boolean).join(", ")})` : ""}</p>}
                            </div>)}
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <p className="font-medium text-foreground">
                            {order.paymentMethod ?? "COD"}
                          </p>
                          <span className={`mt-0.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusClass(order.paymentStatus)}`}>
                            {order.paymentStatus}
                          </span>
                          {order.couponCodes.length > 0 && <p className="mt-1 max-w-40 break-words text-[10px] text-emerald-700">Coupon: {order.couponCodes.join(", ")}</p>}
                        </td>

                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusClass(order.status)}`}>
                            {order.status}
                          </span>
                        </td>

                        <td className="px-4 py-3 text-foreground">
                          <p className="font-semibold tabular-nums">{formatPrice(order.totalMinor)}</p>
                          <div className="mt-1 space-y-0.5 text-[10px] leading-4 text-muted-foreground">
                            <p>Subtotal {formatPrice(order.subtotalMinor)}</p>
                            <p>Discount −{formatPrice(order.discountMinor)}</p>
                            <p>Delivery {formatPrice(order.shippingChargeMinor)} · Tax {formatPrice(order.taxMinor)}</p>
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            {order.status === "PENDING" && (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void transitionOrder(
                                      order,
                                      { status: "CONFIRMED" },
                                      "Order Confirmed",
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                                >
                                  <CheckCircle2 size={12} />
                                  Confirm Order
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void transitionOrder(
                                      order,
                                      { status: "CANCELLED" },
                                      "Order Cancelled",
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg border border-red-500/35 px-2.5 py-1.5 text-[11px] font-semibold text-red-500 transition hover:bg-red-500/10 disabled:opacity-50"
                                >
                                  <XCircle size={12} />
                                  Cancel
                                </button>
                              </>
                            )}

                            {order.status === "CONFIRMED" && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void transitionOrder(
                                    order,
                                    { status: "PROCESSING" },
                                    "Moved to Processing",
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                              >
                                Mark Processing
                              </button>
                            )}

                            {order.status === "PROCESSING" && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setShipOrder(order);
                                  setCourierName("");
                                  setTrackingNumber("");
                                  setTrackingUrl("");
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-secondary px-2.5 py-1.5 text-[11px] font-semibold text-secondary-foreground transition hover:opacity-90 disabled:opacity-50"
                              >
                                <Truck size={12} />
                                Mark Shipped
                              </button>
                            )}

                            {order.status === "SHIPPED" && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void transitionOrder(
                                    order,
                                    { status: "DELIVERED" },
                                    "Order Delivered",
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                              >
                                Mark Delivered
                              </button>
                            )}

                            <Link
                              href={`/admin/orders/${encodeURIComponent(order.orderId)}`}
                              aria-label={`Inspect order ${order.orderNumber}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-semibold text-foreground transition hover:bg-muted"
                            >
                              <Eye size={12} />
                              View
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
              <span>
                Showing {orders.length} of {total} orders
              </span>
              {totalPages > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-border p-1.5 disabled:opacity-40"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <span>
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="rounded-lg border border-border p-1.5 disabled:opacity-40"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {shipOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="glass-card w-full max-w-md rounded-2xl p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
                  Dispatch Shipment
                </p>
                <h3 className="mt-0.5 text-sm font-bold text-foreground">
                  {shipOrder.orderNumber}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShipOrder(null)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleShipSubmit} className="mt-4 space-y-3 text-xs">
              <label className="block">
                <span className="font-medium text-foreground">Courier Name *</span>
                <input
                  required
                  minLength={1}
                  maxLength={100}
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                  placeholder="e.g. Pathao, Steadfast, RedX"
                  className="mt-1 h-9 w-full rounded-xl border border-border bg-background px-3 text-xs outline-none focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="font-medium text-foreground">Tracking Number (optional)</span>
                <input
                  maxLength={100}
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="Tracking ID"
                  className="mt-1 h-9 w-full rounded-xl border border-border bg-background px-3 text-xs outline-none focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="font-medium text-foreground">Tracking URL (optional, HTTPS)</span>
                <input
                  type="url"
                  value={trackingUrl}
                  onChange={(e) => setTrackingUrl(e.target.value)}
                  placeholder="https://..."
                  className="mt-1 h-9 w-full rounded-xl border border-border bg-background px-3 text-xs outline-none focus:border-primary"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShipOrder(null)}
                  className="rounded-xl border border-border px-3.5 py-2 font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-secondary px-4 py-2 font-semibold text-secondary-foreground"
                >
                  <Truck size={13} />
                  Confirm Shipment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
