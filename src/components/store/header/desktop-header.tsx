"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Search,
  UserRound,
  Heart,
  ShoppingBag,
  ChevronDown,
  Sparkles,
  LayoutDashboard,
} from "lucide-react";
import ThemeToggle from "@/components/shared/theme-toggle";
import { readGuestCartItems } from "@/lib/cart/guest-cart.client";

type CategoryNavItem = {
  name: string;
  slug: string;
};

export default function DesktopHeader({
  categories,
  adminPanelRole = null,
  initialCartCount = 0,
  isAuthenticated = false,
}: {
  categories: CategoryNavItem[];
  adminPanelRole?: "OWNER" | "ADMIN" | null;
  initialCartCount?: number;
  isAuthenticated?: boolean;
}) {
  const [catOpen, setCatOpen] = useState(false);
  const [cartCount, setCartCount] = useState(initialCartCount);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCartCount(initialCartCount);
  }, [initialCartCount]);

  useEffect(() => {
    async function syncCartBadge(event?: Event) {
      const customEvent = event as CustomEvent<{ count?: number }> | undefined;
      if (typeof customEvent?.detail?.count === "number") {
        setCartCount(customEvent.detail.count);
        return;
      }

      if (isAuthenticated) {
        try {
          const res = await fetch("/api/cart", {
            credentials: "same-origin",
            cache: "no-store",
          });
          const data = await res.json().catch(() => null);
          if (res.ok && data?.success && typeof data?.cart?.totalItems === "number") {
            setCartCount(data.cart.totalItems);
            return;
          }
        } catch {
          // Ignore network errors on badge refresh.
        }
        return;
      }

      const guestCount = readGuestCartItems().reduce((sum, item) => sum + item.quantity, 0);
      setCartCount(guestCount);
    }

    if (!isAuthenticated) {
      void syncCartBadge();
    }
    window.addEventListener("kinzo:cart-updated", syncCartBadge);
    window.addEventListener("storage", syncCartBadge);
    return () => {
      window.removeEventListener("kinzo:cart-updated", syncCartBadge);
      window.removeEventListener("storage", syncCartBadge);
    };
  }, [isAuthenticated]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setCatOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-40 hidden px-4 pt-3 md:block">
      <div className="glass-nav mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 rounded-2xl px-4">
        <div className="flex items-center gap-5">
          <Link href="/" className="flex shrink-0 items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-secondary text-sm font-bold text-white shadow-sm">
              K
            </span>
            <span className="text-lg font-bold tracking-tight text-foreground">
              KINZO
            </span>
          </Link>

          <nav aria-label="Store navigation" className="flex items-center gap-1">
            <Link
              href="/products"
              className="rounded-xl px-3 py-1.5 text-xs font-medium text-foreground/85 transition hover:bg-primary/15 hover:text-primary"
            >
              Shop
            </Link>

            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setCatOpen((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium text-foreground/85 transition hover:bg-primary/15 hover:text-primary"
                aria-expanded={catOpen}
              >
                Categories
                <ChevronDown
                  size={14}
                  className={`transition-transform duration-200 ${catOpen ? "rotate-180" : ""}`}
                />
              </button>

              {catOpen && (
                <div className="glass-card absolute left-0 top-11 z-50 w-56 rounded-2xl p-2">
                  <Link
                    href="/categories"
                    onClick={() => setCatOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-primary transition hover:bg-primary/10"
                  >
                    <Sparkles size={13} />
                    All Categories
                  </Link>
                  {categories.length > 0 && (
                    <div className="my-1 border-t border-border" />
                  )}
                  <div className="max-h-60 space-y-0.5 overflow-y-auto">
                    {categories.map((category) => (
                      <Link
                        key={category.slug}
                        href={`/categories?category=${encodeURIComponent(category.slug)}`}
                        onClick={() => setCatOpen(false)}
                        className="block rounded-xl px-3 py-1.5 text-xs text-foreground/80 transition hover:bg-primary/10 hover:text-primary"
                      >
                        {category.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/brands"
              className="rounded-xl px-3 py-1.5 text-xs font-medium text-foreground/85 transition hover:bg-primary/15 hover:text-primary"
            >
              Brands
            </Link>
          </nav>
        </div>

        <form
          action="/search"
          method="GET"
          className="flex h-9 w-full max-w-xs items-center rounded-xl border border-border bg-background/50 px-3 transition focus-within:border-primary"
        >
          <Search size={15} className="shrink-0 text-muted-foreground" />
          <input
            type="search"
            name="q"
            placeholder="Search..."
            aria-label="Search products"
            className="h-full w-full bg-transparent px-2.5 text-xs text-foreground outline-none placeholder:text-muted-foreground"
          />
        </form>

        <div className="flex shrink-0 items-center gap-1.5">
          {adminPanelRole && (
            <Link
              href="/admin"
              className="mr-1 inline-flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/15 px-2.5 py-1.5 text-[11px] font-semibold text-primary transition hover:border-secondary/40 hover:bg-secondary/15 hover:text-secondary"
            >
              <LayoutDashboard size={13} />
              <span>{adminPanelRole === "OWNER" ? "Owner Panel" : "Admin Panel"}</span>
            </Link>
          )}

          <Link
            href="/wishlist"
            aria-label="Wishlist"
            title="Wishlist"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-foreground/80 transition hover:bg-secondary/15 hover:text-secondary"
          >
            <Heart size={17} />
          </Link>

          <Link
            href="/cart"
            aria-label="Cart"
            title="Cart"
            className="relative flex h-8 w-8 items-center justify-center rounded-xl text-foreground/80 transition hover:bg-primary/15 hover:text-primary"
          >
            <ShoppingBag size={17} />
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-secondary px-1 text-[10px] font-bold text-secondary-foreground">
              {cartCount > 99 ? "99+" : cartCount}
            </span>
          </Link>

          <Link
            href="/profile"
            aria-label="Account"
            title="Account"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-foreground/80 transition hover:bg-primary/15 hover:text-primary"
          >
            <UserRound size={17} />
          </Link>

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
