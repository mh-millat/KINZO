"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Heart, ShoppingBag, Trash2, ArrowLeft, LogIn } from "lucide-react";
import { showConfirm, showError, showErrorToast, showSuccess } from "@/lib/sweetalert";
import { useStorefrontState } from "@/components/providers/storefront-state-provider";

type WishlistProduct = {
  _id: string;
  name: string;
  slug: string;
  basePriceMinor: number;
  comparePriceMinor?: number | null;
  currency?: string;
  status?: string;
};

type WishlistItem = {
  wishlistItemId: string;
  productId: string;
  createdAt: string;
  product: WishlistProduct | null;
};

type Wishlist = {
  wishlistId: string;
  totalItems: number;
  items: WishlistItem[];
};

const money = (amountMinor: number, currency = "BDT") =>
  new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(amountMinor / 100);

export default function WishlistPage() {
  const { setWishlistIdsFromServer } = useStorefrontState();
  const [wishlist, setWishlist] = useState<Wishlist | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [error, setError] = useState("");
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const loadWishlist = useCallback(async () => {
    setLoading(true);
    setError("");
    setUnauthorized(false);

    try {
      const response = await fetch("/api/wishlist", {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      const data = await response.json().catch(() => null);

      if (response.status === 401 || response.status === 403) {
        setUnauthorized(true);
        return;
      }

      if (!response.ok || !data?.success || !data?.wishlist) {
        throw new Error("WISHLIST_LOAD_FAILED");
      }

      setWishlist(data.wishlist);
      setWishlistIdsFromServer(
        (data.wishlist.items as WishlistItem[]).map((item) => item.productId),
      );
    } catch {
      setError("We could not load your wishlist. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWishlist();
  }, [loadWishlist, retryCount]);

  async function removeItem(productId: string) {
    if (busyProductId || clearing) return;

    setBusyProductId(productId);

    try {
      const response = await fetch(
        `/api/wishlist/items/${encodeURIComponent(productId)}`,
        {
          method: "DELETE",
          headers: { Accept: "application/json" },
          cache: "no-store",
        }
      );

      const data = await response.json().catch(() => null);

      if (response.status === 401 || response.status === 403) {
        setUnauthorized(true);
        return;
      }

      if (!response.ok || !data?.success || !data?.wishlist) {
        throw new Error("WISHLIST_REMOVE_FAILED");
      }

      setWishlist(data.wishlist);
      setWishlistIdsFromServer(
        (data.wishlist.items as WishlistItem[]).map((item) => item.productId),
      );
    } catch {
      await showError({
        title: "Unable to remove item",
        text: "Please try again.",
      });
    } finally {
      setBusyProductId(null);
    }
  }

  async function clearWishlist() {
    if (!wishlist?.items.length || clearing || busyProductId) return;

    const confirmed = await showConfirm({
      title: "Clear your wishlist?",
      text: "All saved products will be removed from your wishlist.",
      confirmButtonText: "Yes, clear wishlist",
      cancelButtonText: "Keep my items",
    });

    if (!confirmed) return;

    setClearing(true);

    try {
      const response = await fetch("/api/wishlist", {
        method: "DELETE",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      const data = await response.json().catch(() => null);

      if (response.status === 401 || response.status === 403) {
        setUnauthorized(true);
        return;
      }

      if (!response.ok || !data?.success || !data?.wishlist) {
        throw new Error("WISHLIST_CLEAR_FAILED");
      }

      setWishlist(data.wishlist);

      await showSuccess({
        title: "Wishlist cleared",
        text: "All saved products have been removed.",
      });
    } catch {
      await showError({
        title: "Unable to clear wishlist",
        text: "Please try again.",
      });
    } finally {
      setClearing(false);
    }
  }

  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Continue shopping
        </Link>

        <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-primary">YOUR COLLECTION</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">
              My Wishlist
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Keep the products you love in one place.
            </p>
          </div>

          {!loading && wishlist && wishlist.items.length > 0 && !unauthorized && (
            <button
              type="button"
              onClick={clearWishlist}
              disabled={clearing || !!busyProductId}
              className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-muted-foreground transition hover:border-red-300 hover:text-red-600 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
              {clearing ? "Clearing..." : "Clear wishlist"}
            </button>
          )}
        </header>

        {loading && (
          <div className="rounded-2xl border border-border bg-card p-12 text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            <p className="mt-4 text-sm text-muted-foreground">
              Loading your wishlist...
            </p>
          </div>
        )}

        {!loading && unauthorized && (
          <section className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-muted">
              <Heart className="h-7 w-7 text-muted-foreground" />
            </div>
            <h2 className="mt-5 text-xl font-semibold">
              Sign in to view your wishlist
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Log in to access and manage your saved products.
            </p>
            <Link
              href="/login?next=%2Fwishlist"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
            >
              <LogIn className="h-4 w-4" />
              Login to your account
            </Link>
          </section>
        )}

        {!loading && error && !unauthorized && (
          <section className="rounded-2xl border border-border bg-card p-8 text-center">
            <h2 className="text-lg font-semibold">Unable to load wishlist</h2>
            <p className="mt-2 text-sm text-muted-foreground">{error}</p>
            <button
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
              className="mt-5 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              Try Again
            </button>
          </section>
        )}

        {!loading && wishlist && !unauthorized && !error && wishlist.items.length === 0 && (
          <section className="rounded-2xl border border-border bg-card px-6 py-16 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-muted">
              <Heart className="h-8 w-8 text-muted-foreground" />
            </div>
            <h2 className="mt-5 text-xl font-semibold">
              Your wishlist is empty
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Save products you love and find them here whenever you need them.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
            >
              <ShoppingBag className="h-4 w-4" />
              Explore products
            </Link>
          </section>
        )}

        {!loading && wishlist && !unauthorized && !error && wishlist.items.length > 0 && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {wishlist.totalItems} {wishlist.totalItems === 1 ? "saved item" : "saved items"}
            </p>

            {wishlist.items.map((item) => {
              const product = item.product;

              if (!product) {
                return (
                  <section
                    key={item.wishlistItemId}
                    className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <p className="text-sm text-muted-foreground">
                      This product is no longer available.
                    </p>
                    <button
                      type="button"
                      onClick={() => removeItem(item.productId)}
                      disabled={busyProductId === item.productId || clearing}
                      className="rounded-lg border border-border px-3 py-2 text-sm font-medium hover:text-red-600 disabled:opacity-50"
                    >
                      Remove
                    </button>
                  </section>
                );
              }

              return (
                <section
                  key={item.wishlistItemId}
                  className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center"
                >
                  <Link
                    href={`/products/${encodeURIComponent(product.slug)}`}
                    className="flex min-w-0 flex-1 items-center gap-4"
                  >
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-muted">
                      <ShoppingBag className="h-7 w-7 text-muted-foreground" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="line-clamp-2 font-semibold transition hover:text-primary">
                        {product.name}
                      </h2>
                      <p className="mt-1 text-sm font-bold text-primary">
                        {money(product.basePriceMinor, product.currency)}
                      </p>
                      {typeof product.comparePriceMinor === "number" &&
                        product.comparePriceMinor > product.basePriceMinor && (
                          <p className="mt-1 text-xs text-muted-foreground line-through">
                            {money(product.comparePriceMinor, product.currency)}
                          </p>
                        )}
                    </div>
                  </Link>

                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <Link
                      href={`/products/${encodeURIComponent(product.slug)}`}
                      className="inline-flex flex-1 items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 sm:flex-none"
                    >
                      View product
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeItem(item.productId)}
                      disabled={busyProductId === item.productId || clearing}
                      aria-label={`Remove ${product.name} from wishlist`}
                      className="inline-flex items-center justify-center rounded-xl border border-border p-2.5 text-muted-foreground transition hover:border-red-300 hover:text-red-600 disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
