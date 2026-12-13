"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, X, ShoppingBag, LayoutDashboard, UserRound } from "lucide-react";
import KinzoLogo from "@/components/shared/kinzo-logo";
import CartCountBadge from "./cart-count-badge";

export default function MobileHeader({
  adminPanelRole = null,
  isAuthenticated = false,
}: {
  adminPanelRole?: "OWNER" | "ADMIN" | null;
  isAuthenticated?: boolean;
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  return (
    // <header className="sticky top-0 z-40 px-3 pt-2.5 md:hidden">
    <header className="sticky top-0 z-40 w-full md:hidden">
      {/* <div className="glass-nav rounded-2xl px-3"> */}
      <div className="glass-nav w-full rounded-none border-x-0 px-3">
        <div className="flex h-12 items-center justify-between gap-2">
          <Link href="/" className="shrink-0 shadow-sm">
            <KinzoLogo compact />
          </Link>

          <div className="flex items-center gap-1">
            {adminPanelRole && (
              <Link
                href="/admin"
                aria-label={adminPanelRole === "OWNER" ? "Owner Panel" : "Admin Panel"}
                title={adminPanelRole === "OWNER" ? "Owner Panel" : "Admin Panel"}
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-white/25 bg-white/10 px-2 text-[11px] font-semibold text-white"
              >
                <LayoutDashboard size={13} />
              </Link>
            )}

            <Link
              href={isAuthenticated ? "/profile" : "/login"}
              aria-label={isAuthenticated ? "Account" : "Sign In"}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-white hover:bg-white/10 hover:text-white"
            >
              <UserRound size={17} />
            </Link>

            <Link
              href="/cart"
              aria-label="Shopping cart"
              className="relative flex h-8 w-8 items-center justify-center rounded-xl text-white hover:bg-white/10 hover:text-white"
            >
              <ShoppingBag size={17} />
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-secondary px-1 text-[10px] font-bold text-secondary-foreground">
                <CartCountBadge />
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setSearchOpen(!searchOpen)}
              aria-label={searchOpen ? "Close search" : "Open search"}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-white hover:bg-white/10 hover:text-white"
            >
              {searchOpen ? <X size={17} /> : <Search size={17} />}
            </button>

          </div>
        </div>

        {searchOpen && (
          <div className="pb-2.5">
            <form
              action="/search"
              method="GET"
              className="flex h-9 items-center rounded-xl border border-border bg-background/60 px-3"
            >
              <Search size={14} className="shrink-0 text-white" />
              <input
                type="search"
                name="q"
                placeholder="Search T-shirts, hoodies, shoes..."
                aria-label="Search products"
                className="h-full w-full bg-transparent px-2.5 text-xs text-white outline-none placeholder:text-white/85"
              />
            </form>
          </div>
        )}
      </div>
    </header>
  );
}
