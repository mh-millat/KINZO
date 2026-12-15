"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  addGuestCartItem,
  readGuestCartItems,
} from "@/lib/cart/guest-cart.client";
import { showErrorToast } from "@/lib/sweetalert";

export type OptimisticAddToCartInput = {
  productId: string;
  categoryId?: string;
  variantId?: string;
  quantity: number;
  unitPriceMinor: number;
  productNameSnapshot: string;
  imageSnapshot?: string | null;
  availableQty: number;
};

type StorefrontStateContextValue = {
  isAuthenticated: boolean;
  cartCount: number;
  wishlistIds: Set<string>;
  wishlistCount: number;
  setCartCountDirect: (count: number) => void;
  setWishlistIdsFromServer: (ids: string[]) => void;
  refreshCartCount: () => Promise<void>;
  optimisticAddToCart: (input: OptimisticAddToCartInput) => Promise<boolean>;
  optimisticToggleWishlist: (productId: string) => Promise<boolean>;
};

const StorefrontStateContext = createContext<StorefrontStateContextValue | null>(null);

export function StorefrontStateProvider({
  children,
  initialIsAuthenticated = false,
  initialCartCount = 0,
  initialWishlistIds = [],
}: {
  children: React.ReactNode;
  initialIsAuthenticated?: boolean;
  initialCartCount?: number;
  initialWishlistIds?: string[];
}) {
  const router = useRouter();
  const [cartCount, setCartCount] = useState(initialCartCount);
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(
    () => new Set(initialWishlistIds),
  );

  useEffect(() => {
    if (initialIsAuthenticated) {
      setCartCount(initialCartCount);
      setWishlistIds(new Set(initialWishlistIds));
    } else {
      const guestCount = readGuestCartItems().reduce((sum, item) => sum + item.quantity, 0);
      setCartCount(guestCount);
      setWishlistIds(new Set());
    }
  }, [initialIsAuthenticated, initialCartCount, initialWishlistIds]);

  const setCartCountDirect = useCallback((count: number) => {
    setCartCount(Math.max(0, count));
  }, []);

  const setWishlistIdsFromServer = useCallback((ids: string[]) => {
    setWishlistIds(new Set(ids));
  }, []);

  const refreshCartCount = useCallback(async () => {
    if (!initialIsAuthenticated) {
      const guestCount = readGuestCartItems().reduce((sum, item) => sum + item.quantity, 0);
      setCartCount(guestCount);
      return;
    }

    try {
      const res = await fetch("/api/cart", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && typeof data?.cart?.totalItems === "number") {
        setCartCount(data.cart.totalItems);
      }
    } catch {
      // Keep current count on transient failure.
    }
  }, [initialIsAuthenticated]);

  const optimisticAddToCart = useCallback(
    async (input: OptimisticAddToCartInput): Promise<boolean> => {
      const prevCount = cartCount;
      setCartCount(prevCount + input.quantity);

      if (!initialIsAuthenticated) {
        const nextGuest = addGuestCartItem(input);
        const exactCount = nextGuest.reduce((sum, item) => sum + item.quantity, 0);
        setCartCount(exactCount);
        return true;
      }

      try {
        const response = await fetch("/api/cart", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          credentials: "same-origin",
          body: JSON.stringify({
            productId: input.productId,
            ...(input.variantId ? { variantId: input.variantId } : {}),
            quantity: input.quantity,
          }),
        });

        if (response.status === 401) {
          const nextGuest = addGuestCartItem(input);
          setCartCount(nextGuest.reduce((sum, item) => sum + item.quantity, 0));
          return true;
        }

        const data = await response.json().catch(() => null);
        if (!response.ok || !data?.success) {
          throw new Error(data?.message || "Could not add item to cart.");
        }

        if (typeof data?.cart?.totalItems === "number") {
          setCartCount(data.cart.totalItems);
        }
        return true;
      } catch (err) {
        setCartCount(prevCount);
        void showErrorToast({
          title: "Could not add to cart",
          text: err instanceof Error ? err.message : "Please try again.",
        });
        return false;
      }
    },
    [cartCount, initialIsAuthenticated],
  );

  const optimisticToggleWishlist = useCallback(
    async (productId: string): Promise<boolean> => {
      if (!initialIsAuthenticated) {
        router.push("/login");
        return false;
      }

      const wasWishlisted = wishlistIds.has(productId);
      setWishlistIds((prev) => {
        const next = new Set(prev);
        if (wasWishlisted) next.delete(productId);
        else next.add(productId);
        return next;
      });

      try {
        const response = wasWishlisted
          ? await fetch(`/api/wishlist/items/${encodeURIComponent(productId)}`, {
              method: "DELETE",
              headers: { Accept: "application/json" },
              credentials: "same-origin",
            })
          : await fetch("/api/wishlist", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
              },
              credentials: "same-origin",
              body: JSON.stringify({ productId }),
            });

        if (response.status === 401) {
          router.push("/login");
          return false;
        }

        const data = await response.json().catch(() => null);
        if (!response.ok || !data?.success) {
          throw new Error(data?.message || "Could not update wishlist.");
        }

        return true;
      } catch (err) {
        setWishlistIds((prev) => {
          const rolledBack = new Set(prev);
          if (wasWishlisted) rolledBack.add(productId);
          else rolledBack.delete(productId);
          return rolledBack;
        });
        void showErrorToast({
          title: "Wishlist update failed",
          text: err instanceof Error ? err.message : "Please try again.",
        });
        return false;
      }
    },
    [initialIsAuthenticated, router, wishlistIds],
  );

  const value = useMemo<StorefrontStateContextValue>(
    () => ({
      isAuthenticated: initialIsAuthenticated,
      cartCount,
      wishlistIds,
      wishlistCount: wishlistIds.size,
      setCartCountDirect,
      setWishlistIdsFromServer,
      refreshCartCount,
      optimisticAddToCart,
      optimisticToggleWishlist,
    }),
    [
      initialIsAuthenticated,
      cartCount,
      wishlistIds,
      setCartCountDirect,
      setWishlistIdsFromServer,
      refreshCartCount,
      optimisticAddToCart,
      optimisticToggleWishlist,
    ],
  );

  return (
    <StorefrontStateContext.Provider value={value}>
      {children}
    </StorefrontStateContext.Provider>
  );
}

export function useStorefrontState() {
  const ctx = useContext(StorefrontStateContext);
  if (!ctx) {
    throw new Error("useStorefrontState must be used within StorefrontStateProvider");
  }
  return ctx;
}
