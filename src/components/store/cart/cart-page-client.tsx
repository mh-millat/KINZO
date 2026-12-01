"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, Package, ShoppingBag, Trash2, ArrowRight, RefreshCw } from "lucide-react";
import { showConfirm, showErrorToast, showSuccess } from "@/lib/sweetalert";

type CartItem = {
  _id: string;
  quantity: number;
  unitPriceMinor: number;
  productNameSnapshot: string;
  imageSnapshot?: string | null;
  isAvailable: boolean;
  availabilityReason: string | null;
  availableQty: number;
};

type Cart = {
  items: CartItem[];
  totalItems: number;
  availableItemsCount: number;
  unavailableItemsCount: number;
  subtotalMinor: number;
};

type ApiResponse = {
  success?: boolean;
  message?: string;
  cart?: Cart;
};

const money = (amount: number) =>
  new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 2,
  }).format(amount / 100);

export default function CartPageClient() {
  const router = useRouter();
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "BKASH" | "NAGAD" | "ROCKET">("COD");
  const [customerNote, setCustomerNote] = useState("");
  const [shippingAddress, setShippingAddress] = useState({
    fullName: "",
    phone: "",
    addressLine1: "",
    addressLine2: "",
    area: "",
    city: "",
    district: "",
    postalCode: "",
    country: "Bangladesh" as const,
  });

  const loadCart = useCallback(async () => {
    setLoading(true);
    setPageError("");

    try {
      const response = await fetch("/api/cart", {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      const data = (await response.json().catch(() => null)) as ApiResponse | null;

      if (response.status === 401) {
        router.replace("/login?next=%2Fcart");
        return;
      }

      if (!response.ok || !data?.success || !data.cart) {
        throw new Error(data?.message || "Could not load your cart.");
      }

      setCart(data.cart);
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Could not load your cart.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadCart();
  }, [loadCart]);

  const updateQuantity = async (item: CartItem, quantity: number) => {
    if (quantity < 1 || quantity > item.availableQty || busyId) return;

    setBusyId(item._id);
    try {
      const response = await fetch("/api/cart/items", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ cartItemId: item._id, quantity }),
      });

      const data = (await response.json().catch(() => null)) as ApiResponse | null;

      if (response.status === 401) {
        router.replace("/login?next=%2Fcart");
        return;
      }

      if (!response.ok || !data?.success || !data.cart) {
        throw new Error(data?.message || "Could not update the quantity.");
      }

      setCart(data.cart);
    } catch (error) {
      await showErrorToast({
        title: "Could not update quantity",
        text: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const removeItem = async (item: CartItem) => {
    if (busyId) return;

    setBusyId(item._id);
    try {
      const response = await fetch(`/api/cart/items/${encodeURIComponent(item._id)}`, {
        method: "DELETE",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });

      const data = (await response.json().catch(() => null)) as ApiResponse | null;

      if (response.status === 401) {
        router.replace("/login?next=%2Fcart");
        return;
      }

      if (!response.ok || !data?.success || !data.cart) {
        throw new Error(data?.message || "Could not remove this item.");
      }

      setCart(data.cart);
      await showSuccess({ title: "Item removed", text: "The item was removed from your cart." });
    } catch (error) {
      await showErrorToast({
        title: "Could not remove item",
        text: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const clearCart = async () => {
    if (!cart?.items.length || clearing || busyId) return;

    const confirmed = await showConfirm({
      title: "Clear your cart?",
      text: "All items will be removed from your cart.",
      confirmButtonText: "Clear cart",
      cancelButtonText: "Keep items",
    });

    if (!confirmed) return;

    setClearing(true);
    try {
      const response = await fetch("/api/cart", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });

      const data = (await response.json().catch(() => null)) as ApiResponse | null;

      if (response.status === 401) {
        router.replace("/login?next=%2Fcart");
        return;
      }

      if (!response.ok || !data?.success || !data.cart) {
        throw new Error(data?.message || "Could not clear your cart.");
      }

      setCart(data.cart);
      await showSuccess({ title: "Cart cleared", text: "All items have been removed." });
    } catch (error) {
      await showErrorToast({
        title: "Could not clear cart",
        text: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setClearing(false);
    }
  };

  if (loading) {
    return (
      <main className="mx-auto min-h-[50vh] max-w-6xl px-4 py-16">
        <div className="flex items-center justify-center gap-3 text-muted-foreground">
          <RefreshCw className="h-5 w-5 animate-spin" />
          Loading your cart...
        </div>
      </main>
    );
  }

  if (pageError) {
    return (
      <main className="mx-auto min-h-[50vh] max-w-6xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-foreground">Unable to load cart</h1>
        <p className="mt-2 text-sm text-muted-foreground">{pageError}</p>
        <button
          type="button"
          onClick={() => void loadCart()}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
        >
          <RefreshCw className="h-4 w-4" /> Try again
        </button>
      </main>
    );
  }

  const handleCheckout = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    if (!cart || cart.availableItemsCount < 1 || cart.unavailableItemsCount > 0) {
      await showErrorToast({ title: "Cart unavailable", text: "Remove unavailable items and keep at least one available item before checkout." });
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          shippingAddress,
          paymentMethod,
          customerNote: customerNote.trim() || null,
        }),
      });
      const data = await response.json().catch(() => null);

      if (response.status === 401) {
        router.replace("/login?next=%2Fcart");
        return;
      }
      if (!response.ok || !data?.success || !data?.order?.orderId) {
        throw new Error(data?.message || "Could not create your order.");
      }

      if (paymentMethod === "COD") {
        await showSuccess({ title: "Order placed successfully", text: "Your order number is " + data.order.orderNumber });
        router.push("/account");
        return;
      }

      const sessionResponse = await fetch("/api/payments/sslcommerz/session", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ orderId: data.order.orderId }),
      });
      const sessionData = await sessionResponse.json().catch(() => null);

      if (sessionResponse.status === 401) {
        router.replace("/login?next=%2Fcart");
        return;
      }
      if (!sessionResponse.ok || !sessionData?.success || typeof sessionData?.session?.gatewayUrl !== "string") {
        throw new Error(sessionData?.message || "Order created, but payment could not be initialized. Retry payment from your order.");
      }
      window.location.assign(sessionData.session.gatewayUrl);
    } catch (error) {
      await showErrorToast({
        title: "Checkout failed",
        text: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const items = cart?.items ?? [];

  return (
    <main className="mx-auto min-h-[60vh] max-w-6xl px-4 py-8 sm:py-12">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Your shopping bag</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-foreground">Shopping Cart</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {cart?.totalItems ?? 0} {cart?.totalItems === 1 ? "item" : "items"} in your cart
          </p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={() => void clearCart()}
            disabled={clearing || !!busyId}
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-destructive disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
            {clearing ? "Clearing..." : "Clear cart"}
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <section className="rounded-2xl border border-border bg-card px-5 py-16 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <ShoppingBag className="h-8 w-8" />
          </div>
          <h2 className="mt-5 text-xl font-semibold text-foreground">Your cart is empty</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Looks like you have not added anything to your cart yet.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            Continue shopping <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <section className="space-y-3">
            {items.map((item) => {
              const isBusy = busyId === item._id;

              return (
                <article
                  key={item._id}
                  className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center"
                >
                  <div className="relative flex h-24 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted sm:w-24">
                    {item.imageSnapshot ? (
                      <Image
                        src={item.imageSnapshot}
                        alt={item.productNameSnapshot}
                        fill
                        unoptimized
                        sizes="96px"
                        className="object-cover"
                      />
                    ) : (
                      <Package className="h-8 w-8 text-muted-foreground" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h2 className="font-semibold text-foreground">{item.productNameSnapshot}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{money(item.unitPriceMinor)} each</p>

                    {!item.isAvailable && (
                      <p className="mt-2 text-sm text-destructive">
                        {item.availabilityReason || "Currently unavailable"}
                      </p>
                    )}

                    {item.isAvailable && item.availableQty <= 5 && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Only {item.availableQty} available
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                    <div className="flex items-center rounded-lg border border-border">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        disabled={item.quantity <= 1 || item.availableQty < 1 || isBusy || !!busyId}
                        onClick={() => void updateQuantity(item, item.quantity - 1)}
                        className="p-2 text-foreground hover:bg-muted disabled:opacity-40"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="min-w-9 text-center text-sm font-semibold tabular-nums text-foreground">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={!item.isAvailable || item.quantity >= item.availableQty || isBusy || !!busyId}
                        onClick={() => void updateQuantity(item, item.quantity + 1)}
                        className="p-2 text-foreground hover:bg-muted disabled:opacity-40"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-foreground">
                        {money(item.unitPriceMinor * item.quantity)}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${item.productNameSnapshot}`}
                        title="Remove item"
                        disabled={isBusy || !!busyId || clearing}
                        onClick={() => void removeItem(item)}
                        className="rounded-lg p-2 text-muted-foreground transition hover:bg-muted hover:text-destructive disabled:opacity-40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          <aside className="h-fit rounded-2xl border border-border bg-card p-5">
            <h2 className="text-lg font-semibold text-foreground">Order summary</h2>
            <div className="mt-5 flex justify-between text-sm text-muted-foreground">
              <span>Available items</span>
              <span>{cart?.availableItemsCount ?? 0}</span>
            </div>
            {(cart?.unavailableItemsCount ?? 0) > 0 && (
              <div className="mt-2 flex justify-between text-sm text-destructive">
                <span>Unavailable items</span>
                <span>{cart?.unavailableItemsCount}</span>
              </div>
            )}
            <div className="mt-4 border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-foreground">Subtotal</span>
                <span className="text-xl font-bold text-foreground">
                  {money(cart?.subtotalMinor ?? 0)}
                </span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Delivery charges and any applicable discounts are calculated at checkout.
              </p>
            </div>
            <form onSubmit={handleCheckout} className="mt-5 space-y-4">
              <div>
                <h3 className="text-base font-semibold text-foreground">Shipping address</h3>
                <p className="mt-1 text-xs text-muted-foreground">Enter your delivery address.</p>
              </div>

              <input required minLength={2} maxLength={150} autoComplete="name" placeholder="Full name" value={shippingAddress.fullName} onChange={(e) => setShippingAddress((v) => ({ ...v, fullName: e.target.value }))} className="w-full rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground" />
              <input required type="tel" autoComplete="tel" placeholder="Phone (01XXXXXXXXX)" value={shippingAddress.phone} onChange={(e) => setShippingAddress((v) => ({ ...v, phone: e.target.value }))} className="w-full rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground" />
              <input required minLength={5} maxLength={250} autoComplete="street-address" placeholder="Address line 1 / House, Road" value={shippingAddress.addressLine1} onChange={(e) => setShippingAddress((v) => ({ ...v, addressLine1: e.target.value }))} className="w-full rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground" />
              <input maxLength={250} placeholder="Address line 2 (optional)" value={shippingAddress.addressLine2} onChange={(e) => setShippingAddress((v) => ({ ...v, addressLine2: e.target.value }))} className="w-full rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground" />

              <div className="grid grid-cols-2 gap-3">
                <input required minLength={2} maxLength={100} placeholder="Area / Thana" value={shippingAddress.area} onChange={(e) => setShippingAddress((v) => ({ ...v, area: e.target.value }))} className="min-w-0 rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground" />
                <input required minLength={2} maxLength={100} placeholder="City" value={shippingAddress.city} onChange={(e) => setShippingAddress((v) => ({ ...v, city: e.target.value }))} className="min-w-0 rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground" />
                <input required minLength={2} maxLength={100} placeholder="District" value={shippingAddress.district} onChange={(e) => setShippingAddress((v) => ({ ...v, district: e.target.value }))} className="min-w-0 rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground" />
                <input maxLength={20} placeholder="Postal code (optional)" value={shippingAddress.postalCode} onChange={(e) => setShippingAddress((v) => ({ ...v, postalCode: e.target.value }))} className="min-w-0 rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground" />
              </div>

              <div className="border-t border-border pt-4">
                <h3 className="text-base font-semibold text-foreground">Payment method</h3>
                <div className="mt-3 grid gap-2">
                  {([
                    ["COD", "Cash on Delivery"],
                    ["BKASH", "bKash"],
                    ["NAGAD", "Nagad"],
                    ["ROCKET", "Rocket"],
                  ] as const).map(([value, label]) => (
                    <label key={value} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm ${paymentMethod === value ? "border-primary bg-primary/5" : "border-border"}`}>
                      <input type="radio" name="paymentMethod" value={value} checked={paymentMethod === value} onChange={() => setPaymentMethod(value)} className="h-4 w-4 accent-primary" />
                      <span className="font-medium text-foreground">{label}</span>
                    </label>
                  ))}
                </div>
                {paymentMethod !== "COD" && (
                  <p className="mt-2 text-xs text-muted-foreground">You will continue to the secure SSLCOMMERZ payment page.</p>
                )}
              </div>

              <div>
                <label htmlFor="checkout-note" className="mb-2 block text-sm font-medium text-foreground">Order note (optional)</label>
                <textarea id="checkout-note" rows={2} maxLength={1000} value={customerNote} onChange={(e) => setCustomerNote(e.target.value)} placeholder="Delivery instructions" className="w-full rounded-xl border border-border bg-background px-3 py-3 text-sm text-foreground" />
              </div>

              <button type="submit" disabled={submitting || loading || clearing || !!busyId || !cart?.availableItemsCount || !!cart?.unavailableItemsCount} className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
                {submitting ? "Processing..." : paymentMethod === "COD" ? "Place order" : "Continue to payment"}
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>
            <Link
              href="/"
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-border px-4 py-3 text-sm font-semibold text-foreground transition hover:bg-muted"
            >
              Continue shopping <ArrowRight className="h-4 w-4" />
            </Link>
          </aside>
        </div>
      )}
    </main>
  );
}

