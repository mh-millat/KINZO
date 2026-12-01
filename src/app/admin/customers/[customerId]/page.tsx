"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Heart,
  MapPin,
  MessageSquare,
  Package,
  RefreshCw,
  ShieldCheck,
  ShieldX,
  ShoppingBag,
  UserRound,
  XCircle,
} from "lucide-react";
import {
  showConfirm,
  showErrorToast,
  showSuccess,
} from "@/lib/sweetalert";

type CustomerDetails = {
  customer: {
    id: string;
    firstName: string;
    lastName: string | null;
    name: string;
    email: string;
    phone: string | null;
    status: string;
    suspensionReason: string | null;
    emailVerified: boolean;
    phoneVerified: boolean;
    avatarUrl: string | null;
    createdAt: string;
    updatedAt: string;
    lastLoginAt: string | null;
  };
  addresses: {
    id: string;
    fullName: string;
    phone: string;
    addressLine1: string;
    addressLine2: string | null;
    area: string;
    city: string;
    district: string;
    postalCode: string | null;
    country: string;
    addressType: string;
    isDefault: boolean;
    createdAt: string;
  }[];
  orders: {
    id: string;
    orderNumber: string;
    status: string;
    paymentStatus: string;
    totalMinor: number;
    currency: string;
    placedAt: string;
    createdAt: string;
    deliveredAt: string | null;
    cancelledAt: string | null;
  }[];
  orderSummary: {
    totalOrders: number;
    totalSpentMinor: number;
  };
  reviews: {
    id: string;
    productId: string;
    orderId: string | null;
    rating: number;
    title: string | null;
    isVerifiedPurchase: boolean;
    status: string;
    createdAt: string;
  }[];
  reviewCount: number;
  wishlistCount: number;
};

type ApiResponse = {
  success: boolean;
  message?: string;
  data: CustomerDetails;
};

const currencyFormatter = new Intl.NumberFormat("en-BD", {
  style: "currency",
  currency: "BDT",
  maximumFractionDigits: 2,
});

function formatPrice(amountMinor: number) {
  return currencyFormatter.format(amountMinor / 100);
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";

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
    case "ACTIVE":
    case "DELIVERED":
    case "PAID":
    case "APPROVED":
    case "PUBLISHED":
      return "bg-emerald-500/10 text-emerald-600";
    case "PROCESSING":
    case "CONFIRMED":
    case "VERIFIED":
      return "bg-primary/10 text-primary";
    case "SHIPPED":
      return "bg-blue-500/10 text-blue-600";
    case "SUSPENDED":
    case "CANCELLED":
    case "REJECTED":
    case "FAILED":
      return "bg-red-500/10 text-red-600";
    case "PENDING":
    case "PENDING_REVIEW":
      return "bg-amber-500/10 text-amber-600";
    default:
      return "bg-muted text-muted-foreground";
  }
}

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex flex-col gap-1 border-b border-border py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="break-all text-sm font-medium sm:text-right">{value}</span>
    </div>
  );
}

export default function AdminCustomerDetailsPage() {
  const params = useParams<{ customerId: string }>();
  const customerId = params.customerId;

  const [details, setDetails] = useState<CustomerDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [suspensionReason, setSuspensionReason] = useState("");

  const loadDetails = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const response = await fetch(
        `/api/admin/customers/${encodeURIComponent(customerId)}`,
        { cache: "no-store" }
      );

      const result = (await response.json().catch(() => null)) as
        | ApiResponse
        | null;

      if (!response.ok || !result?.success || !result.data?.customer) {
        throw new Error(result?.message || "Unable to load customer details.");
      }

      setDetails(result.data);
      setSuspensionReason("");
    } catch {
      setError("We couldn't load this customer. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [customerId]);

  useEffect(() => {
    void loadDetails();
  }, [loadDetails]);

  async function updateCustomerStatus(nextStatus: "ACTIVE" | "SUSPENDED") {
    if (!details || saving) return;

    const reason = suspensionReason.trim();

    if (nextStatus === "SUSPENDED" && reason.length < 5) {
      await showErrorToast({
        title: "Reason required",
        text: "Please provide a suspension reason with at least 5 characters.",
      });
      return;
    }

    if (nextStatus === "SUSPENDED" && reason.length > 500) {
      await showErrorToast({
        title: "Reason too long",
        text: "The suspension reason cannot exceed 500 characters.",
      });
      return;
    }

    const confirmed = await showConfirm({
      title:
        nextStatus === "SUSPENDED"
          ? "Suspend this customer?"
          : "Reactivate this customer?",
      text:
        nextStatus === "SUSPENDED"
          ? "The customer will be signed out and won't be able to access their account until reactivated."
          : "The customer will be able to sign in and access their account again.",
      confirmButtonText:
        nextStatus === "SUSPENDED"
          ? "Yes, suspend customer"
          : "Yes, reactivate",
    });

    if (!confirmed) return;

    setSaving(true);

    try {
      const response = await fetch(
        `/api/admin/customers/${encodeURIComponent(customerId)}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            nextStatus === "SUSPENDED"
              ? { status: nextStatus, reason }
              : { status: nextStatus }
          ),
        }
      );

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Unable to update customer status.");
      }

      await showSuccess({
        title:
          nextStatus === "SUSPENDED"
            ? "Customer suspended"
            : "Customer reactivated",
        text:
          nextStatus === "SUSPENDED"
            ? "The customer account has been suspended successfully."
            : "The customer account is active again.",
      });

      await loadDetails(true);
    } catch (error) {
      await showErrorToast({
        title: "Status update failed",
        text:
          error instanceof Error
            ? error.message
            : "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-80 flex-col items-center justify-center gap-3">
        <RefreshCw size={25} className="animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">
          Loading customer details...
        </p>
      </div>
    );
  }

  if (error || !details) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-border bg-card p-6">
        <p role="alert" className="text-sm text-red-600">
          {error || "Customer not found."}
        </p>
        <button
          type="button"
          onClick={() => void loadDetails()}
          className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          Try again
        </button>
        <Link
          href="/admin/customers"
          className="ml-3 text-sm font-semibold text-primary"
        >
          Back to customers
        </Link>
      </div>
    );
  }

  const {
    customer,
    addresses,
    orders,
    orderSummary,
    reviews,
    reviewCount,
    wishlistCount,
  } = details;

  const isActive = customer.status === "ACTIVE";

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/admin/customers"
            className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft size={16} />
            Back to customers
          </Link>
          <p className="text-sm text-muted-foreground">Customer Management</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            {customer.name || "Customer"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Customer since {formatDate(customer.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusClass(customer.status)}`}
          >
            {customer.status}
          </span>
          <button
            type="button"
            onClick={() => void loadDetails(true)}
            disabled={refreshing || saving}
            className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted disabled:opacity-50"
          >
            <RefreshCw
              size={15}
              className={refreshing ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-2">
              <UserRound size={19} className="text-muted-foreground" />
              <h2 className="font-semibold">Customer profile</h2>
            </div>

            <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center">
              {customer.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={customer.avatarUrl}
                  alt={customer.name || "Customer"}
                  className="h-20 w-20 rounded-2xl border border-border bg-muted object-cover"
                />
              ) : (
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-muted">
                  <UserRound size={32} className="text-muted-foreground" />
                </div>
              )}

              <div className="min-w-0">
                <h3 className="text-lg font-bold">
                  {customer.name || "Customer"}
                </h3>
                <p className="mt-1 break-all text-sm text-muted-foreground">
                  {customer.email}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {customer.phone || "No phone number"}
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border p-3">
                <div className="flex items-center gap-2">
                  {customer.emailVerified ? (
                    <CheckCircle2 size={17} className="text-emerald-600" />
                  ) : (
                    <XCircle size={17} className="text-amber-600" />
                  )}
                  <span className="text-sm font-medium">Email verification</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {customer.emailVerified ? "Verified" : "Not verified"}
                </p>
              </div>

              <div className="rounded-xl border border-border p-3">
                <div className="flex items-center gap-2">
                  {customer.phoneVerified ? (
                    <CheckCircle2 size={17} className="text-emerald-600" />
                  ) : (
                    <XCircle size={17} className="text-amber-600" />
                  )}
                  <span className="text-sm font-medium">Phone verification</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {customer.phoneVerified ? "Verified" : "Not verified"}
                </p>
              </div>
            </div>

            <div className="mt-4">
              <InfoRow
                label="Registration date"
                value={formatDate(customer.createdAt)}
              />
              <InfoRow
                label="Last login"
                value={formatDate(customer.lastLoginAt)}
              />
              <InfoRow
                label="Last profile update"
                value={formatDate(customer.updatedAt)}
              />
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">Order history</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Showing the latest {orders.length} of {orderSummary.totalOrders} orders
                </p>
              </div>
              <ShoppingBag size={20} className="text-muted-foreground" />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground">Total orders</p>
                <p className="mt-1 text-xl font-bold tabular-nums">
                  {orderSummary.totalOrders}
                </p>
              </div>
              <div className="rounded-xl bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground">
                  Total paid spending
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums">
                  {formatPrice(orderSummary.totalSpentMinor)}
                </p>
              </div>
            </div>

            {orders.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                This customer has not placed any orders yet.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs text-muted-foreground">
                      <th className="px-3 py-3 font-medium">Order</th>
                      <th className="px-3 py-3 font-medium">Date</th>
                      <th className="px-3 py-3 font-medium">Total</th>
                      <th className="px-3 py-3 font-medium">Payment</th>
                      <th className="px-3 py-3 font-medium">Status</th>
                      <th className="px-3 py-3 text-right font-medium">View</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {orders.map((order) => (
                      <tr key={order.id}>
                        <td className="px-3 py-3 font-semibold">
                          {order.orderNumber}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-muted-foreground">
                          {formatDate(order.placedAt || order.createdAt)}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap font-medium tabular-nums">
                          {formatPrice(order.totalMinor)}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`rounded-full px-2 py-1 text-[11px] font-semibold ${statusClass(order.paymentStatus)}`}
                          >
                            {order.paymentStatus}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`rounded-full px-2 py-1 text-[11px] font-semibold ${statusClass(order.status)}`}
                          >
                            {order.status}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right">
                          <Link
                            href={`/admin/orders/${encodeURIComponent(order.id)}`}
                            className="font-semibold text-primary hover:underline"
                          >
                            View
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">Customer reviews</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Showing {reviews.length} of {reviewCount} reviews
                </p>
              </div>
              <MessageSquare size={20} className="text-muted-foreground" />
            </div>

            {reviews.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No reviews submitted by this customer.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-border">
                {reviews.map((review) => (
                  <div key={review.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-amber-600">
                          {"★".repeat(Math.max(0, Math.min(5, review.rating)))}
                          <span className="text-muted-foreground">
                            {"☆".repeat(5 - Math.max(0, Math.min(5, review.rating)))}
                          </span>
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {review.rating}/5
                        </span>
                      </div>
                      <span
                        className={`rounded-full px-2 py-1 text-[11px] font-semibold ${statusClass(review.status)}`}
                      >
                        {review.status}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-medium">
                      {review.title || "Untitled review"}
                    </p>
                    {review.isVerifiedPurchase && (
                      <p className="mt-1 inline-flex items-center gap-1 text-xs text-emerald-600">
                        <ShieldCheck size={13} />
                        Verified purchase
                      </p>
                    )}
                    <p className="mt-1 text-xs text-muted-foreground">
                      Submitted {formatDate(review.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-2">
              <Heart size={18} className="text-muted-foreground" />
              <h2 className="font-semibold">Wishlist</h2>
            </div>
            <p className="mt-4 text-3xl font-bold tabular-nums">
              {wishlistCount}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Saved products
            </p>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-2">
              <MapPin size={18} className="text-muted-foreground" />
              <h2 className="font-semibold">Saved addresses</h2>
            </div>

            {addresses.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">
                No saved addresses.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {addresses.map((address) => (
                  <div
                    key={address.id}
                    className="rounded-xl border border-border p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold">
                        {address.addressType || "Address"}
                      </p>
                      {address.isDefault && (
                        <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] font-semibold text-primary">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm font-medium">
                      {address.fullName}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {address.phone}
                    </p>
                    <p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted-foreground">
                      {[
                        address.addressLine1,
                        address.addressLine2,
                        address.area,
                        address.city,
                        address.district,
                        address.postalCode,
                        address.country,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-2">
              {isActive ? (
                <ShieldCheck size={19} className="text-emerald-600" />
              ) : (
                <ShieldX size={19} className="text-red-600" />
              )}
              <h2 className="font-semibold">Account control</h2>
            </div>

            <div className="mt-4">
              <p className="text-xs text-muted-foreground">Current status</p>
              <span
                className={`mt-2 inline-flex rounded-full px-3 py-1.5 text-xs font-semibold ${statusClass(customer.status)}`}
              >
                {customer.status}
              </span>
            </div>

            {!isActive && customer.suspensionReason && (
              <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/5 p-3">
                <p className="text-xs font-semibold text-red-600">
                  Suspension reason
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
                  {customer.suspensionReason}
                </p>
              </div>
            )}

            {isActive ? (
              <div className="mt-5 space-y-3">
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium">
                    Suspension reason *
                  </span>
                  <textarea
                    value={suspensionReason}
                    onChange={(event) =>
                      setSuspensionReason(event.target.value.slice(0, 500))
                    }
                    rows={4}
                    maxLength={500}
                    placeholder="Explain why this customer account needs to be suspended..."
                    disabled={saving}
                    className="w-full resize-y rounded-xl border border-border bg-background p-3 text-sm outline-none focus:border-primary disabled:opacity-50"
                  />
                  <span className="mt-1 block text-right text-xs text-muted-foreground">
                    {suspensionReason.length}/500
                  </span>
                </label>

                <button
                  type="button"
                  disabled={saving || suspensionReason.trim().length < 5}
                  onClick={() => void updateCustomerStatus("SUSPENDED")}
                  className="w-full rounded-xl border border-red-500/30 px-4 py-2.5 text-sm font-semibold text-red-600 transition-colors hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? "Please wait..." : "Suspend customer"}
                </button>
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                <p className="text-xs leading-5 text-muted-foreground">
                  This account is suspended. Reactivating it will allow the
                  customer to sign in again. Previous sessions remain revoked.
                </p>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void updateCustomerStatus("ACTIVE")}
                  className="w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {saving ? "Please wait..." : "Reactivate customer"}
                </button>
              </div>
            )}

            <p className="mt-4 rounded-xl bg-muted/50 p-3 text-xs leading-5 text-muted-foreground">
              Account control applies only to MEMBER customers. Passwords,
              contact details and verification records cannot be changed here.
              Customer records and order history are retained.
            </p>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-2">
              <CalendarDays size={18} className="text-muted-foreground" />
              <h2 className="font-semibold">Account activity</h2>
            </div>
            <div className="mt-4 space-y-3">
              <div className="flex items-start gap-3">
                <CalendarDays
                  size={16}
                  className="mt-0.5 text-muted-foreground"
                />
                <div>
                  <p className="text-sm font-medium">Registered</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatDate(customer.createdAt)}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock3
                  size={16}
                  className="mt-0.5 text-muted-foreground"
                />
                <div>
                  <p className="text-sm font-medium">Last login</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatDate(customer.lastLoginAt)}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Package
                  size={16}
                  className="mt-0.5 text-muted-foreground"
                />
                <div>
                  <p className="text-sm font-medium">Orders placed</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {orderSummary.totalOrders} total orders
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
