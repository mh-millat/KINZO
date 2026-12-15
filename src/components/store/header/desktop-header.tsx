"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Search,
  UserRound,
  Heart,
  ShoppingBag,
  LayoutDashboard,
  PackageCheck,
  Flame,
  Sparkles,
} from "lucide-react";
import KinzoLogo from "@/components/shared/kinzo-logo";
import { useStorefrontState } from "@/components/providers/storefront-state-provider";
import CartCountBadge from "./cart-count-badge";
import StorefrontImage from "@/components/store/storefront-image";

type CategoryNavItem = {
  name: string;
  slug: string;
};

type SearchSuggestion = {
  id: string;
  name: string;
  slug: string;
  priceMinor: number;
  imageUrl: string | null;
};

function formatPrice(priceMinor: number) {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 0,
  }).format(priceMinor / 100);
}

export default function DesktopHeader({
  categories,
  adminPanelRole = null,
  isAuthenticated = false,
}: {
  categories: CategoryNavItem[];
  adminPanelRole?: "OWNER" | "ADMIN" | null;
  isAuthenticated?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { wishlistCount } = useStorefrontState();

  const isNewestActive = pathname === "/shop" && searchParams.get("sort") === "newest";
  const isFlashSaleActive = pathname === "/shop" && searchParams.get("flashSale") === "true";
  const isAllShopActive = pathname === "/shop" && !isNewestActive && !isFlashSaleActive;

  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target as Node)) {
        setSuggestionsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/store/products?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal, cache: "no-store" },
        );
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success && Array.isArray(data?.data?.products)) {
          setSuggestions(data.data.products);
          setSuggestionsOpen(true);
        }
      } catch {
        // Ignore aborted or transient errors.
      } finally {
        setSearching(false);
      }
    }, 220);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    setSuggestionsOpen(false);
    if (trimmed) {
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/shop");
    }
  }

  return (
    // <header className="sticky top-0 z-40 hidden px-3  lg:px-6 md:block">
    <header className="sticky top-0 z-40 hidden w-full md:block">
      {/* <div className="glass-nav mx-auto w-full max-w-[1680px] overflow-visible"> */}
      <div className="glass-nav w-full p-1 overflow-visible rounded-none border-x-0">
        {/* Top Tier */}
        {/* <div className="flex h-13 items-center justify-between gap-4 px-4"> */}
        <div className="flex h-14 items-center justify-between gap-4 px-4 lg:px-6 ml-6">
          <Link href="/" className="flex shrink-0 items-center">
            <KinzoLogo />
          </Link>

          <div ref={searchBoxRef} className="relative flex-1 max-w-xl">
            <form
              onSubmit={handleSearchSubmit}
              className="flex h-9 w-full items-center rounded-xl border border-border bg-background/60 px-3 transition focus-within:border-primary"
            >
              <Search size={14} className="shrink-0 text-white" />
              <input
                type="search"
                value={query}
                onFocus={() => {
                  if (suggestions.length > 0) setSuggestionsOpen(true);
                }}
                onChange={(e) => {
                  const value = e.target.value;
                  setQuery(value);
                  if (value.trim().length < 2) {
                    setSuggestions([]);
                    setSuggestionsOpen(false);
                    setSearching(false);
                  }
                }}
                placeholder="Search T-shirts, hoodies, shoes, loafers..."
                aria-label="Search products"
                className="h-full w-full bg-transparent px-2.5 text-xs text-white outline-none placeholder:text-white/85"
              />
            </form>

            {suggestionsOpen && query.trim().length >= 2 && (
              <div className="glass-card absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-2xl p-1.5">
                {suggestions.length === 0 ? (
                  <p className="px-3 py-2 text-[11px] text-muted-foreground">
                    No matching products found.
                  </p>
                ) : (
                  <div className="space-y-0.5">
                    {suggestions.map((item) => (
                      <Link
                        key={item.id}
                        href={`/products/${encodeURIComponent(item.slug)}`}
                        onClick={() => setSuggestionsOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-xs transition hover:bg-primary/10"
                      >
                        <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-lg bg-muted">
                          {item.imageUrl ? (
                            <StorefrontImage
                              src={item.imageUrl}
                              alt={item.name}
                              sizes="32px"
                              loading="lazy"
                              className="object-cover"
                            />
                          ) : null}
                        </div>
                        <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                          {item.name}
                        </span>
                        <span className="shrink-0 font-semibold text-primary">
                          {formatPrice(item.priceMinor)}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Link
              href="/account"
              className="hidden items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-white/10 hover:text-white lg:inline-flex"
            >
              <PackageCheck size={14} />
              <span>Track Order</span>
            </Link>

            {adminPanelRole && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1 rounded-xl border border-white/25 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 hover:text-white"
              >
                <LayoutDashboard size={13} />
                <span>{adminPanelRole === "OWNER" ? "Owner Panel" : "Admin Panel"}</span>
              </Link>
            )}

            <Link
              href="/wishlist"
              aria-label="Wishlist"
              title="Wishlist"
              className="relative flex h-8 w-8 items-center justify-center rounded-xl text-white transition hover:bg-white/10 hover:text-white"
            >
              <Heart size={16} />
              {wishlistCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">
                  {wishlistCount > 99 ? "99+" : wishlistCount}
                </span>
              )}
            </Link>

            <Link
              href={isAuthenticated ? "/profile" : "/login"}
              aria-label={isAuthenticated ? "Account" : "Sign In"}
              title={isAuthenticated ? "Account" : "Sign In"}
              className="inline-flex h-8 items-center gap-1 rounded-xl px-2 text-xs font-medium text-white transition hover:bg-white/10 hover:text-white"
            >
              <UserRound size={15} />
              <span className="hidden xl:inline">
                {isAuthenticated ? "Account" : "Sign In"}
              </span>
            </Link>

            <Link
              href="/cart"
              aria-label="Cart"
              title="Cart"
              className="relative flex h-8 items-center gap-1.5 rounded-xl bg-white/10 px-2.5 text-xs font-semibold text-white transition hover:bg-white/20 hover:text-white"
            >
              <ShoppingBag size={15} />
              <span>Cart</span>
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-secondary px-1 text-[10px] font-bold text-secondary-foreground">
                <CartCountBadge />
              </span>
            </Link>
          </div>
        </div>

        {/* Bottom Slim Category Strip */}
        {/* <nav
          aria-label="Quick categories"
          className="flex items-center gap-1.5 overflow-x-auto border-t border-border/70 px-4 py-1.5 text-xs"
        > */}
        <nav
          aria-label="Quick categories"
          className="flex items-center gap-1.5 overflow-x-auto border-t border-border/70 px-4 py-0.5 justify-center text-xs lg:px-6"
        >
          <Link
            href="/shop"
            className={`shrink-0 rounded-lg px-2.5 py-1 transition ${isAllShopActive
              ? "border border-white/25 bg-white/15 font-semibold text-white"
              : "font-medium text-white hover:bg-white/10 hover:text-white"
              }`}
          >
            All
          </Link>

          {categories.map((category) => {
            const href = `/categories/${encodeURIComponent(category.slug)}`;
            const isCategoryActive =
              pathname === href || pathname === `/categories/${category.slug}`;

            return (
              <Link
                key={category.slug}
                href={href}
                className={`shrink-0 rounded-lg px-2.5 py-1 transition ${isCategoryActive
                  ? "border border-white/25 bg-white/15 font-semibold text-white"
                  : "font-medium text-white hover:bg-white/10 hover:text-white"
                  }`}
              >
                {category.name}
              </Link>
            );
          })}

          <Link
            href="/shop?sort=newest"
            className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 transition ${isNewestActive
              ? "border border-white/25 bg-white/15 font-semibold text-white"
              : "font-medium text-white hover:bg-white/10 hover:text-white"
              }`}
          >
            <Sparkles size={12} />
            New Arrivals
          </Link>

          {/* <Link
            href="/shop?flashSale=true"
            className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 font-semibold text-white transition ${isFlashSaleActive
              ? "border border-secondary/40 bg-secondary/20"
              : "border border-secondary/20 bg-secondary/10 hover:bg-secondary/20"
              }`}
          >
            <Flame size={12} />
            FLASH SALE
          </Link> */}
          <Link
  href="/shop?flashSale=true"
  className={`group inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold tracking-wide transition ${
    isFlashSaleActive
      ? "border border-amber-300/50 bg-white/15 text-amber-200 shadow-sm"
      : "border border-amber-300/25 bg-white/10 text-white hover:border-amber-300/45 hover:bg-white/15 hover:text-amber-100"
  }`}
>
  <Flame
    size={13}
    className="shrink-0 fill-amber-300/80 text-amber-500 transition-transform duration-200 group-hover:scale-110"
  />
  <span>FLASH SALE</span>
</Link>
        </nav>
      </div>
    </header>
  );
}
