"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, X, ShoppingCart } from "lucide-react";
import ThemeToggle from "@/components/shared/theme-toggle";

export default function MobileHeader() {
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card md:hidden">
      <div className="flex h-16 items-center justify-between px-4">
        <Link href="/" className="text-2xl font-bold text-primary">
          KINZO
        </Link>

        <div className="flex items-center gap-1">
          <Link
            href="/cart"
            aria-label="Shopping cart"
            className="flex h-10 w-10 items-center justify-center rounded-full text-foreground hover:bg-muted"
          >
            <ShoppingCart size={22} />
          </Link>

          <button
            type="button"
            onClick={() => setSearchOpen(!searchOpen)}
            aria-label={searchOpen ? "Close search" : "Open search"}
            className="flex h-10 w-10 items-center justify-center rounded-full text-foreground hover:bg-muted"
          >
            {searchOpen ? <X size={22} /> : <Search size={22} />}
          </button>

          <ThemeToggle />
        </div>
      </div>

      {searchOpen && (
        <div className="px-4 pb-3">
          <form
            action="/search"
            method="GET"
            className="flex h-11 items-center rounded-lg border border-border bg-muted px-3"
          >
            <Search size={19} className="shrink-0 text-foreground/50" />
            <input
              type="search"
              name="q"
              placeholder="Search products..."
              aria-label="Search products"
              className="h-full w-full bg-transparent px-3 text-sm text-foreground outline-none placeholder:text-foreground/50"
            />
          </form>
        </div>
      )}
    </header>
  );
}
