"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, X, ShoppingBag, LayoutDashboard } from "lucide-react";
import ThemeToggle from "@/components/shared/theme-toggle";
import { readGuestCartItems } from "@/lib/cart/guest-cart.client";

export default function MobileHeader({
  adminPanelRole = null,
  initialCartCount = 0,
  isAuthenticated = false,
}: {
  adminPanelRole?: "OWNER" | "ADMIN" | null;
  initialCartCount?: number;
  isAuthenticated?: boolean;
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [cartCount, setCartCount] = useState(initialCartCount);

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

  return (
    <header className="sticky top-0 z-40 px-3 pt-2.5 md:hidden">
      <div className="glass-nav rounded-2xl px-3">
        <div className="flex h-12 items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-secondary text-xs font-bold text-white">
              K
            </span>
            <span className="text-base font-bold tracking-tight text-foreground">
              KINZO
            </span>
          </Link>

          <div className="flex items-center gap-1">
            {adminPanelRole && (
              <Link
                href="/admin"
                aria-label={adminPanelRole === "OWNER" ? "Owner Panel" : "Admin Panel"}
                title={adminPanelRole === "OWNER" ? "Owner Panel" : "Admin Panel"}
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-primary/30 bg-primary/15 px-2 text-[11px] font-semibold text-primary"
              >
                <LayoutDashboard size={13} />
                <span className="hidden xs:inline">
                  {adminPanelRole === "OWNER" ? "Owner" : "Admin"}
                </span>
              </Link>
            )}

            <Link
              href="/cart"
              aria-label="Shopping cart"
              className="relative flex h-8 w-8 items-center justify-center rounded-xl text-foreground/85 hover:bg-primary/15 hover:text-primary"
            >
              <ShoppingBag size={18} />
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-secondary px-1 text-[10px] font-bold text-secondary-foreground">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setSearchOpen(!searchOpen)}
              aria-label={searchOpen ? "Close search" : "Open search"}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-foreground/85 hover:bg-primary/15 hover:text-primary"
            >
              {searchOpen ? <X size={18} /> : <Search size={18} />}
            </button>

            <ThemeToggle />
          </div>
        </div>

        {searchOpen && (
          <div className="pb-2.5">
            <form
              action="/search"
              method="GET"
              className="flex h-9 items-center rounded-xl border border-border bg-background/60 px-3"
            >
              <Search size={15} className="shrink-0 text-muted-foreground" />
              <input
                type="search"
                name="q"
                placeholder="Search products..."
                aria-label="Search products"
                className="h-full w-full bg-transparent px-2.5 text-xs text-foreground outline-none placeholder:text-muted-foreground"
              />
            </form>
          </div>
        )}
      </div>
    </header>
  );
}
