"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, X, ShoppingBag, LayoutDashboard, UserRound } from "lucide-react";
import ThemeToggle from "@/components/shared/theme-toggle";
import KinzoLogo from "@/components/shared/kinzo-logo";
import { useStorefrontState } from "@/components/providers/storefront-state-provider";

export default function MobileHeader({
  adminPanelRole = null,
  isAuthenticated = false,
}: {
  adminPanelRole?: "OWNER" | "ADMIN" | null;
  isAuthenticated?: boolean;
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const { cartCount } = useStorefrontState();

  return (
    <header className="sticky top-0 z-40 px-3 pt-2.5 md:hidden">
      <div className="glass-nav rounded-2xl px-3">
        <div className="flex h-12 items-center justify-between gap-2">
          <Link href="/" className="shrink-0">
            <KinzoLogo />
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
              </Link>
            )}

            <Link
              href={isAuthenticated ? "/profile" : "/login"}
              aria-label={isAuthenticated ? "Account" : "Sign In"}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-foreground/85 hover:bg-primary/15 hover:text-primary"
            >
              <UserRound size={17} />
            </Link>

            <Link
              href="/cart"
              aria-label="Shopping cart"
              className="relative flex h-8 w-8 items-center justify-center rounded-xl text-foreground/85 hover:bg-primary/15 hover:text-primary"
            >
              <ShoppingBag size={17} />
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
              {searchOpen ? <X size={17} /> : <Search size={17} />}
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
              <Search size={14} className="shrink-0 text-muted-foreground" />
              <input
                type="search"
                name="q"
                placeholder="Search T-shirts, hoodies, shoes..."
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
