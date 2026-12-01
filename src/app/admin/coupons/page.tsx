"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { showConfirm, showError, showSuccess } from "@/lib/sweetalert";

type Coupon = {
  _id: string;
  code: string;
  description?: string | null;
  scope: "GLOBAL" | "CATEGORY" | "PRODUCT";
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
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

type CouponStatus = "ACTIVE" | "INACTIVE" | "SCHEDULED" | "EXPIRED" | "LIMIT_REACHED";

const currency = new Intl.NumberFormat("en-BD", {
  style: "currency",
  currency: "BDT",
  maximumFractionDigits: 2,
});

function money(minor: number) {
  return currency.format(minor / 100);
}

function getCouponStatus(coupon: Coupon): CouponStatus {
  if (!coupon.isActive) return "INACTIVE";

  const now = Date.now();
  const start = new Date(coupon.startsAt).getTime();
  const end = new Date(coupon.expiresAt).getTime();

  if (now < start) return "SCHEDULED";
  if (now >= end) return "EXPIRED";

  if (
    coupon.usageLimit != null &&
    coupon.usedCount >= coupon.usageLimit
  ) {
    return "LIMIT_REACHED";
  }

  return "ACTIVE";
}

const statusStyles: Record<CouponStatus, string> = {
  ACTIVE: "bg-primary/10 text-primary",
  INACTIVE: "bg-muted text-muted-foreground",
  SCHEDULED: "bg-blue-500/10 text-blue-600",
  EXPIRED: "bg-destructive/10 text-destructive",
  LIMIT_REACHED: "bg-amber-500/10 text-amber-700",
};

const statusLabels: Record<CouponStatus, string> = {
  ACTIVE: "Active",
  INACTIVE: "Inactive",
  SCHEDULED: "Scheduled",
  EXPIRED: "Expired",
  LIMIT_REACHED: "Limit reached",
};

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-BD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 50,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [actionId, setActionId] = useState<string | null>(null);

  const loadCoupons = useCallback(async (page = 1) => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "50",
        search: search.trim(),
        status: statusFilter,
      });
      const response = await fetch(`/api/admin/coupons?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
      });

      const payload = await response.json().catch(() => null);

      if (!response.ok || !payload?.success) {
        throw new Error(payload?.message || "Coupons could not be loaded.");
      }

      setCoupons(Array.isArray(payload.data) ? payload.data : []);
      setPagination(payload.pagination ?? {
        page,
        limit: 50,
        total: 0,
        totalPages: 0,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadCoupons(1);
    }, 350);

    return () => clearTimeout(timer);
  }, [loadCoupons]);

  const filteredCoupons = coupons;
  const counts = useMemo(() => ({
    total: pagination.total,
    active: coupons.filter((item) => getCouponStatus(item) === "ACTIVE").length,
    inactive: coupons.filter((item) => getCouponStatus(item) === "INACTIVE").length,
    expired: coupons.filter((item) => getCouponStatus(item) === "EXPIRED").length,
  }), [coupons, pagination.total]);

  async function toggleStatus(coupon: Coupon) {
    const nextStatus = !coupon.isActive;
    const action = nextStatus ? "activate" : "deactivate";

    if (!nextStatus) {
      const confirmed = await showConfirm({
        title: "Deactivate this coupon?",
        text: `Customers will no longer be able to use ${coupon.code}. Existing order history will remain unchanged.`,
        confirmButtonText: "Deactivate coupon",
        cancelButtonText: "Keep active",
      });

      if (!confirmed) return;
    }

    setActionId(coupon._id);

    try {
      const response = await fetch(`/api/admin/coupons/${coupon._id}`, {
        method: nextStatus ? "PATCH" : "DELETE",
        ...(nextStatus
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ isActive: true }),
            }
          : {}),
      });

      const payload = await response.json().catch(() => null);

      if (!response.ok || !payload?.success) {
        throw new Error(payload?.message || `Coupon could not be ${action}d.`);
      }

      await showSuccess({
        title: nextStatus ? "Coupon activated" : "Coupon deactivated",
        text: `${coupon.code} has been ${action}d successfully.`,
      });

      await loadCoupons(pagination.page);
    } catch (err) {
      await showError({
        title: "Coupon operation failed",
        text: err instanceof Error ? err.message : "Something went wrong.",
      });
    } finally {
      setActionId(null);
    }
  }

  const buttonClass =
    "inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";

  const inputClass =
    "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Store management</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            Coupons & Offers
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create and manage discounts, coupon limits and promotional offers.
          </p>
        </div>

        <Link
          href="/admin/coupons/new"
          className={`${buttonClass} bg-primary text-primary-foreground hover:opacity-90`}
        >
          <span className="mr-2 text-lg leading-none">+</span>
          Create coupon
        </Link>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
          <button
            type="button"
            onClick={() => void loadCoupons(pagination.page)}
            className="ml-3 font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Total coupons", value: counts.total },
          { label: "Active on current page", value: counts.active },
          { label: "Inactive on current page", value: counts.inactive },
          { label: "Expired on current page", value: counts.expired },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <p className="text-xs text-muted-foreground sm:text-sm">{item.label}</p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-foreground">All coupons</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Review coupon performance and manage availability.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadCoupons(pagination.page)}
            disabled={loading}
            className={`${buttonClass} border border-border bg-background text-foreground hover:bg-muted`}
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search coupon code or description..."
            aria-label="Search coupons"
            className={`${inputClass} lg:max-w-sm`}
          />

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter coupons by status"
            className={`${inputClass} lg:max-w-xs`}
          >
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="EXPIRED">Expired</option>
            <option value="LIMIT_REACHED">Limit reached</option>
          </select>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-muted-foreground">
            Loading coupons...
          </div>
        ) : filteredCoupons.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-medium text-foreground">No coupons found</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {search || statusFilter !== "ALL"
                ? "Try changing your search or status filter."
                : "Create your first coupon to start offering discounts."}
            </p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Coupon</th>
                    <th className="px-5 py-3 font-semibold">Discount</th>
                    <th className="px-5 py-3 font-semibold">Scope</th>
                    <th className="px-5 py-3 font-semibold">Usage</th>
                    <th className="px-5 py-3 font-semibold">Validity</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredCoupons.map((coupon) => {
                    const status = getCouponStatus(coupon);

                    return (
                      <tr key={coupon._id} className="transition hover:bg-muted/20">
                        <td className="px-5 py-4">
                          <p className="font-bold tracking-wide text-foreground">{coupon.code}</p>
                          {coupon.description && (
                            <p className="mt-1 max-w-[180px] truncate text-xs text-muted-foreground">
                              {coupon.description}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <p className="font-semibold text-foreground">
                            {coupon.discountType === "PERCENTAGE"
                              ? `${coupon.discountValue}%`
                              : money(coupon.discountValue)}
                          </p>
                          {coupon.maximumDiscountMinor != null && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              Max {money(coupon.maximumDiscountMinor)}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-4 text-muted-foreground">
                          {coupon.scope === "GLOBAL" ? "All products" : coupon.scope === "CATEGORY" ? "Category" : "Selected products"}
                        </td>
                        <td className="px-5 py-4 tabular-nums text-muted-foreground">
                          {coupon.usedCount}
                          <span className="text-muted-foreground">
                            {" / "}{coupon.usageLimit ?? "Unlimited"}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-xs text-muted-foreground">
                          <p>{formatDate(coupon.startsAt)}</p>
                          <p className="mt-1">to {formatDate(coupon.expiresAt)}</p>
                        </td>
                        <td className="px-5 py-4">
                          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[status]}`}>
                            {statusLabels[status]}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-2">
                            <Link
                              href={`/admin/coupons/${coupon._id}`}
                              className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                            >
                              Details
                            </Link>
                            <Link
                              href={`/admin/coupons/${coupon._id}/edit`}
                              className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                            >
                              Edit
                            </Link>
                            <button
                              type="button"
                              disabled={actionId === coupon._id}
                              onClick={() => void toggleStatus(coupon)}
                              className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
                            >
                              {actionId === coupon._id
                                ? "Please wait..."
                                : coupon.isActive ? "Deactivate" : "Activate"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-border md:hidden">
              {filteredCoupons.map((coupon) => {
                const status = getCouponStatus(coupon);

                return (
                  <div key={coupon._id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-all font-bold tracking-wide text-foreground">{coupon.code}</p>
                        <p className="mt-1 text-sm font-semibold text-foreground">
                          {coupon.discountType === "PERCENTAGE"
                            ? `${coupon.discountValue}% discount`
                            : `${money(coupon.discountValue)} discount`}
                        </p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[status]}`}>
                        {statusLabels[status]}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                      <p>Scope: {coupon.scope}</p>
                      <p>Usage: {coupon.usedCount} / {coupon.usageLimit ?? "Unlimited"}</p>
                      <p>Starts: {formatDate(coupon.startsAt)}</p>
                      <p>Expires: {formatDate(coupon.expiresAt)}</p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/admin/coupons/${coupon._id}`}
                        className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground"
                      >
                        Details
                      </Link>
                      <Link
                        href={`/admin/coupons/${coupon._id}/edit`}
                        className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground"
                      >
                        Edit
                      </Link>
                      <button
                        type="button"
                        disabled={actionId === coupon._id}
                        onClick={() => void toggleStatus(coupon)}
                        className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground disabled:opacity-50"
                      >
                        {actionId === coupon._id
                          ? "Please wait..."
                          : coupon.isActive ? "Deactivate" : "Activate"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            Showing {coupons.length} results on this page
            {" · "}Total records: {pagination.total}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading || pagination.page <= 1}
              onClick={() => void loadCoupons(pagination.page - 1)}
              className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-xs tabular-nums text-muted-foreground">
              Page {pagination.page} of {Math.max(1, pagination.totalPages)}
            </span>
            <button
              type="button"
              disabled={loading || pagination.page >= pagination.totalPages}
              onClick={() => void loadCoupons(pagination.page + 1)}
              className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}


