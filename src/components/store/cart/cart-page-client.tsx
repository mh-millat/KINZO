"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, Package, ShoppingBag, Trash2, ArrowRight, RefreshCw } from "lucide-react";
import { showConfirm, showErrorToast, showSuccess } from "@/lib/sweetalert";
import { useStorefrontState } from "@/components/providers/storefront-state-provider";
import {
  clearGuestCartItems,
  readGuestCartItems,
  removeGuestCartItem,
  updateGuestCartItemQuantity,
  type GuestCartItem,
} from "@/lib/cart/guest-cart.client";

type CartItem = {
  _id: string;
  productId?: string;
  variantId?: string | null;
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

function buildGuestCartState(guestItems: GuestCartItem[]): Cart {
  const items: CartItem[] = guestItems.map((item) => ({
    _id: item._id,
    productId: item.productId,
    variantId: item.variantId ?? null,
    quantity: item.quantity,
    unitPriceMinor: item.unitPriceMinor,
    productNameSnapshot: item.productNameSnapshot,
    imageSnapshot: item.imageSnapshot ?? null,
    isAvailable: item.availableQty > 0,
    availabilityReason: item.availableQty > 0 ? null : "Out of stock",
    availableQty: item.availableQty,
  }));

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const availableItemsCount = items.filter((item) => item.isAvailable).length;
  const unavailableItemsCount = items.length - availableItemsCount;
  const subtotalMinor = items.reduce(
    (sum, item) => sum + item.unitPriceMinor * item.quantity,
    0,
  );

  return {
    items,
    totalItems,
    availableItemsCount,
    unavailableItemsCount,
    subtotalMinor,
  };
}

export default function CartPageClient() {
  const router = useRouter();
  const { setCartCountDirect } = useStorefrontState();
  const [cart, setCart] = useState<Cart | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "SSLCOMMERZ">("COD");
  const [guestEmail, setGuestEmail] = useState("");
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
        setIsGuest(true);
        setCart(buildGuestCartState(readGuestCartItems()));
        return;
      }

      if (!response.ok || !data?.success || !data.cart) {
        throw new Error(data?.message || "Could not load your cart.");
      }

      setIsGuest(false);

      const guestItems = readGuestCartItems();
      if (guestItems.length > 0) {
        let syncedAny = false;
        for (const guestItem of guestItems) {
          const syncResponse = await fetch("/api/cart", {
            method: "POST",
            credentials: "same-origin",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: JSON.stringify({
              productId: guestItem.productId,
              ...(guestItem.variantId ? { variantId: guestItem.variantId } : {}),
              quantity: guestItem.quantity,
            }),
          });
          if (syncResponse.ok) {
            syncedAny = true;
          }
        }
        clearGuestCartItems();

        if (syncedAny) {
          const refreshed = await fetch("/api/cart", {
            method: "GET",
            credentials: "same-origin",
            headers: { Accept: "application/json" },
            cache: "no-store",
          });
          const refreshedData = (await refreshed.json().catch(() => null)) as ApiResponse | null;
          if (refreshed.ok && refreshedData?.success && refreshedData.cart) {
            setCart(refreshedData.cart);
            return;
          }
        }
      }

      setCart(data.cart);
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Could not load your cart.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCart();
  }, [loadCart]);

  useEffect(() => {
    if (!cart) return;
    setCartCountDirect(cart.totalItems);
  }, [cart, setCartCountDirect]);

  const recalculateCart = (items: CartItem[]): Cart => {
    const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);
    const availableItemsCount = items.filter((i) => i.isAvailable).length;
    const unavailableItemsCount = items.length - availableItemsCount;
    const subtotalMinor = items.reduce(
      (sum, i) => sum + i.unitPriceMinor * i.quantity,
      0,
    );
    return {
      items,
      totalItems,
      availableItemsCount,
      unavailableItemsCount,
      subtotalMinor,
    };
  };

  const updateQuantity = async (item: CartItem, quantity: number) => {
    if (quantity < 1 || quantity > item.availableQty || !cart) return;

    if (isGuest) {
      setCart(buildGuestCartState(updateGuestCartItemQuantity(item._id, quantity)));
      return;
    }

    const previousCart = cart;
    const optimisticItems = cart.items.map((current) =>
      current._id === item._id ? { ...current, quantity } : current,
    );
    setCart(recalculateCart(optimisticItems));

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
      setCart(previousCart);
      await showErrorToast({
        title: "Could not update quantity",
        text: error instanceof Error ? error.message : "Please try again.",
      });
    }
  };

  const removeItem = async (item: CartItem) => {
    if (!cart) return;

    if (isGuest) {
      setCart(buildGuestCartState(removeGuestCartItem(item._id)));
      return;
    }

    const previousCart = cart;
    const optimisticItems = cart.items.filter((current) => current._id !== item._id);
    setCart(recalculateCart(optimisticItems));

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
    } catch (error) {
      setCart(previousCart);
      await showErrorToast({
        title: "Could not remove item",
        text: error instanceof Error ? error.message : "Please try again.",
      });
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

    if (isGuest) {
      clearGuestCartItems();
      setCart(buildGuestCartState([]));
      return;
    }

    const previousCart = cart;
    setCart(recalculateCart([]));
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
    } catch (error) {
      setCart(previousCart);
      await showErrorToast({
        title: "Could not clear cart",
        text: error instanceof Error ? error.message : "Please try again.",
      });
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
      const guestItemsPayload = isGuest
        ? cart.items
            .filter((item) => item.isAvailable && item.productId)
            .map((item) => ({
              productId: item.productId!,
              variantId: item.variantId ?? null,
              quantity: item.quantity,
            }))
        : undefined;

      const response = await fetch("/api/orders", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          shippingAddress,
          paymentMethod,
          guestEmail: isGuest ? guestEmail.trim() || null : undefined,
          items: guestItemsPayload,
          customerNote: customerNote.trim() || null,
        }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.success || !data?.order?.orderId) {
        throw new Error(data?.message || "Could not create your order.");
      }

      if (isGuest) {
        clearGuestCartItems();
        setCartCountDirect(0);
      }

      if (paymentMethod === "COD") {
        await showSuccess({ title: "Order placed successfully", text: "Your order number is " + data.order.orderNumber });
        router.push(isGuest ? "/" : "/account");
        return;
      }

      const sessionResponse = await fetch("/api/payments/sslcommerz/session", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ orderId: data.order.orderId }),
      });
      const sessionData = await sessionResponse.json().catch(() => null);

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
    <main className="mx-auto min-h-[60vh] max-w-6xl px-4 py-6 sm:py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">Your shopping bag</p>
          <h1 className="mt-0.5 text-xl font-bold tracking-tight text-foreground sm:text-2xl">Shopping Cart</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {cart?.totalItems ?? 0} {cart?.totalItems === 1 ? "item" : "items"} in your cart
          </p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={() => void clearCart()}
            disabled={clearing || !!busyId}
            className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-secondary disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {clearing ? "Clearing..." : "Clear cart"}
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <section className="glass-card rounded-2xl px-5 py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <ShoppingBag className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-foreground">Your cart is empty</h2>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Looks like you have not added anything to your cart yet.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground transition hover:bg-secondary"
          >
            Continue shopping <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </section>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
          <section className="space-y-2.5">
            {items.map((item) => {
              const isBusy = busyId === item._id;

              return (
                <article
                  key={item._id}
                  className="glass-card flex items-center gap-3 rounded-2xl p-3"
                >
                  <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted">
                    {item.imageSnapshot ? (
                      <Image
                        src={item.imageSnapshot}
                        alt={item.productNameSnapshot}
                        fill
                        unoptimized
                        sizes="64px"
                        className="object-cover"
                      />
                    ) : (
                      <Package className="h-6 w-6 text-muted-foreground" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-xs font-semibold text-foreground sm:text-sm">
                      {item.productNameSnapshot}
                    </h2>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {money(item.unitPriceMinor)} each
                    </p>

                    {!item.isAvailable && (
                      <p className="mt-1 text-[11px] text-secondary">
                        {item.availabilityReason || "Currently unavailable"}
                      </p>
                    )}

                    {item.isAvailable && item.availableQty <= 5 && (
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Only {item.availableQty} available
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <div className="flex items-center rounded-lg border border-border bg-background/50">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        disabled={item.quantity <= 1 || item.availableQty < 1 || isBusy || !!busyId}
                        onClick={() => void updateQuantity(item, item.quantity - 1)}
                        className="p-1.5 text-foreground hover:bg-muted disabled:opacity-40"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="min-w-7 text-center text-xs font-semibold tabular-nums text-foreground">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={!item.isAvailable || item.quantity >= item.availableQty || isBusy || !!busyId}
                        onClick={() => void updateQuantity(item, item.quantity + 1)}
                        className="p-1.5 text-foreground hover:bg-muted disabled:opacity-40"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-primary">
                        {money(item.unitPriceMinor * item.quantity)}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${item.productNameSnapshot}`}
                        title="Remove item"
                        disabled={isBusy || !!busyId || clearing}
                        onClick={() => void removeItem(item)}
                        className="rounded-lg p-1 text-muted-foreground transition hover:bg-muted hover:text-secondary disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          <aside className="glass-card h-fit rounded-2xl p-4">
            <h2 className="text-sm font-semibold text-foreground">Order summary</h2>
            <div className="mt-3 flex justify-between text-xs text-muted-foreground">
              <span>Available items</span>
              <span>{cart?.availableItemsCount ?? 0}</span>
            </div>
            {(cart?.unavailableItemsCount ?? 0) > 0 && (
              <div className="mt-1.5 flex justify-between text-xs text-secondary">
                <span>Unavailable items</span>
                <span>{cart?.unavailableItemsCount}</span>
              </div>
            )}
            <div className="mt-3 border-t border-border pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">Subtotal</span>
                <span className="text-base font-bold text-primary">
                  {money(cart?.subtotalMinor ?? 0)}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                Delivery charges and any applicable discounts are calculated at checkout.
              </p>
            </div>
            {isGuest && (
              <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-primary/25 bg-primary/10 px-3 py-2 text-[11px]">
                <span className="text-foreground/90">Checking out as Guest</span>
                <Link
                  href="/login?next=%2Fcart"
                  className="font-semibold text-primary hover:underline"
                >
                  Sign in instead
                </Link>
              </div>
            )}
            <form onSubmit={handleCheckout} className="mt-4 space-y-3">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">Shipping address</h3>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Enter your delivery address.</p>
              </div>

              <input required minLength={2} maxLength={150} autoComplete="name" placeholder="Full name" value={shippingAddress.fullName} onChange={(e) => setShippingAddress((v) => ({ ...v, fullName: e.target.value }))} className="w-full rounded-xl border border-border bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-primary" />
              <input required type="tel" autoComplete="tel" placeholder="Phone (01XXXXXXXXX)" value={shippingAddress.phone} onChange={(e) => setShippingAddress((v) => ({ ...v, phone: e.target.value }))} className="w-full rounded-xl border border-border bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-primary" />
              {isGuest && (
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="Email (optional, for order updates)"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-primary"
                />
              )}
              <input required minLength={5} maxLength={250} autoComplete="street-address" placeholder="Address line 1 / House, Road" value={shippingAddress.addressLine1} onChange={(e) => setShippingAddress((v) => ({ ...v, addressLine1: e.target.value }))} className="w-full rounded-xl border border-border bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-primary" />
              <input maxLength={250} placeholder="Address line 2 (optional)" value={shippingAddress.addressLine2} onChange={(e) => setShippingAddress((v) => ({ ...v, addressLine2: e.target.value }))} className="w-full rounded-xl border border-border bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-primary" />

              <div className="grid grid-cols-2 gap-2">
                <input required minLength={2} maxLength={100} placeholder="Area / Thana" value={shippingAddress.area} onChange={(e) => setShippingAddress((v) => ({ ...v, area: e.target.value }))} className="min-w-0 rounded-xl border border-border bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-primary" />
                <input required minLength={2} maxLength={100} placeholder="City" value={shippingAddress.city} onChange={(e) => setShippingAddress((v) => ({ ...v, city: e.target.value }))} className="min-w-0 rounded-xl border border-border bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-primary" />
                <input required minLength={2} maxLength={100} placeholder="District" value={shippingAddress.district} onChange={(e) => setShippingAddress((v) => ({ ...v, district: e.target.value }))} className="min-w-0 rounded-xl border border-border bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-primary" />
                <input maxLength={20} placeholder="Postal code (optional)" value={shippingAddress.postalCode} onChange={(e) => setShippingAddress((v) => ({ ...v, postalCode: e.target.value }))} className="min-w-0 rounded-xl border border-border bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-primary" />
              </div>

              <div className="border-t border-border pt-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">Payment method</h3>
                <div className="mt-2 grid gap-2">
                  <label className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border p-2.5 text-xs transition ${paymentMethod === "COD" ? "border-primary bg-primary/10" : "border-border bg-background/40 hover:border-primary/40"}`}>
                    <span className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="COD"
                        checked={paymentMethod === "COD"}
                        onChange={() => setPaymentMethod("COD")}
                        className="h-3.5 w-3.5 accent-primary"
                      />
                      <span className="font-medium text-foreground">Cash on Delivery</span>
                    </span>
                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                      COD
                    </span>
                  </label>

                  <label className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border p-2.5 text-xs transition ${paymentMethod === "SSLCOMMERZ" ? "border-secondary bg-secondary/10" : "border-border bg-background/40 hover:border-secondary/40"}`}>
                    <span className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="SSLCOMMERZ"
                        checked={paymentMethod === "SSLCOMMERZ"}
                        onChange={() => setPaymentMethod("SSLCOMMERZ")}
                        className="h-3.5 w-3.5 accent-secondary"
                      />
                      <span className="text-[11px] font-medium text-foreground">
                        Online Payment (SSLCOMMERZ · Cards / bKash / Nagad / Rocket)
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full bg-secondary/15 px-2 py-0.5 text-[10px] font-semibold text-secondary">
                      Instant
                    </span>
                  </label>
                </div>
              </div>

              <div>
                <label htmlFor="checkout-note" className="mb-1.5 block text-[11px] font-medium text-foreground">Order note (optional)</label>
                <textarea id="checkout-note" rows={2} maxLength={1000} value={customerNote} onChange={(e) => setCustomerNote(e.target.value)} placeholder="Delivery instructions" className="w-full rounded-xl border border-border bg-background/60 px-3 py-2 text-xs text-foreground outline-none focus:border-primary" />
              </div>

              <button type="submit" disabled={submitting || loading || clearing || !!busyId || !cart?.availableItemsCount || !!cart?.unavailableItemsCount} className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50">
                {submitting
                  ? "Processing..."
                  : paymentMethod === "SSLCOMMERZ"
                    ? "Proceed to SSLCommerz Payment"
                    : "Place order (COD)"}
                {!submitting && <ArrowRight className="h-3.5 w-3.5" />}
              </button>
            </form>
            <Link
              href="/"
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-border px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
            >
              Continue shopping <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </aside>
        </div>
      )}
    </main>
  );
}

