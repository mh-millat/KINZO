"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Eye,
  Package,
  RefreshCw,
  Search,
  ShoppingBag,
} from "lucide-react";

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
  totalMinor: number;
  currency: string;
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
  data: {
    data: OrderRow[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
    summary: OrderSummary;
  };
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
      return "bg-emerald-500/10 text-emerald-600";
    case "CONFIRMED":
    case "PROCESSING":
      return "bg-primary/10 text-primary";
    case "SHIPPED":
      return "bg-blue-500/10 text-blue-600";
    case "CANCELLED":
    case "FAILED":
      return "bg-red-500/10 text-red-600";
    case "PENDING":
      return "bg-amber-500/10 text-amber-600";
    case "PAID":
      return "bg-emerald-500/10 text-emerald-600";
    default:
      return "bg-muted text-muted-foreground";
  }
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [summary, setSummary] = useState<OrderSummary>(emptySummary);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadOrders = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "20",
      });

      if (search) params.set("search", search);
      if (status) params.set("status", status);
      if (paymentStatus) params.set("paymentStatus", paymentStatus);
      if (paymentMethod) params.set("paymentMethod", paymentMethod);
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);

      const response = await fetch(
        `/api/admin/orders?${params.toString()}`,
        { cache: "no-store" }
      );

      const result = (await response.json().catch(() => null)) as
        | OrdersResponse
        | null;

      if (!response.ok || !result?.success || !result.data) {
        throw new Error(result?.message || "Unable to load orders.");
      }

      setOrders(Array.isArray(result.data.data) ? result.data.data : []);
      setSummary(result.data.summary ?? emptySummary);
      setTotal(result.data.pagination?.total ?? 0);
      setTotalPages(result.data.pagination?.totalPages ?? 0);
    } catch {
      setError("We couldn't load orders right now. Please try again.");
      setOrders([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page, search, status, paymentStatus, paymentMethod, fromDate, toDate]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  function applySearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  function updateFilter(
    setter: (value: string) => void,
    value: string
  ) {
    setter(value);
    setPage(1);
  }

  function clearFilters() {
    setSearchInput("");
    setSearch("");
    setStatus("");
    setPaymentStatus("");
    setPaymentMethod("");
    setFromDate("");
    setToDate("");
    setPage(1);
  }

  const hasFilters = Boolean(
    search || status || paymentStatus || paymentMethod || fromDate || toDate
  );

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Store Management</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Orders</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Review customer orders, payments and fulfillment progress.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadOrders(true)}
          disabled={loading || refreshing}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={refreshing ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {[
          { label: "Total orders", value: summary.total },
          { label: "Pending", value: summary.pending },
          { label: "Processing", value: summary.processing },
          { label: "Shipped", value: summary.shipped },
          { label: "Confirmed", value: summary.confirmed },
          { label: "Delivered", value: summary.delivered },
          { label: "Cancelled", value: summary.cancelled },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-border bg-card p-4"
          >
            <p className="text-sm text-muted-foreground">{item.label}</p>
            <p className="mt-2 text-2xl font-bold tabular-nums">
              {loading ? "—" : item.value.toLocaleString("en-BD")}
            </p>
          </div>
        ))}
      </div>

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="space-y-4 border-b border-border p-4">
          <div>
            <h2 className="font-semibold">All orders</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Search and filter orders across your store.
            </p>
          </div>

          <form
            onSubmit={applySearch}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search
                size={17}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Order number, customer, phone or email..."
                aria-label="Search orders"
                maxLength={100}
                className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              <Search size={15} />
              Search
            </button>
          </form>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <select
              value={status}
              onChange={(event) => updateFilter(setStatus, event.target.value)}
              aria-label="Filter by order status"
              className="h-10 rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary"
            >
              <option value="">All order statuses</option>
              <option value="PENDING">Pending</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="PROCESSING">Processing</option>
              <option value="SHIPPED">Shipped</option>
              <option value="DELIVERED">Delivered</option>
              <option value="CANCELLED">Cancelled</option>
            </select>

            <select
              value={paymentStatus}
              onChange={(event) =>
                updateFilter(setPaymentStatus, event.target.value)
              }
              aria-label="Filter by payment status"
              className="h-10 rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary"
            >
              <option value="">All payment statuses</option>
              <option value="PENDING">Pending</option>
              <option value="PAID">Paid</option>
              <option value="FAILED">Failed</option>
            </select>

            <select
              value={paymentMethod}
              onChange={(event) =>
                updateFilter(setPaymentMethod, event.target.value)
              }
              aria-label="Filter by payment method"
              className="h-10 rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary"
            >
              <option value="">All payment methods</option>
              <option value="COD">Cash on delivery</option>
              <option value="BKASH">bKash</option>
              <option value="NAGAD">Nagad</option>
              <option value="ROCKET">Rocket</option>
            </select>

            <label className="relative">
              <span className="sr-only">From date</span>
              <CalendarDays
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="date"
                value={fromDate}
                max={toDate || undefined}
                onChange={(event) =>
                  updateFilter(setFromDate, event.target.value)
                }
                aria-label="Orders from date"
                className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-2 text-sm outline-none focus:border-primary"
              />
            </label>

            <label className="relative">
              <span className="sr-only">To date</span>
              <CalendarDays
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(event) =>
                  updateFilter(setToDate, event.target.value)
                }
                aria-label="Orders to date"
                className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-2 text-sm outline-none focus:border-primary"
              />
            </label>
          </div>

          {hasFilters && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-lg px-3 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
              >
                Clear all filters
              </button>
            </div>
          )}
        </div>

        {error ? (
          <div
            role="alert"
            className="m-4 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-600"
          >
            <p>{error}</p>
            <button
              type="button"
              onClick={() => void loadOrders()}
              className="mt-2 font-semibold underline underline-offset-2"
            >
              Try again
            </button>
          </div>
        ) : loading ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3 p-8 text-center">
            <RefreshCw size={24} className="animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Loading orders...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center p-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
              <ShoppingBag size={26} className="text-muted-foreground" />
            </div>
            <h3 className="mt-4 font-semibold">
              {total === 0 && !hasFilters ? "No orders yet" : "No matching orders"}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              {total === 0 && !hasFilters
                ? "Customer orders will appear here when they place an order."
                : "Try changing your search or filters to find the order."}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 rounded-lg px-3 py-2 text-sm font-semibold text-primary hover:bg-primary/10"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Order</th>
                    <th className="px-4 py-3 font-semibold">Customer</th>
                    <th className="px-4 py-3 font-semibold">Items</th>
                    <th className="px-4 py-3 font-semibold">Total</th>
                    <th className="px-4 py-3 font-semibold">Payment</th>
                    <th className="px-4 py-3 font-semibold">Order status</th>
                    <th className="px-4 py-3 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {orders.map((order) => (
                    <tr
                      key={order.orderId}
                      className="transition-colors hover:bg-muted/30"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold">{order.orderNumber}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {formatDate(order.createdAt)}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <p className="max-w-[180px] truncate font-medium">
                          {order.customer?.name || "Unknown customer"}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {order.customer?.phone || order.customer?.email || "—"}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <p className="font-medium tabular-nums">
                          {order.items.reduce(
                            (sum, item) => sum + item.quantity,
                            0
                          )}{" "}
                          units
                        </p>
                        <p className="mt-1 max-w-[190px] truncate text-xs text-muted-foreground">
                          {order.items.length === 1
                            ? order.items[0].productName
                            : `${order.items.length} different products`}
                        </p>
                      </td>

                      <td className="px-4 py-4 font-semibold tabular-nums">
                        {formatPrice(order.totalMinor)}
                      </td>

                      <td className="px-4 py-4">
                        <p className="font-medium">
                          {order.paymentMethod || "—"}
                        </p>
                        <span
                          className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${statusClass(order.paymentStatus)}`}
                        >
                          {order.paymentStatus}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(order.status)}`}
                        >
                          {order.status}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <Link
                          href={`/admin/orders/${encodeURIComponent(order.orderId)}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold transition-colors hover:bg-muted"
                        >
                          <Eye size={14} />
                          Details
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <p className="text-xs text-muted-foreground">
                Showing{" "}
                {total === 0 ? 0 : (page - 1) * 20 + 1}–
                {Math.min(page * 20, total)} of {total.toLocaleString("en-BD")} orders
              </p>

              <div className="flex items-center justify-between gap-2 sm:justify-end">
                <span className="text-xs text-muted-foreground">
                  Page {page} of {Math.max(totalPages, 1)}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={page <= 1 || loading}
                  aria-label="Previous page"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={17} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPage((current) => Math.min(totalPages, current + 1))
                  }
                  disabled={page >= totalPages || loading}
                  aria-label="Next page"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
