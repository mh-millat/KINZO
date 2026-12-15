"use client";

import StorefrontImage from "@/components/store/storefront-image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, Package, ShoppingBag, Trash2, ArrowRight, X } from "lucide-react";
import { showConfirm, showErrorToast, showSuccess } from "@/lib/sweetalert";
import { useStorefrontState } from "@/components/providers/storefront-state-provider";
import { BANGLADESH_DIVISIONS } from "@/lib/shipping/bangladesh-divisions";
import ArrivalCards from "@/components/shared/arrival-cards";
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
  categoryId?: string;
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

type AppliedCoupons = {
  coupons: { code: string; description?: string | null }[];
  cartSubtotalMinor: number;
  discountMinor: number;
  totalDiscountMinor: number;
  payableSubtotalMinor: number;
  couponDiscountBreakdown: { code: string; eligibleSubtotalMinor: number; discountMinor: number; itemDiscounts: { itemId: string; productName: string | null; discountMinor: number }[] }[];
  itemDiscountBreakdown: { productId: string; categoryId: string; lineSubtotalMinor: number; discountMinor: number; lineTotalMinor: number; couponDiscounts: { code: string; discountMinor: number }[] }[];
  skippedCodes?: string[];
};

type DeliveryQuote = { chargeMinor: number; zoneName: string };
type ActiveCoupon = {
  code: string;
  description: string | null;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: number;
  minOrderAmountMinor: number;
  maxDiscountAmountMinor: number | null;
  applicableScope: "ALL" | "CATEGORY" | "PRODUCT";
  categoryIds: string[];
  productIds: string[];
  appliesTo: string;
};

type RequiredAddressField = "fullName" | "phone" | "addressLine1" | "area" | "city" | "division";

function getAddressFieldError(field: RequiredAddressField, rawValue: string) {
  const value = rawValue.trim();
  if (!value) return "This field is required.";
  if (field === "fullName" && value.length < 2) return "Enter at least 2 characters.";
  if (field === "phone" && !/^(\+8801|8801|01)[3-9]\d{8}$/.test(value)) return "Enter a valid Bangladesh mobile number.";
  if (field === "addressLine1" && value.length < 5) return "Enter at least 5 characters.";
  if ((field === "area" || field === "city" || field === "division") && value.length < 2) return "Enter at least 2 characters.";
  return "";
}

function CartCheckoutHeader() {
  return (
    <header className="h-[60px] w-full min-w-0 max-w-full overflow-x-clip bg-[#2E287E] text-white sm:h-[74px]">
      <div className="mx-auto flex h-full min-w-0 max-w-[1240px] items-center gap-3 px-3 sm:gap-5 sm:px-6 lg:px-8">
        <Link href="/" className="shrink-0 text-lg font-extrabold tracking-wide text-white sm:text-[21px]">KINZO</Link>
        <span className="min-w-0 break-words text-xs font-medium leading-tight text-white/90 sm:text-sm">Cart &amp; Checkout</span>
      </div>
    </header>
  );
}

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
    categoryId: item.categoryId,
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
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupons | null>(null);
  const [couponError, setCouponError] = useState("");
  const [couponNotice, setCouponNotice] = useState("");
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [deliveryQuote, setDeliveryQuote] = useState<DeliveryQuote | null>(null);
  const [deliveryQuoteError, setDeliveryQuoteError] = useState(false);
  const [activeCoupons, setActiveCoupons] = useState<ActiveCoupon[]>([]);
  const [checkoutAttempted, setCheckoutAttempted] = useState(false);
  const [touchedAddressFields, setTouchedAddressFields] = useState<Partial<Record<RequiredAddressField, boolean>>>({});
  const autoClaimAttempted = useRef("");
  const [shippingAddress, setShippingAddress] = useState({
    fullName: "",
    phone: "",
    addressLine1: "",
    addressLine2: "",
    area: "",
    city: "",
    division: "Dhaka",
    postalCode: "",
    country: "Bangladesh" as const,
  });

  const cartCouponSignature = cart?.items
    .map((item) => `${item.productId ?? ""}:${item.categoryId ?? ""}:${item.quantity}:${item.unitPriceMinor}:${item.isAvailable ? 1 : 0}`)
    .sort()
    .join("|") ?? "";
  const previousCartCouponSignature = useRef<string | null>(null);

  useEffect(() => {
    const previous = previousCartCouponSignature.current;
    if (previous !== null && previous !== cartCouponSignature && appliedCoupon) {
      setAppliedCoupon(null);
      setCouponCode("");
      setCouponError("");
      setCouponNotice("");
    }
    previousCartCouponSignature.current = cartCouponSignature;
  }, [cartCouponSignature, appliedCoupon]);

  const addressError = (field: RequiredAddressField) =>
    checkoutAttempted || touchedAddressFields[field]
      ? getAddressFieldError(field, shippingAddress[field])
      : "";
  const touchAddressField = (field: RequiredAddressField) =>
    setTouchedAddressFields((current) => ({ ...current, [field]: true }));

  const eligibleCoupons = activeCoupons.filter((coupon) => cart?.items.some((item) =>
    item.isAvailable && item.productId && (
      coupon.applicableScope === "ALL" ||
      (coupon.applicableScope === "CATEGORY" && item.categoryId && coupon.categoryIds?.includes(item.categoryId)) ||
      (coupon.applicableScope === "PRODUCT" && coupon.productIds?.includes(item.productId))
    ),
  ));
  const hasAppliedCoupon = Boolean(appliedCoupon?.couponDiscountBreakdown.length);

  const applyCouponCodes = useCallback(async (requestedCodes: string[], allowPartial = false) => {
    if (applyingCoupon || !cart) return;
    setApplyingCoupon(true);
    setCouponError("");
    setCouponNotice("");
    setAppliedCoupon(null);
    try {
      const guestItems = isGuest ? cart.items.filter((item) => item.isAvailable && item.productId).map((item) => ({
        productId: item.productId!, variantId: item.variantId ?? null, quantity: item.quantity,
      })) : undefined;
      const response = await fetch("/api/cart/coupon", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ codes: requestedCodes, allowPartial, ...(guestItems ? { items: guestItems } : {}) }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success || !data?.result) throw new Error(data?.message || "Unable to apply this coupon.");
      setAppliedCoupon(data.result);
      if (Array.isArray(data.result.skippedCodes) && data.result.skippedCodes.length) {
        setCouponNotice(`Skipped offers that did not meet eligibility or minimum spend: ${data.result.skippedCodes.join(", ")}`);
      }
      try { window.localStorage.removeItem("claimedCouponCode"); } catch { /* Storage can be disabled by the browser. */ }
    } catch (error) {
      setCouponError(error instanceof Error ? error.message : "Unable to apply this coupon.");
    } finally {
      setApplyingCoupon(false);
    }
  }, [applyingCoupon, appliedCoupon, cart, isGuest]);

  const applyCouponCode = useCallback((code: string) => {
    const currentCodes = appliedCoupon?.coupons.map((coupon) => coupon.code) ?? [];
    const codes = [...new Set([...currentCodes, code.trim().toUpperCase()])];
    return applyCouponCodes(codes);
  }, [appliedCoupon, applyCouponCodes]);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/coupons/active", { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => { if (!cancelled && data?.success && Array.isArray(data.coupons)) setActiveCoupons(data.coupons); })
      .catch(() => { if (!cancelled) setActiveCoupons([]); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (loading || !cart) return;
    let claimed: string | null = null;
    try { claimed = window.localStorage.getItem("claimedCouponCode"); } catch { return; }
    if (!claimed) return;
    const attemptKey = `${claimed}:${cart.items.map((item) => `${item.productId}:${item.variantId ?? ""}:${item.quantity}`).join(",")}`;
    if (autoClaimAttempted.current === attemptKey) return;
    autoClaimAttempted.current = attemptKey;
    setCouponCode(claimed);
    void applyCouponCode(claimed);
  }, [applyCouponCode, cart, loading]);

  const loadCart = useCallback(async () => {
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
    void Promise.resolve().then(loadCart);
  }, [loadCart]);

  useEffect(() => {
    if (!cart) return;
    setCartCountDirect(cart.totalItems);
  }, [cart, setCartCountDirect]);

  useEffect(() => {
    const division = shippingAddress.division.trim();
    setDeliveryQuote(null);
    setDeliveryQuoteError(false);
    if (division.length < 2) {
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void fetch(`/api/shipping/quote?division=${encodeURIComponent(division)}`, { cache: "no-store" })
        .then((response) => response.json())
        .then((data) => {
          if (cancelled) return;
          if (data?.success && data.delivery) setDeliveryQuote(data.delivery);
          else setDeliveryQuoteError(true);
        })
        .catch(() => { if (!cancelled) { setDeliveryQuote(null); setDeliveryQuoteError(true); } });
    }, 250);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [shippingAddress.division]);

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
      setAppliedCoupon(null);
      setCart(buildGuestCartState(updateGuestCartItemQuantity(item._id, quantity)));
      return;
    }

    const previousCart = cart;
    setAppliedCoupon(null);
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
      setAppliedCoupon(null);
      setCart(buildGuestCartState(removeGuestCartItem(item._id)));
      return;
    }

    const previousCart = cart;
    setAppliedCoupon(null);
    const optimisticItems = cart.items.filter((current) => current._id !== item._id);
    setCart(recalculateCart(optimisticItems));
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
    } catch (error) {
      setCart(previousCart);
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

    if (isGuest) {
      setAppliedCoupon(null);
      clearGuestCartItems();
      setCart(buildGuestCartState([]));
      return;
    }

    const previousCart = cart;
    setAppliedCoupon(null);
    setCart(recalculateCart([]));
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
    } catch (error) {
      setCart(previousCart);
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
      <div className="min-h-screen min-w-0 max-w-full overflow-x-clip bg-[#F8FAFC]"><CartCheckoutHeader />
        <main className="mx-auto min-h-[50vh] w-full min-w-0 max-w-[1392px] overflow-x-clip px-3 py-10 sm:px-6 lg:px-8"><ArrivalCards layout="cart-rows" count={3} /></main>
      </div>
    );
  }

  if (pageError) {
    return (
      <div className="min-h-screen min-w-0 max-w-full overflow-x-clip bg-[#F8FAFC]"><CartCheckoutHeader />
        <main className="mx-auto min-h-[50vh] w-full min-w-0 max-w-[1392px] overflow-x-clip px-3 py-16 text-center sm:px-6 lg:px-8">
          <h1 className="text-2xl font-bold text-foreground">Unable to load cart</h1>
          <p className="mt-2 text-sm text-muted-foreground">{pageError}</p>
          <button type="button" onClick={() => { setPageError(""); setLoading(true); void loadCart(); }} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground">Try again</button>
        </main>
      </div>
    );
  }

  const handleCheckout = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (paymentMethod !== "COD") {
      await showErrorToast({ title: "Payment unavailable", text: "Online payment is coming soon. Please select Cash on Delivery." });
      return;
    }
    if (submitting || applyingCoupon) return;

    setCheckoutAttempted(true);
    const requiredAddressFields: RequiredAddressField[] = ["fullName", "phone", "addressLine1", "area", "city", "division"];
    const invalidAddressField = requiredAddressFields.find((field) => getAddressFieldError(field, shippingAddress[field]));
    if (invalidAddressField) {
      window.requestAnimationFrame(() => document.getElementById(`checkout-${invalidAddressField}`)?.focus());
      return;
    }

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
          couponCodes: appliedCoupon ? appliedCoupon.coupons.map((coupon) => coupon.code) : undefined,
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
    <div className="min-h-screen min-w-0 max-w-full overflow-x-clip bg-[#F8FAFC]">
      <CartCheckoutHeader />
      <main className="mx-auto min-h-[calc(100vh-60px)] w-full min-w-0 max-w-[1392px] overflow-x-clip px-3 py-6 sm:min-h-[calc(100vh-74px)] sm:px-6 sm:py-7 lg:px-8">
        {items.length === 0 ? (
          <>
            <h1 className="mb-5 text-[22px] font-bold tracking-tight text-[#111827]">Your cart (0 items)</h1>
            <section className="w-full min-w-0 max-w-full rounded-xl border border-[#E2E8F0] bg-white px-5 py-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EEF2FF] text-[#4F46E5]"><ShoppingBag className="h-6 w-6" /></div>
              <h2 className="mt-4 text-base font-semibold text-[#111827]">Your cart is empty</h2>
              <p className="mt-1.5 text-xs text-[#64748B]">Looks like you have not added anything to your cart yet.</p>
              <Link href="/" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#C2410C] px-4 py-2.5 text-xs font-semibold text-white">Continue shopping <ArrowRight className="h-3.5 w-3.5" /></Link>
            </section>
          </>
        ) : (
          <form onSubmit={handleCheckout} onInvalidCapture={() => setCheckoutAttempted(true)} className="grid w-full min-w-0 max-w-full grid-cols-1 items-start gap-5 sm:gap-6 lg:grid-cols-[minmax(0,1.85fr)_minmax(360px,1fr)]">
            <section className="min-w-0 max-w-full space-y-6 sm:space-y-7">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h1 className="text-[22px] font-bold tracking-tight text-[#111827]">Your cart ({cart?.totalItems ?? 0} {(cart?.totalItems ?? 0) === 1 ? "item" : "items"})</h1>
                  <button type="button" onClick={() => void clearCart()} disabled={clearing || !!busyId} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-[#64748B] transition hover:bg-white hover:text-[#C2410C] disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" />Clear cart</button>
                </div>
                {items.map((item) => {
                  const isBusy = busyId === item._id;
                  const variantDivider = item.variantId ? item.productNameSnapshot.lastIndexOf(" - ") : -1;
                  const productTitle = variantDivider > -1 ? item.productNameSnapshot.slice(0, variantDivider) : item.productNameSnapshot;
                  const variantName = variantDivider > -1 ? item.productNameSnapshot.slice(variantDivider + 3) : "";
                  return (
                    <article key={item._id} className="grid w-full min-w-0 max-w-full grid-cols-[64px_minmax(0,1fr)] gap-x-3 gap-y-2 rounded-xl border border-[#E2E8F0] bg-white p-3 sm:grid-cols-[84px_minmax(0,1fr)_auto] sm:items-center sm:gap-4 sm:p-4">
                      <div className="relative row-span-2 flex h-16 w-16 shrink-0 items-center justify-center self-center overflow-hidden rounded-xl bg-[#EEF2FF] sm:row-span-1 sm:h-[84px] sm:w-[84px]">
                        {item.imageSnapshot ? <StorefrontImage src={item.imageSnapshot} alt={item.productNameSnapshot} sizes="(max-width: 639px) 64px, 84px" className="object-cover" /> : <Package className="h-6 w-6 text-[#4F46E5]" />}
                      </div>
                      <div className="min-w-0 max-w-full flex-1">
                        <h2 className="break-words text-sm font-bold text-[#111827] [overflow-wrap:anywhere]">{productTitle}</h2>
                        <p className="mt-1 break-words text-xs text-[#64748B] [overflow-wrap:anywhere]">{variantName ? `${variantName} · ` : ""}Qty</p>
                        {!item.isAvailable && <p className="mt-1 text-[11px] text-[#C2410C]">{item.availabilityReason || "Currently unavailable"}</p>}
                        {item.isAvailable && item.availableQty <= 5 && <p className="mt-1 text-[11px] text-[#64748B]">Only {item.availableQty} available</p>}
                        <div className="mt-2 inline-flex h-9 max-w-full items-center rounded-lg border border-[#CBD5E1] bg-white">
                          <button type="button" aria-label="Decrease quantity" disabled={item.quantity <= 1 || item.availableQty < 1 || isBusy || !!busyId} onClick={() => void updateQuantity(item, item.quantity - 1)} className="grid h-8 w-9 place-items-center text-[#111827] hover:bg-[#F1F5F9] disabled:opacity-40"><Minus className="h-3 w-3" /></button>
                          <span className="min-w-7 text-center text-xs font-semibold tabular-nums text-[#111827]">{item.quantity}</span>
                          <button type="button" aria-label="Increase quantity" disabled={!item.isAvailable || item.quantity >= item.availableQty || isBusy || !!busyId} onClick={() => void updateQuantity(item, item.quantity + 1)} className="grid h-8 w-9 place-items-center text-[#111827] hover:bg-[#F1F5F9] disabled:opacity-40"><Plus className="h-3 w-3" /></button>
                        </div>
                      </div>
                      <div className="col-start-2 row-start-2 flex min-w-0 max-w-full flex-row items-center justify-between gap-2 sm:col-start-3 sm:row-start-1 sm:flex-col sm:items-end sm:self-stretch">
                        <span className="whitespace-nowrap text-sm font-bold text-[#111827] sm:pt-1">{money(item.unitPriceMinor * item.quantity)}</span>
                        <button type="button" aria-label={`Remove ${item.productNameSnapshot}`} title="Remove item" disabled={isBusy || !!busyId || clearing} onClick={() => void removeItem(item)} className="mt-auto rounded-lg p-1.5 text-[#94A3B8] transition hover:bg-[#F1F5F9] hover:text-[#C2410C] disabled:opacity-40"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </article>
                  );
                })}
              </div>

              <section className="min-w-0 max-w-full space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-[#111827]">Delivery details</h2>
                  {isGuest && <div className="flex items-center gap-2 text-[11px] text-[#64748B]">Checking out as Guest <Link href="/login?next=%2Fcart" className="font-semibold text-[#4F46E5] hover:underline">Sign in</Link></div>}
                </div>
                <div className="w-full min-w-0 max-w-full space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-3 sm:space-y-4 sm:p-5">
                  <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                    <label className="block min-w-0" htmlFor="checkout-fullName">
                      <span className="mb-1 block text-[10px] font-medium text-[#475569] sm:text-xs">Full name <span className="text-[#C2410C]">*</span></span>
                      <input id="checkout-fullName" required minLength={2} maxLength={150} autoComplete="name" placeholder="Full name" value={shippingAddress.fullName} onBlur={() => touchAddressField("fullName")} onChange={(e) => setShippingAddress((v) => ({ ...v, fullName: e.target.value }))} aria-invalid={Boolean(addressError("fullName"))} aria-describedby={addressError("fullName") ? "checkout-fullName-error" : undefined} className="h-9 min-h-[36px] w-full min-w-0 max-w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#111827] outline-none placeholder:text-[#858B95] focus:border-[#4F46E5] aria-invalid:border-[#DC2626] sm:h-11 sm:min-h-[42px] sm:text-sm" />
                      {addressError("fullName") && <span id="checkout-fullName-error" role="alert" className="mt-1 block text-[10px] text-[#B91C1C]">{addressError("fullName")}</span>}
                    </label>
                    <label className="block min-w-0" htmlFor="checkout-phone">
                      <span className="mb-1 block text-[10px] font-medium text-[#475569] sm:text-xs">Phone <span className="text-[#C2410C]">*</span></span>
                      <input id="checkout-phone" required type="tel" pattern="(\+8801|8801|01)[3-9][0-9]{8}" title="Enter a valid Bangladesh mobile number, such as 01XXXXXXXXX." autoComplete="tel" placeholder="01XXXXXXXXX" value={shippingAddress.phone} onBlur={() => touchAddressField("phone")} onChange={(e) => setShippingAddress((v) => ({ ...v, phone: e.target.value }))} aria-invalid={Boolean(addressError("phone"))} aria-describedby={addressError("phone") ? "checkout-phone-error" : undefined} className="h-9 min-h-[36px] w-full min-w-0 max-w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#111827] outline-none placeholder:text-[#858B95] focus:border-[#4F46E5] aria-invalid:border-[#DC2626] sm:h-11 sm:min-h-[42px] sm:text-sm" />
                      {addressError("phone") && <span id="checkout-phone-error" role="alert" className="mt-1 block text-[10px] text-[#B91C1C]">{addressError("phone")}</span>}
                    </label>
                  </div>
                  <label className="block min-w-0" htmlFor="checkout-addressLine1">
                    <span className="mb-1 block text-[10px] font-medium text-[#475569] sm:text-xs">Address line <span className="text-[#C2410C]">*</span></span>
                    <input id="checkout-addressLine1" required minLength={5} maxLength={250} autoComplete="street-address" placeholder="House, road, building" value={shippingAddress.addressLine1} onBlur={() => touchAddressField("addressLine1")} onChange={(e) => setShippingAddress((v) => ({ ...v, addressLine1: e.target.value }))} aria-invalid={Boolean(addressError("addressLine1"))} aria-describedby={addressError("addressLine1") ? "checkout-addressLine1-error" : undefined} className="h-9 min-h-[36px] w-full min-w-0 max-w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#111827] outline-none placeholder:text-[#858B95] focus:border-[#4F46E5] aria-invalid:border-[#DC2626] sm:h-11 sm:min-h-[42px] sm:text-sm" />
                    {addressError("addressLine1") && <span id="checkout-addressLine1-error" role="alert" className="mt-1 block text-[10px] text-[#B91C1C]">{addressError("addressLine1")}</span>}
                  </label>
                  <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                    <label className="block min-w-0" htmlFor="checkout-area">
                      <span className="mb-1 block text-[10px] font-medium text-[#475569] sm:text-xs">Area <span className="text-[#C2410C]">*</span></span>
                      <input id="checkout-area" required minLength={2} maxLength={100} placeholder="Area / Thana" value={shippingAddress.area} onBlur={() => touchAddressField("area")} onChange={(e) => setShippingAddress((v) => ({ ...v, area: e.target.value }))} aria-invalid={Boolean(addressError("area"))} aria-describedby={addressError("area") ? "checkout-area-error" : undefined} className="h-9 min-h-[36px] w-full min-w-0 max-w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#111827] outline-none placeholder:text-[#858B95] focus:border-[#4F46E5] aria-invalid:border-[#DC2626] sm:h-11 sm:min-h-[42px] sm:text-sm" />
                      {addressError("area") && <span id="checkout-area-error" role="alert" className="mt-1 block text-[10px] text-[#B91C1C]">{addressError("area")}</span>}
                    </label>
                    <label className="block min-w-0" htmlFor="checkout-city">
                      <span className="mb-1 block text-[10px] font-medium text-[#475569] sm:text-xs">City <span className="text-[#C2410C]">*</span></span>
                      <input id="checkout-city" required minLength={2} maxLength={100} placeholder="City" value={shippingAddress.city} onBlur={() => touchAddressField("city")} onChange={(e) => setShippingAddress((v) => ({ ...v, city: e.target.value }))} aria-invalid={Boolean(addressError("city"))} aria-describedby={addressError("city") ? "checkout-city-error" : undefined} className="h-9 min-h-[36px] w-full min-w-0 max-w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#111827] outline-none placeholder:text-[#858B95] focus:border-[#4F46E5] aria-invalid:border-[#DC2626] sm:h-11 sm:min-h-[42px] sm:text-sm" />
                      {addressError("city") && <span id="checkout-city-error" role="alert" className="mt-1 block text-[10px] text-[#B91C1C]">{addressError("city")}</span>}
                    </label>
                  </div>
                  <div className={`grid min-w-0 grid-cols-1 gap-3 sm:gap-4 ${isGuest ? "sm:grid-cols-2" : ""}`}>
                    <label className="block min-w-0" htmlFor="checkout-division">
                      <span className="mb-1 block text-[10px] font-medium text-[#475569] sm:text-xs">Division <span className="text-[#C2410C]">*</span></span>
                      <select id="checkout-division" required aria-label="Division" value={shippingAddress.division} onBlur={() => touchAddressField("division")} onChange={(e) => setShippingAddress((v) => ({ ...v, division: e.target.value }))} aria-invalid={Boolean(addressError("division"))} aria-describedby={addressError("division") ? "checkout-division-error" : undefined} className="h-9 min-h-[36px] w-full min-w-0 max-w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#111827] outline-none focus:border-[#4F46E5] aria-invalid:border-[#DC2626] sm:h-11 sm:min-h-[42px] sm:text-sm">
                        {BANGLADESH_DIVISIONS.map((division) => <option key={division} value={division}>{division}</option>)}
                      </select>
                      {addressError("division") && <span id="checkout-division-error" role="alert" className="mt-1 block text-[10px] text-[#B91C1C]">{addressError("division")}</span>}
                    </label>
                    {isGuest && <label className="block min-w-0" htmlFor="checkout-guestEmail">
                      <span className="mb-1 block text-[10px] font-medium text-[#475569] sm:text-xs">Email <span className="text-[#64748B]">(optional)</span></span>
                      <input id="checkout-guestEmail" type="email" autoComplete="email" placeholder="Email (optional)" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} className="h-9 min-h-[36px] w-full min-w-0 max-w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#111827] outline-none placeholder:text-[#858B95] focus:border-[#4F46E5] sm:h-11 sm:min-h-[42px] sm:text-sm" />
                    </label>}
                  </div>
                  <details className="group text-xs text-[#64748B]">
                    <summary className="cursor-pointer font-medium text-[#475569]">Additional address details (optional)</summary>
                    <div className="mt-3 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                      <input maxLength={250} placeholder="Address line 2 (optional)" value={shippingAddress.addressLine2} onChange={(e) => setShippingAddress((v) => ({ ...v, addressLine2: e.target.value }))} className="h-9 min-h-[36px] w-full min-w-0 max-w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#111827] outline-none placeholder:text-[#858B95] focus:border-[#4F46E5] sm:h-11 sm:min-h-[42px] sm:text-sm" />
                      <input maxLength={20} placeholder="Postal code (optional)" value={shippingAddress.postalCode} onChange={(e) => setShippingAddress((v) => ({ ...v, postalCode: e.target.value }))} className="h-9 min-h-[36px] w-full min-w-0 max-w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#111827] outline-none placeholder:text-[#858B95] focus:border-[#4F46E5] sm:h-11 sm:min-h-[42px] sm:text-sm" />
                    </div>
                  </details>
                  <div className="border-t border-[#E2E8F0] pt-3">
                    <h3 className="text-sm font-semibold text-[#111827]">Payment <span className="text-[#C2410C]">*</span></h3>
                    <div className="mt-2 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                      <label className={`flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-dashed px-3 py-2 text-xs transition ${paymentMethod === "COD" ? "border-[#4F46E5] bg-[#EEF2FF]" : "border-[#CBD5E1] bg-white hover:border-[#4F46E5]"}`}>
                        <input required type="radio" name="paymentMethod" value="COD" checked={paymentMethod === "COD"} onChange={() => setPaymentMethod("COD")} className="h-3.5 w-3.5 shrink-0 accent-[#4F46E5]" />
                        <span className="min-w-0 break-words font-medium text-[#111827]">Cash on Delivery</span>
                      </label>
                      <label aria-disabled="true" className="flex min-h-11 min-w-0 cursor-not-allowed items-center gap-2 rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs opacity-60">
                        <input type="radio" name="paymentMethodComingSoon" value="SSLCOMMERZ" disabled aria-disabled="true" className="h-3.5 w-3.5 shrink-0 accent-[#4F46E5]" />
                        <span className="min-w-0 flex-1 break-words font-medium text-[#111827]">SSLCOMMERZ (online)</span>
                        <span className="shrink-0 rounded-full bg-[#E2E8F0] px-2 py-1 text-[10px] font-semibold text-[#64748B]">Coming Soon</span>
                      </label>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="checkout-note" className="mb-1.5 block text-xs font-medium text-[#475569]">Order note (optional)</label>
                    <textarea id="checkout-note" rows={2} maxLength={1000} value={customerNote} onChange={(e) => setCustomerNote(e.target.value)} placeholder="Delivery instructions" className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#111827] outline-none placeholder:text-[#858B95] focus:border-[#4F46E5]" />
                  </div>
                </div>
              </section>
            </section>

            <aside className="h-fit w-full min-w-0 max-w-full rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-5 lg:sticky lg:top-6">
              <h2 className="break-words text-lg font-bold text-[#111827]">Order summary</h2>
              <div className="mt-4 flex items-center justify-between text-sm text-[#334155]"><span>Subtotal</span><span className="font-bold text-[#111827]">{money(appliedCoupon?.cartSubtotalMinor ?? cart?.subtotalMinor ?? 0)}</span></div>
              {(cart?.unavailableItemsCount ?? 0) > 0 && <div className="mt-2 flex justify-between text-xs text-[#C2410C]"><span>Unavailable items</span><span>{cart?.unavailableItemsCount}</span></div>}

              {(eligibleCoupons.length > 0 || hasAppliedCoupon) && <div className="mt-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#111827]">Coupons</h3>
                  {appliedCoupon && <button type="button" onClick={() => { setAppliedCoupon(null); setCouponCode(""); setCouponError(""); setCouponNotice(""); }} className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] hover:text-[#C2410C]"><X className="h-3 w-3" />Remove</button>}
                </div>
                <div className="mt-2 flex min-w-0 max-w-full gap-2">
                  <input id="checkout-coupon" aria-label="Coupon code" value={couponCode} disabled={applyingCoupon} onChange={(event) => { setCouponCode(event.target.value); setCouponError(""); setCouponNotice(""); setAppliedCoupon(null); }} placeholder="Enter coupon code" maxLength={50} className="h-10 min-w-0 max-w-full flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#111827] outline-none placeholder:text-[#858B95] focus:border-[#4F46E5]" />
                  <button type="button" onClick={() => void applyCouponCode(couponCode)} disabled={applyingCoupon || !couponCode.trim()} className="shrink-0 rounded-lg border border-[#C7D2FE] px-3 text-xs font-semibold text-[#4338CA] disabled:opacity-50">{applyingCoupon ? "Applying…" : "Apply"}</button>
                </div>
                {couponError && <p role="alert" className="mt-2 text-[11px] text-[#B91C1C]">{couponError}</p>}
                {couponNotice && <p role="status" className="mt-2 text-[11px] text-[#64748B]">{couponNotice}</p>}
                {eligibleCoupons.length > 0 && <div className="mt-2 space-y-1.5">
                  {eligibleCoupons.map((coupon) => {
                    const applied = appliedCoupon?.couponDiscountBreakdown.find((entry) => entry.code === coupon.code);
                    const minSpendNotMet = (cart?.subtotalMinor ?? 0) < coupon.minOrderAmountMinor;
                    return <div key={coupon.code} className={`flex min-w-0 max-w-full flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed px-3 py-2 ${applied ? "border-[#818CF8] bg-[#EEF2FF]" : "border-[#CBD5E1] bg-[#F8FAFC]"}`}>
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-[11px] font-semibold text-[#111827] [overflow-wrap:anywhere]">{coupon.code} · {coupon.discountType === "PERCENTAGE" ? `${coupon.discountValue}% OFF` : `${money(coupon.discountValue)} OFF`}</p>
                        <p className="break-words text-[10px] text-[#64748B] [overflow-wrap:anywhere]">{minSpendNotMet ? "Min spend not met" : `Min ${money(coupon.minOrderAmountMinor)}`}{coupon.maxDiscountAmountMinor ? ` · Max ${money(coupon.maxDiscountAmountMinor)}` : ""} · {coupon.appliesTo}</p>
                      </div>
                      {applied ? <span className="shrink-0 whitespace-nowrap text-[10px] font-bold text-green-700">Applied −{money(applied.discountMinor)}</span> : <button type="button" onClick={() => { setCouponCode(coupon.code); void applyCouponCode(coupon.code); }} disabled={applyingCoupon} className="shrink-0 rounded-md px-2 py-1 text-[10px] font-semibold text-[#4338CA] hover:bg-[#E0E7FF] disabled:opacity-50">Claim &amp; Apply</button>}
                    </div>;
                  })}
                  <button type="button" onClick={() => void applyCouponCodes(eligibleCoupons.map((coupon) => coupon.code), true)} disabled={applyingCoupon} className="w-full rounded-lg border border-[#C7D2FE] bg-white px-3 py-2.5 text-xs font-semibold text-[#4338CA] hover:bg-[#EEF2FF] disabled:opacity-50">{applyingCoupon ? "Applying eligible coupons…" : "Claim & Apply Eligible Coupons"}</button>
                </div>}
              </div>}

              {appliedCoupon?.couponDiscountBreakdown.map((coupon) => <div key={coupon.code} className="mt-2 min-w-0 space-y-1 text-xs text-green-700">
                <div className="flex items-center justify-between"><span>{coupon.code}</span><span>−{money(coupon.discountMinor)}</span></div>
                {coupon.itemDiscounts.map((item, index) => <p key={`${coupon.code}:${item.itemId}:${index}`} className="break-words pl-2 text-[10px] text-[#64748B] [overflow-wrap:anywhere]">{item.productName ?? "Eligible item"}: −{money(item.discountMinor)}</p>)}
              </div>)}
              {appliedCoupon && <div className="mt-2 flex items-center justify-between text-xs"><span className="font-semibold text-[#334155]">Total discount</span><span className="font-bold text-green-700">−{money(appliedCoupon.totalDiscountMinor)}</span></div>}

              <div className="mt-4 space-y-2 border-t border-[#E2E8F0] pt-3 text-sm">
                <div className="flex min-w-0 items-start justify-between gap-3 text-[#334155]"><span className="min-w-0 break-words">Delivery ({shippingAddress.division || "Division"})</span><span className="shrink-0 font-semibold text-[#111827]">{deliveryQuote ? money(deliveryQuote.chargeMinor) : deliveryQuoteError ? "Unavailable" : "Calculating…"}</span></div>
                <div className="flex min-w-0 items-center justify-between gap-3 text-[#334155]"><span>Tax</span><span className="shrink-0 font-semibold text-[#111827]">{money(0)}</span></div>
                <div className="flex min-w-0 items-start justify-between gap-3 border-t border-[#E2E8F0] pt-3 text-base font-bold text-[#111827]"><span className="min-w-0 break-words">Estimated total</span><span className="shrink-0 text-[#C2410C]">{deliveryQuote ? money((appliedCoupon?.payableSubtotalMinor ?? cart?.subtotalMinor ?? 0) + deliveryQuote.chargeMinor) : "—"}</span></div>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-[#64748B]">{deliveryQuoteError ? "Delivery quote is unavailable. Change the division and try again." : "Final price is recalculated by the server at order time."}</p>
              <button type="submit" disabled={submitting || applyingCoupon || loading || clearing || !!busyId || !cart?.availableItemsCount || !!cart?.unavailableItemsCount} className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#C2410C] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#9A3412] disabled:cursor-not-allowed disabled:opacity-50">
                {submitting ? "Placing order…" : paymentMethod === "SSLCOMMERZ" ? "Proceed to online payment" : "Place order"}<ArrowRight className="h-4 w-4" />
              </button>
              <Link href="/" className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#CBD5E1] px-4 py-2.5 text-xs font-semibold text-[#334155] transition hover:bg-[#F8FAFC]">Continue shopping <ArrowRight className="h-3.5 w-3.5" /></Link>
            </aside>
          </form>
        )}
      </main>
    </div>
  );
}

