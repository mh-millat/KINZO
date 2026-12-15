"use client";

import { useCallback, useEffect, useState } from "react";
import ArrivalCards from "@/components/shared/arrival-cards";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ExternalLink, MapPin, Package, Truck, UserRound } from "lucide-react";
import {
  showConfirm,
  showErrorToast,
  showSuccess,
} from "@/lib/sweetalert";

type Address = Record<string, unknown> | null;

type OrderDetails = {
  order: {
    orderId: string;
    orderNumber: string;
    status: string;
    paymentStatus: string;
    paymentMethod: string | null;
    subtotalMinor: number;
    discountMinor: number;
    shippingChargeMinor: number;
    taxMinor: number;
    totalMinor: number;
    currency: string;
    couponCode: string | null;
    couponCodes: string[];
    couponDiscountBreakdown: { code: string; eligibleSubtotalMinor: number; discountMinor: number; itemDiscounts: { itemId: string; productName: string | null; discountMinor: number }[] }[];
    deliveryZoneName: string | null;
    shippingAddress: Address;
    billingAddress: Address;
    customerNote: string | null;
    adminNote: string | null;
    placedAt: string;
    deliveredAt: string | null;
    cancelledAt: string | null;
    createdAt: string;
    updatedAt: string;
  };
  customer: {
    customerId: string;
    name: string;
    email: string | null;
    phone: string | null;
    status: string | null;
    joinedAt: string | null;
  } | null;
  items: {
    itemId: string;
    productId: string;
    variantId: string | null;
    productName: string;
    sku: string | null;
    image: string | null;
    quantity: number;
    unitPriceMinor: number;
    discountMinor: number;
    couponDiscounts: { code: string; discountMinor: number }[];
    lineTotalMinor: number;
  }[];
  payments: {
    paymentId: string;
    provider: string;
    paymentMethod: string;
    transactionId: string | null;
    amountMinor: number;
    currency: string;
    status: string;
    providerReference: string | null;
    paidAt: string | null;
    failureReason: string | null;
    createdAt: string;
    updatedAt: string;
  }[];
  shipments: {
    shipmentId: string;
    courierName: string;
    trackingNumber: string | null;
    trackingUrl: string | null;
    status: string;
    shippingChargeMinor: number;
    shippedAt: string | null;
    deliveredAt: string | null;
    createdAt: string;
    updatedAt: string;
  }[];
  timeline: {
    action: string;
    description: string | null;
    metadata: Record<string, unknown> | null;
    createdAt: string;
  }[];
};

type ApiResponse = {
  success: boolean;
  message?: string;
  data: OrderDetails;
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
    case "DELIVERED":
    case "PAID":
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
    default:
      return "bg-muted text-muted-foreground";
  }
}

function displayAddress(address: Address) {
  if (!address) return [];

  return Object.entries(address)
    .filter(([key, value]) =>
      !(key === "district" && address.division) &&
      value !== null &&
      value !== undefined &&
      String(value).trim() !== ""
    )
    .map(([key, value]) => [key === "district" ? "division" : key, value] as [string, unknown]);
}

const nextStatuses: Record<string, string[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING"],
  PROCESSING: ["SHIPPED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

const statusLabels: Record<string, string> = {
  CONFIRMED: "Confirm order",
  PROCESSING: "Mark as processing",
  SHIPPED: "Mark as shipped",
  DELIVERED: "Mark as delivered",
  CANCELLED: "Cancel order",
};

export default function AdminOrderDetailsPage() {
  const params = useParams<{ orderId: string }>();
  const orderId = params.orderId;

  const [details, setDetails] = useState<OrderDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [adminNote, setAdminNote] = useState("");
  const [courierName, setCourierName] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");

  const loadDetails = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const response = await fetch(
        `/api/admin/orders/${encodeURIComponent(orderId)}`,
        { cache: "no-store" }
      );

      const result = (await response.json().catch(() => null)) as
        | ApiResponse
        | null;

      if (!response.ok || !result?.success || !result.data) {
        throw new Error(result?.message || "Unable to load order details.");
      }

      setDetails(result.data);
      setAdminNote(result.data.order.adminNote ?? "");

      const shipment = result.data.shipments[0];
      if (shipment) {
        setCourierName(shipment.courierName ?? "");
        setTrackingNumber(shipment.trackingNumber ?? "");
        setTrackingUrl(shipment.trackingUrl ?? "");
      }
    } catch {
      setError("We couldn't load this order. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [orderId]);

  useEffect(() => {
    void loadDetails();
  }, [loadDetails]);

  async function submitUpdate(payload: Record<string, unknown>) {
    setSaving(true);

    try {
      const response = await fetch(
        `/api/admin/orders/${encodeURIComponent(orderId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Unable to update this order.");
      }

      await showSuccess({
        title: "Order updated",
        text: "Your changes have been saved successfully.",
      });

      await loadDetails(true);
    } catch (error) {
      await showErrorToast({
        title: "Update failed",
        text:
          error instanceof Error
            ? error.message
            : "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(nextStatus: string) {
    if (!details) return;

    if (
      nextStatus === "CONFIRMED" &&
      (
        details.order.paymentMethod !== "COD" ||
        details.order.paymentStatus !== "PENDING"
      )
    ) {
      await showErrorToast({
        title: "Confirmation unavailable",
        text: "Online payment orders are confirmed only after gateway verification.",
      });
      return;
    }

    if (
      nextStatus === "CANCELLED" &&
      (
        details.order.paymentMethod !== "COD" ||
        details.order.paymentStatus !== "PENDING"
      )
    ) {
      await showErrorToast({
        title: "Cancellation unavailable",
        text: "Only unpaid pending COD orders can be cancelled here.",
      });
      return;
    }

    const confirmed = await showConfirm({
      title:
        nextStatus === "CANCELLED"
          ? "Cancel this order?"
          : `${statusLabels[nextStatus]}?`,
      text:
        nextStatus === "CANCELLED"
          ? "Reserved stock and coupon usage will be released. This action cannot be undone."
          : `Order ${details.order.orderNumber} will move from ${details.order.status} to ${nextStatus}.`,
      confirmButtonText:
        nextStatus === "CANCELLED" ? "Yes, cancel order" : "Confirm update",
    });

    if (!confirmed) return;

    const payload: Record<string, unknown> = {
      status: nextStatus,
    };

    if (nextStatus === "SHIPPED") {
      if (!courierName.trim()) {
        await showErrorToast({
          title: "Courier required",
          text: "Enter the courier name before shipping this order.",
        });
        return;
      }

      payload.courierName = courierName.trim();
      payload.trackingNumber = trackingNumber.trim() || null;
      payload.trackingUrl = trackingUrl.trim() || null;
    }

    await submitUpdate(payload);
  }

  async function saveAdminNote() {
    if (!details) return;

    if (adminNote.trim() === (details.order.adminNote ?? "")) return;

    await submitUpdate({
      adminNote: adminNote.trim() || null,
    });
  }

  if (loading) {
    return (
      <ArrivalCards layout="panels" count={3} />
    );
  }

  if (error || !details) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-border bg-card p-6">
        <p role="alert" className="text-sm text-red-600">
          {error || "Order not found."}
        </p>
        <button
          type="button"
          onClick={() => void loadDetails()}
          className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          Try again
        </button>
        <Link
          href="/admin/orders"
          className="ml-3 text-sm font-semibold text-primary"
        >
          Back to orders
        </Link>
      </div>
    );
  }

  const { order, customer, items, payments, shipments, timeline } = details;
  const allowedStatuses = nextStatuses[order.status] ?? [];
  const addressEntries = displayAddress(order.shippingAddress);
  const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/admin/orders"
            className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft size={16} />
            Back to orders
          </Link>
          <p className="text-sm text-muted-foreground">Order Management</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            {order.orderNumber}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Placed {formatDate(order.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusClass(order.status)}`}>
            {order.status}
          </span>
          <button
            type="button"
            onClick={() => void loadDetails(true)}
            disabled={refreshing || saving}
            className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted disabled:opacity-50"
          >

            Refresh
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">Order items</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {items.length} products · {totalUnits} units
                </p>
              </div>
              <Package size={20} className="text-muted-foreground" />
            </div>

            {items.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No order items found.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-border">
                {items.map((item) => (
                  <div key={item.itemId} className="flex gap-3 py-4">
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.image}
                        alt={item.productName}
                        className="h-16 w-16 rounded-xl border border-border bg-muted object-cover"
                      />
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-muted">
                        <Package size={22} className="text-muted-foreground" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{item.productName}</p>
                      {item.sku && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          SKU: {item.sku}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatPrice(item.unitPriceMinor)} × {item.quantity}
                      </p>
                      {item.discountMinor > 0 && <p className="mt-1 text-xs font-medium text-emerald-700">Item discount: −{formatPrice(item.discountMinor)}</p>}
                      {item.couponDiscounts.map((discount, index) => <p key={`${discount.code}-${index}`} className="mt-1 text-xs text-emerald-700">{discount.code}: −{formatPrice(discount.discountMinor)}</p>)}
                    </div>
                    <p className="shrink-0 text-sm font-semibold tabular-nums">
                      {formatPrice(item.lineTotalMinor)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-semibold">Payment details</h2>
            <div className="mt-4 space-y-3">
              <div className="flex justify-between gap-4 text-sm">
                <span className="text-muted-foreground">Payment method</span>
                <span className="font-medium">{order.paymentMethod || "—"}</span>
              </div>
              <div className="flex justify-between gap-4 text-sm">
                <span className="text-muted-foreground">Payment status</span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(order.paymentStatus)}`}>
                  {order.paymentStatus}
                </span>
              </div>
              {payments.map((payment) => (
                <div key={payment.paymentId} className="rounded-xl border border-border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold">{payment.provider}</p>
                    <span className={`rounded-full px-2 py-1 text-xs font-semibold ${statusClass(payment.status)}`}>
                      {payment.status}
                    </span>
                  </div>
                  <p className="mt-2 text-sm tabular-nums">
                    {formatPrice(payment.amountMinor)}
                  </p>
                  {payment.transactionId && (
                    <p className="mt-1 break-all text-xs text-muted-foreground">
                      Transaction: {payment.transactionId}
                    </p>
                  )}
                  {payment.providerReference && (
                    <p className="mt-1 break-all text-xs text-muted-foreground">
                      Reference: {payment.providerReference}
                    </p>
                  )}
                  {payment.failureReason && (
                    <p className="mt-1 text-xs text-red-600">
                      {payment.failureReason}
                    </p>
                  )}
                  {payment.paidAt && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Paid: {formatDate(payment.paidAt)}
                    </p>
                  )}
                </div>
              ))}
            </div>
            <p className="mt-4 rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
              Payment status is controlled by verified payment workflows. Admins cannot manually mark online payments as paid.
            </p>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-semibold">Order timeline</h2>
            <div className="mt-4 space-y-4">
              {[
                {
                  action: "ORDER_PLACED",
                  description: "Order created",
                  createdAt: order.createdAt,
                },
                ...timeline,
              ]
                .sort(
                  (a, b) =>
                    new Date(a.createdAt).getTime() -
                    new Date(b.createdAt).getTime()
                )
                .map((entry, index) => (
                  <div key={`${entry.action}-${entry.createdAt}-${index}`} className="flex gap-3">
                    <div className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">
                        {entry.description || entry.action.replaceAll("_", " ")}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatDate(entry.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-semibold">Order summary</h2>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="tabular-nums">{formatPrice(order.subtotalMinor)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Discount</span>
                <span className="tabular-nums">−{formatPrice(order.discountMinor)}</span>
              </div>
              {(order.couponCodes.length ? order.couponCodes : order.couponCode ? [order.couponCode] : []).map((code) => (
                <div key={code} className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Coupon</span>
                  <span className="font-medium">{code}</span>
                </div>
              ))}
              {order.couponDiscountBreakdown.map((coupon, index) => <div key={`${coupon.code}-${index}`} className="rounded-lg bg-emerald-50 p-2 text-xs text-emerald-800">
                <div className="flex justify-between gap-3"><span>{coupon.code} discount</span><span className="font-semibold">−{formatPrice(coupon.discountMinor)}</span></div>
                <p className="mt-1 text-[11px]">Eligible items: {coupon.itemDiscounts.map((item) => `${item.productName ?? "Item"} (−${formatPrice(item.discountMinor)})`).join(", ") || "—"}</p>
              </div>)}
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Delivery</span>
                <span className="tabular-nums">{formatPrice(order.shippingChargeMinor)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Tax</span>
                <span className="tabular-nums">{formatPrice(order.taxMinor)}</span>
              </div>
              <div className="border-t border-border pt-3">
                <div className="flex justify-between gap-3 text-base font-bold">
                  <span>Total</span>
                  <span className="tabular-nums">{formatPrice(order.totalMinor)}</span>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-2">
              <UserRound size={18} className="text-muted-foreground" />
              <h2 className="font-semibold">Customer</h2>
            </div>
            {customer ? (
              <div className="mt-4 space-y-2 text-sm">
                <p className="font-semibold">{customer.name || "Customer"}</p>
                {customer.phone && <p className="text-muted-foreground">{customer.phone}</p>}
                {customer.email && <p className="break-all text-muted-foreground">{customer.email}</p>}
                <p className="text-xs text-muted-foreground">
                  Customer since {formatDate(customer.joinedAt)}
                </p>
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">Customer information unavailable.</p>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-2">
              <MapPin size={18} className="text-muted-foreground" />
              <h2 className="font-semibold">Shipping address</h2>
            </div>
            {order.deliveryZoneName && (
              <p className="mt-3 text-sm font-medium">{order.deliveryZoneName}</p>
            )}
            <div className="mt-3 space-y-2 text-sm text-muted-foreground">
              {addressEntries.length ? (
                addressEntries.map(([key, value]) => (
                  <p key={key}>
                    <span className="font-medium capitalize text-foreground">
                      {key.replace(/([A-Z])/g, " $1").replaceAll("_", " ")}:
                    </span>{" "}
                    {typeof value === "object" ? JSON.stringify(value) : String(value)}
                  </p>
                ))
              ) : (
                <p>Shipping address unavailable.</p>
              )}
            </div>
            <div className="mt-5 border-t border-border pt-4">
              <h3 className="font-semibold">Billing address</h3>
              <div className="mt-3 space-y-2 text-sm text-muted-foreground">
                {displayAddress(order.billingAddress).length ? (
                  displayAddress(order.billingAddress).map(([key, value]) => (
                    <p key={key}>
                      <span className="font-medium capitalize text-foreground">
                        {key.replace(/([A-Z])/g, " $1").replaceAll("_", " ")}:
                      </span>{" "}
                      {typeof value === "object" ? JSON.stringify(value) : String(value)}
                    </p>
                  ))
                ) : (
                  <p>No separate billing address recorded.</p>
                )}
              </div>
            </div>
            {order.customerNote && (
              <div className="mt-4 rounded-xl bg-muted/50 p-3">
                <p className="text-xs font-semibold">Customer note</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
                  {order.customerNote}
                </p>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-2">
              <Truck size={18} className="text-muted-foreground" />
              <h2 className="font-semibold">Shipment</h2>
            </div>

            {shipments.map((shipment) => (
              <div key={shipment.shipmentId} className="mt-3 rounded-xl border border-border p-3 text-sm">
                <p className="font-semibold">{shipment.courierName}</p>
                {shipment.trackingNumber && (
                  <p className="mt-1 break-all text-xs text-muted-foreground">
                    Tracking: {shipment.trackingNumber}
                  </p>
                )}
                {shipment.trackingUrl && (
                  <a
                    href={shipment.trackingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    Track shipment <ExternalLink size={12} />
                  </a>
                )}
                <p className="mt-2 text-xs text-muted-foreground">
                  {shipment.status} · Shipped {formatDate(shipment.shippedAt)}
                </p>
              </div>
            ))}

            {shipments.length === 0 && (
              <p className="mt-3 text-sm text-muted-foreground">
                No shipment created yet.
              </p>
            )}
          </section>

          {allowedStatuses.includes("SHIPPED") && (
            <section className="rounded-2xl border border-border bg-card p-5">
              <h2 className="font-semibold">Shipment information</h2>
              <div className="mt-4 space-y-3">
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium">Courier name *</span>
                  <input
                    value={courierName}
                    onChange={(event) => setCourierName(event.target.value)}
                    maxLength={100}
                    placeholder="e.g. Pathao Courier"
                    className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary"
                  />
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium">Tracking number</span>
                  <input
                    value={trackingNumber}
                    onChange={(event) => setTrackingNumber(event.target.value)}
                    maxLength={100}
                    placeholder="Optional"
                    className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary"
                  />
                </label>
                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium">Tracking URL (HTTPS)</span>
                  <input
                    type="url"
                    value={trackingUrl}
                    onChange={(event) => setTrackingUrl(event.target.value)}
                    placeholder="https://..."
                    className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary"
                  />
                </label>
              </div>
            </section>
          )}

          {allowedStatuses.length > 0 && (
            <section className="rounded-2xl border border-border bg-card p-5">
              <h2 className="font-semibold">Update order status</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Only valid next steps are available.
              </p>
              <div className="mt-4 space-y-2">
                {allowedStatuses.map((nextStatus) => (
                  <button
                    key={nextStatus}
                    type="button"
                    disabled={saving}
                    onClick={() => void changeStatus(nextStatus)}
                    className={`w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50 ${
                      nextStatus === "CANCELLED"
                        ? "border border-red-500/30 text-red-600 hover:bg-red-500/10"
                        : "bg-primary text-primary-foreground"
                    }`}
                  >
                    {statusLabels[nextStatus]}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-semibold">Admin note</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Internal note, visible to store administrators only.
            </p>
            <textarea
              value={adminNote}
              onChange={(event) => setAdminNote(event.target.value)}
              rows={4}
              maxLength={2000}
              placeholder="Add an internal order note..."
              className="mt-3 w-full resize-y rounded-xl border border-border bg-background p-3 text-sm outline-none focus:border-primary"
            />
            <div className="mt-2 flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">
                {adminNote.length}/2000
              </span>
              <button
                type="button"
                disabled={saving || adminNote.trim() === (order.adminNote ?? "")}
                onClick={() => void saveAdminNote()}
                className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                Save note
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

