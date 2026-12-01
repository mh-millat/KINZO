"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  Download,
  RefreshCw,
  TrendingUp,
  ShoppingBag,
  CreditCard,
  Wallet,
  Truck,
  Tag,
} from "lucide-react";

type ReportData = {
  range: { from: string; to: string };
  overview: {
    totalOrders: number;
    paidOrders: number;
    totalRevenueMinor: number;
    averageOrderValueMinor: number;
    totalDiscountMinor: number;
    shippingRevenueMinor: number;
  };
  statusBreakdown: {
    _id: string;
    count: number;
    totalMinor: number;
  }[];
  paymentBreakdown: {
    _id: { method: string; status: string };
    count: number;
    totalMinor: number;
  }[];
  dailyTrends: {
    _id: string;
    orders: number;
    revenueMinor: number;
  }[];
  topProducts: {
    _id: { productId: string | null; name: string };
    quantity: number;
    revenueMinor: number;
    orderCount: number;
  }[];
  codPending: {
    count: number;
    amountMinor: number;
  };
};

type ReportResponse = {
  success: boolean;
  message?: string;
  data?: ReportData;
};

type DateRange = "today" | "7d" | "30d" | "custom";

const currencyFormatter = new Intl.NumberFormat("en-BD", {
  style: "currency",
  currency: "BDT",
  maximumFractionDigits: 2,
});

function formatPrice(amountMinor: number) {
  return currencyFormatter.format((amountMinor || 0) / 100);
}

function formatNumber(value: number) {
  return (value || 0).toLocaleString("en-BD");
}

function formatShortDate(value: string) {
  const date = new Date(`${value}T00:00:00+06:00`);
  return new Intl.DateTimeFormat("en-BD", {
    day: "numeric",
    month: "short",
  }).format(date);
}

function statusClass(status: string) {
  switch (status) {
    case "PAID":
    case "DELIVERED":
      return "bg-emerald-500/10 text-emerald-600";
    case "FAILED":
    case "CANCELLED":
      return "bg-red-500/10 text-red-600";
    case "PENDING":
      return "bg-amber-500/10 text-amber-600";
    default:
      return "bg-primary/10 text-primary";
  }
}

function BreakdownRow({
  label,
  count,
  amount,
}: {
  label: string;
  count: number;
  amount: number;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-0">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{label}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {formatNumber(count)} orders
        </p>
      </div>
      <p className="shrink-0 text-sm font-semibold tabular-nums">
        {formatPrice(amount)}
      </p>
    </div>
  );
}

export default function AdminSalesReportsPage() {
  const [range, setRange] = useState<DateRange>("30d");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadReport = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const params = new URLSearchParams({ range });

      if (range === "custom") {
        if (!fromDate || !toDate) {
          throw new Error("Please select both start and end dates.");
        }
        if (fromDate > toDate) {
          throw new Error("End date cannot be earlier than start date.");
        }
        params.set("fromDate", fromDate);
        params.set("toDate", toDate);
      }

      const response = await fetch(
        `/api/admin/sales-reports?${params.toString()}`,
        { cache: "no-store" }
      );

      const result = (await response.json().catch(() => null)) as
        | ReportResponse
        | null;

      if (!response.ok || !result?.success || !result.data) {
        throw new Error(result?.message || "Unable to load sales reports.");
      }

      setReport(result.data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "We couldn't load reports right now. Please try again."
      );
      setReport(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [range, fromDate, toDate]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  function exportCsv() {
    if (range === "custom" && (!fromDate || !toDate || fromDate > toDate)) {
      setError("Please select a valid custom date range before exporting.");
      return;
    }

    const params = new URLSearchParams({ range });
    if (range === "custom") {
      params.set("fromDate", fromDate);
      params.set("toDate", toDate);
    }

    window.location.href =
      `/api/admin/sales-reports/export?${params.toString()}`;
  }

  const overview = report?.overview;
  const maxRevenue = Math.max(
    1,
    ...(report?.dailyTrends.map((item) => item.revenueMinor) ?? [])
  );

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Analytics</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            Sales Reports
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track revenue, orders, products and payment performance.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadReport(true)}
            disabled={loading || refreshing}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-50"
          >
            <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
            Refresh
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={loading || !report}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>
      </div>

      <section className="rounded-2xl border border-border bg-card p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-semibold">Report period</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Dates are calculated using Bangladesh time (UTC+6).
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              value={range}
              onChange={(event) => setRange(event.target.value as DateRange)}
              aria-label="Report date range"
              className="h-10 rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary"
            >
              <option value="today">Today</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="custom">Custom range</option>
            </select>

            {range === "custom" && (
              <>
                <label className="relative">
                  <span className="sr-only">Start date</span>
                  <CalendarDays
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  />
                  <input
                    type="date"
                    value={fromDate}
                    max={toDate || undefined}
                    onChange={(event) => setFromDate(event.target.value)}
                    aria-label="Report start date"
                    className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-2 text-sm outline-none focus:border-primary"
                  />
                </label>
                <label className="relative">
                  <span className="sr-only">End date</span>
                  <CalendarDays
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  />
                  <input
                    type="date"
                    value={toDate}
                    min={fromDate || undefined}
                    onChange={(event) => setToDate(event.target.value)}
                    aria-label="Report end date"
                    className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-2 text-sm outline-none focus:border-primary"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => void loadReport()}
                  disabled={!fromDate || !toDate || fromDate > toDate || loading}
                  className="h-10 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                >
                  Apply
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-600 sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={() => void loadReport(true)}
            className="shrink-0 font-semibold underline underline-offset-4"
          >
            Try again
          </button>
        </div>
      )}

      <section>
        <div className="mb-3">
          <h2 className="font-semibold">Sales overview</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Revenue includes paid, non-cancelled orders only.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[
            {
              label: "Total revenue",
              value: formatPrice(overview?.totalRevenueMinor ?? 0),
              icon: Wallet,
              note: "Paid orders",
            },
            {
              label: "Total orders",
              value: formatNumber(overview?.totalOrders ?? 0),
              icon: ShoppingBag,
              note: "All order statuses",
            },
            {
              label: "Paid orders",
              value: formatNumber(overview?.paidOrders ?? 0),
              icon: CreditCard,
              note: "Successfully paid",
            },
            {
              label: "Average order value",
              value: formatPrice(overview?.averageOrderValueMinor ?? 0),
              icon: TrendingUp,
              note: "Per paid order",
            },
            {
              label: "Total discounts",
              value: formatPrice(overview?.totalDiscountMinor ?? 0),
              icon: Tag,
              note: "Paid orders",
            },
            {
              label: "Shipping revenue",
              value: formatPrice(overview?.shippingRevenueMinor ?? 0),
              icon: Truck,
              note: "Paid orders",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="rounded-2xl border border-border bg-card p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm text-muted-foreground">{item.label}</p>
                    <p className="mt-2 text-xl font-bold tabular-nums">
                      {loading ? "—" : item.value}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.note}
                    </p>
                  </div>
                  <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
                    <Icon size={19} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div>
          <h2 className="font-semibold">Daily sales trend</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Paid revenue by day, shown in BDT.
          </p>
        </div>

        {loading ? (
          <div className="mt-6 h-40 animate-pulse rounded-xl bg-muted" />
        ) : report?.dailyTrends.length ? (
          <div className="mt-6 space-y-3">
            {report.dailyTrends.map((item) => (
              <div key={item._id} className="grid grid-cols-[76px_1fr_auto] items-center gap-3">
                <span className="text-xs text-muted-foreground">
                  {formatShortDate(item._id)}
                </span>
                <div className="h-3 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{
                      width: `${Math.max(1, (item.revenueMinor / maxRevenue) * 100)}%`,
                    }}
                  />
                </div>
                <span className="min-w-24 text-right text-xs font-semibold tabular-nums">
                  {formatPrice(item.revenueMinor)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-12 text-center text-sm text-muted-foreground">
            No paid sales found for this period.
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
          <h2 className="font-semibold">Top selling products</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Based on historical paid order items.
          </p>

          {loading ? (
            <div className="mt-4 h-36 animate-pulse rounded-xl bg-muted" />
          ) : report?.topProducts.length ? (
            <div className="mt-3">
              {report.topProducts.map((product, index) => (
                <div
                  key={`${product._id.productId ?? product._id.name}-${index}`}
                  className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-xs font-semibold">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {product._id.name || "Unnamed product"}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatNumber(product.quantity)} units · {formatNumber(product.orderCount)} orders
                      </p>
                    </div>
                  </div>
                  <p className="shrink-0 text-sm font-semibold tabular-nums">
                    {formatPrice(product.revenueMinor)}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No product sales found for this period.
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
          <h2 className="font-semibold">Order status breakdown</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Orders grouped by their current status.
          </p>

          {loading ? (
            <div className="mt-4 h-36 animate-pulse rounded-xl bg-muted" />
          ) : report?.statusBreakdown.length ? (
            <div className="mt-3">
              {report.statusBreakdown.map((item) => (
                <div key={item._id} className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-0">
                  <div className="flex items-center gap-2">
                    <span className={`rounded-lg px-2.5 py-1 text-xs font-medium ${statusClass(item._id)}`}>
                      {item._id}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatNumber(item.count)} orders
                    </span>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">
                    {formatPrice(item.totalMinor)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No orders found for this period.
            </p>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
          <h2 className="font-semibold">Payment breakdown</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Payment method and payment status.
          </p>

          {loading ? (
            <div className="mt-4 h-36 animate-pulse rounded-xl bg-muted" />
          ) : report?.paymentBreakdown.length ? (
            <div className="mt-3">
              {report.paymentBreakdown.map((item) => (
                <BreakdownRow
                  key={`${item._id.method}-${item._id.status}`}
                  label={`${item._id.method} · ${item._id.status}`}
                  count={item.count}
                  amount={item.totalMinor}
                />
              ))}
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No payment records found for this period.
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-amber-500/20 bg-card p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-amber-500/10 p-2.5 text-amber-600">
              <Wallet size={19} />
            </div>
            <div>
              <h2 className="font-semibold">Pending cash on delivery</h2>
              <p className="text-xs text-muted-foreground">
                COD orders not marked as paid.
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-muted/60 p-3">
              <p className="text-xs text-muted-foreground">Orders</p>
              <p className="mt-1 text-xl font-bold tabular-nums">
                {loading ? "—" : formatNumber(report?.codPending.count ?? 0)}
              </p>
            </div>
            <div className="rounded-xl bg-muted/60 p-3">
              <p className="text-xs text-muted-foreground">Uncollected amount</p>
              <p className="mt-1 text-lg font-bold tabular-nums">
                {loading ? "—" : formatPrice(report?.codPending.amountMinor ?? 0)}
              </p>
            </div>
          </div>

          <p className="mt-3 text-xs leading-5 text-muted-foreground">
            This amount is kept separate from paid revenue. It includes COD orders
            with pending payment status that have not been cancelled.
          </p>
        </section>
      </div>
    </div>
  );
}

