"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { showError } from "@/lib/sweetalert";
import ArrivalCards from "@/components/shared/arrival-cards";

type Coupon = {
  _id: string;
  code: string;
  description?: string | null;
  scope: "GLOBAL" | "CATEGORY" | "PRODUCT";
  categoryId?: string | null;
  productIds?: string[];
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: number;
  minimumOrderMinor: number;
  maximumDiscountMinor?: number | null;
  usageLimit?: number | null;
  usedCount: number;
  perUserLimit: number;
  startsAt: string;
  expiresAt: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
};

type Usage = {
  orderId: string | null;
  orderNumber: string | null;
  couponCode: string;
  discountMinor: number;
  orderTotalMinor: number | null;
  usedAt: string | null;
  customer: { name: string; email: string | null } | null;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

type UsageReport = {
  coupon: {
    id: string;
    code: string;
    usedCount: number;
    usageLimit: number | null;
    isActive: boolean;
  };
  summary: {
    totalUses: number;
    totalDiscountMinor: number;
    remainingUses: number | null;
  };
  data: Usage[];
  pagination: Pagination;
};

const currency = new Intl.NumberFormat("en-BD", {
  style: "currency",
  currency: "BDT",
  maximumFractionDigits: 2,
});

function money(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—";
  return currency.format(value / 100);
}

function formatDate(value?: string | null, withTime = false) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-BD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

function getStatus(coupon: Coupon) {
  if (!coupon.isActive) return "Inactive";

  const now = Date.now();
  if (now < new Date(coupon.startsAt).getTime()) return "Scheduled";
  if (now >= new Date(coupon.expiresAt).getTime()) return "Expired";

  if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) {
    return "Limit reached";
  }

  return "Active";
}

const cardClass = "rounded-2xl border border-border bg-card p-5";
const labelClass = "text-xs font-medium uppercase tracking-wide text-muted-foreground";
const valueClass = "mt-1.5 break-words text-sm font-semibold text-foreground";

export default function CouponDetailPage() {
  const params = useParams<{ couponId: string }>();
  const couponId = params.couponId;

  const [coupon, setCoupon] = useState<Coupon | null>(null);
  const [report, setReport] = useState<UsageReport | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [usageLoading, setUsageLoading] = useState(true);
  const [error, setError] = useState("");

  const loadCoupon = useCallback(async () => {
    const response = await fetch(
      `/api/admin/coupons/${encodeURIComponent(couponId)}`,
      { cache: "no-store" }
    );
    const result = await response.json();

    if (!response.ok || !result.success || !result.data) {
      throw new Error(result.message || "Unable to load coupon details.");
    }

    setCoupon(result.data);
  }, [couponId]);

  const loadUsage = useCallback(async () => {
    setUsageLoading(true);

    try {
      const response = await fetch(
        `/api/admin/coupons/${encodeURIComponent(couponId)}/usage?page=${page}&limit=20`,
        { cache: "no-store" }
      );
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load usage history.");
      }

      setReport(result as UsageReport);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to load usage history.";
      showError({ title: "Usage history unavailable", text: message });
    } finally {
      setUsageLoading(false);
    }
  }, [couponId, page]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const response = await fetch(
          `/api/admin/coupons/${encodeURIComponent(couponId)}`,
          { cache: "no-store" }
        );
        const result = await response.json();

        if (!response.ok || !result.success || !result.data) {
          throw new Error(result.message || "Unable to load coupon details.");
        }

        if (!cancelled) setCoupon(result.data);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to load coupon details.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [couponId]);

  useEffect(() => {
    void loadUsage();
  }, [loadUsage]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">

      </div>
    );
  }

  if (error || !coupon) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-center">
        <p className="text-sm text-destructive">{error || "Coupon not found."}</p>
        <Link href="/admin/coupons" className="mt-4 inline-flex text-sm font-semibold text-primary hover:underline">
          Back to coupons
        </Link>
      </div>
    );
  }

  const status = getStatus(coupon);
  const discount = coupon.discountType === "PERCENTAGE"
    ? `${coupon.discountValue}%`
    : money(coupon.discountValue);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <Link href="/admin/coupons" className="text-sm font-medium text-muted-foreground hover:text-primary">
            ← Back to coupons
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h2 className="break-all text-2xl font-bold text-foreground">{coupon.code}</h2>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
              status === "Active"
                ? "bg-primary/10 text-primary"
                : status === "Limit reached"
                  ? "bg-amber-500/10 text-amber-700"
                  : "bg-muted text-muted-foreground"
            }`}>
              {status}
            </span>
          </div>
          {coupon.description && (
            <p className="mt-1 text-sm text-muted-foreground">{coupon.description}</p>
          )}
        </div>

        <Link
          href={`/admin/coupons/${encodeURIComponent(coupon._id)}/edit`}
          className="inline-flex items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
        >
          Edit coupon
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className={cardClass}>
          <p className={labelClass}>Total uses</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
            {report?.summary.totalUses ?? coupon.usedCount}
          </p>
        </div>
        <div className={cardClass}>
          <p className={labelClass}>Total discount given</p>
          <p className="mt-2 text-2xl font-bold text-foreground">
            {money(report?.summary.totalDiscountMinor ?? 0)}
          </p>
        </div>
        <div className={cardClass}>
          <p className={labelClass}>Remaining uses</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
            {report?.summary.remainingUses == null
              ? coupon.usageLimit == null ? "Unlimited" : "—"
              : report.summary.remainingUses}
          </p>
        </div>
        <div className={cardClass}>
          <p className={labelClass}>Per customer limit</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
            {coupon.perUserLimit}
          </p>
        </div>
      </div>

      <section className={cardClass}>
        <h3 className="text-base font-semibold text-foreground">Coupon configuration</h3>
        <div className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <p className={labelClass}>Discount</p>
            <p className={valueClass}>{discount} {coupon.discountType === "PERCENTAGE" ? "off" : "fixed discount"}</p>
          </div>
          <div>
            <p className={labelClass}>Scope</p>
            <p className={valueClass}>{coupon.scope}</p>
          </div>
          <div>
            <p className={labelClass}>Minimum order</p>
            <p className={valueClass}>{money(coupon.minimumOrderMinor)}</p>
          </div>
          <div>
            <p className={labelClass}>Maximum discount</p>
            <p className={valueClass}>
              {coupon.discountType === "PERCENTAGE"
                ? coupon.maximumDiscountMinor == null ? "No limit" : money(coupon.maximumDiscountMinor)
                : "Not applicable"}
            </p>
          </div>
          <div>
            <p className={labelClass}>Global usage limit</p>
            <p className={valueClass}>{coupon.usageLimit ?? "Unlimited"}</p>
          </div>
          <div>
            <p className={labelClass}>Used count</p>
            <p className={valueClass}>{coupon.usedCount}</p>
          </div>
          <div>
            <p className={labelClass}>Starts at</p>
            <p className={valueClass}>{formatDate(coupon.startsAt, true)}</p>
          </div>
          <div>
            <p className={labelClass}>Expires at</p>
            <p className={valueClass}>{formatDate(coupon.expiresAt, true)}</p>
          </div>
          <div>
            <p className={labelClass}>Created at</p>
            <p className={valueClass}>{formatDate(coupon.createdAt, true)}</p>
          </div>
          {coupon.scope === "CATEGORY" && (
            <div className="sm:col-span-2 lg:col-span-3">
              <p className={labelClass}>Category ID</p>
              <p className={valueClass}>{coupon.categoryId || "—"}</p>
            </div>
          )}
          {coupon.scope === "PRODUCT" && (
            <div className="sm:col-span-2 lg:col-span-3">
              <p className={labelClass}>Applicable product IDs ({coupon.productIds?.length ?? 0})</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {(coupon.productIds ?? []).map((id) => (
                  <span key={id} className="rounded-lg bg-muted px-2.5 py-1.5 text-xs text-muted-foreground">
                    {id}
                  </span>
                ))}
                {!coupon.productIds?.length && <span className="text-sm text-muted-foreground">No products configured.</span>}
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-col gap-2 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-foreground">Coupon usage history</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Orders where customers successfully used this coupon.
            </p>
          </div>
          <span className="text-sm text-muted-foreground">
            {report?.pagination.total ?? 0} records
          </span>
        </div>

        {usageLoading && !report?.data.length ? (
          <ArrivalCards layout="compact-rows" count={3} className="p-4" />
        ) : !report?.data.length ? (
          <div className="p-10 text-center">
            <p className="font-medium text-foreground">No usage yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Usage records will appear here after customers place orders with this coupon.</p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Order</th>
                    <th className="px-5 py-3 font-semibold">Customer</th>
                    <th className="px-5 py-3 font-semibold">Discount</th>
                    <th className="px-5 py-3 font-semibold">Order total</th>
                    <th className="px-5 py-3 font-semibold">Used at</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {report.data.map((item, index) => (
                    <tr key={`${item.orderId ?? "usage"}-${index}`} className="transition hover:bg-muted/30">
                      <td className="px-5 py-4 font-semibold text-foreground">{item.orderNumber || "Order unavailable"}</td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-foreground">{item.customer?.name || "Customer unavailable"}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{item.customer?.email || "—"}</p>
                      </td>
                      <td className="px-5 py-4 font-semibold text-primary">{money(item.discountMinor)}</td>
                      <td className="px-5 py-4 text-foreground">{money(item.orderTotalMinor)}</td>
                      <td className="px-5 py-4 text-muted-foreground">{formatDate(item.usedAt, true)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-border md:hidden">
              {report.data.map((item, index) => (
                <div key={`${item.orderId ?? "usage"}-${index}`} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-foreground">{item.orderNumber || "Order unavailable"}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{formatDate(item.usedAt, true)}</p>
                    </div>
                    <p className="font-semibold text-primary">{money(item.discountMinor)}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">{item.customer?.name || "Customer unavailable"}</p>
                    <p className="text-xs text-muted-foreground">{item.customer?.email || "—"}</p>
                  </div>
                  <p className="text-xs text-muted-foreground">Order total: {money(item.orderTotalMinor)}</p>
                </div>
              ))}
            </div>
          </>
        )}

        {report && report.pagination.totalPages > 1 && (
          <div className="flex flex-col gap-3 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Page {report.pagination.page} of {report.pagination.totalPages}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1 || usageLoading}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= report.pagination.totalPages || usageLoading}
                onClick={() => setPage((current) => current + 1)}
                className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
