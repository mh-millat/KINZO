"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { createPortal } from "react-dom";
import {
  Home,
  LayoutGrid,
  ShoppingCart,
  Heart,
  Menu,
  Package,
  Tags,
  UserRound,
  X,
} from "lucide-react";
import { useStorefrontState } from "@/components/providers/storefront-state-provider";
import CartCountBadge from "./cart-count-badge";

type CategoryNavItem = {
  name: string;
  slug: string;
};

const navItems = [
  { label: "Home", href: "/", icon: Home },
  { label: "Shop", href: "/shop", icon: LayoutGrid },
  { label: "Cart", href: "/cart", icon: ShoppingCart },
  { label: "Wishlist", href: "/wishlist", icon: Heart },
];

export default function MobileBottomNav({
  categories,
}: {
  categories: CategoryNavItem[];
}) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const { wishlistCount } = useStorefrontState();

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const menuLayer = moreOpen && typeof document !== "undefined"
    ? createPortal(
        <>
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMoreOpen(false)}
            className="fixed inset-x-0 top-0 z-[70] h-[calc(100dvh-56px-env(safe-area-inset-bottom))] cursor-default bg-black/20 md:hidden"
          />
          <div
            id="mobile-more-menu"
            className="glass-card fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom))] z-[90] rounded-b-none rounded-t-2xl border-b-0 shadow-lg md:hidden"
          >
            <div className="mx-auto max-h-[65vh] max-w-lg space-y-1 overflow-y-auto p-4">
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Explore KINZO
              </p>

              <Link href="/shop?sort=newest" onClick={() => setMoreOpen(false)} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-medium text-foreground hover:bg-muted">
                <Package size={16} /> New Arrivals
              </Link>
              <Link href="/shop?flashSale=true" onClick={() => setMoreOpen(false)} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-semibold text-secondary hover:bg-secondary/10">
                <Tags size={16} /> Flash Sale
              </Link>
              <Link href="/account" onClick={() => setMoreOpen(false)} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-medium text-foreground hover:bg-muted">
                <Package size={16} /> Track Order
              </Link>
              <Link href="/profile" onClick={() => setMoreOpen(false)} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-medium text-foreground hover:bg-muted">
                <UserRound size={16} /> Profile
              </Link>

              {categories.length > 0 && (
                <>
                  <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Categories
                  </p>
                  {categories.map((category) => (
                    <Link
                      key={category.slug}
                      href={`/categories/${encodeURIComponent(category.slug)}`}
                      onClick={() => setMoreOpen(false)}
                      className="block rounded-lg px-3 py-2 text-xs text-foreground hover:bg-muted"
                    >
                      {category.name}
                    </Link>
                  ))}
                </>
              )}
            </div>
          </div>
        </>,
        document.body,
      )
    : null;

  return (
    <>
      <nav className="glass-nav isolate fixed inset-x-0 bottom-0 z-[80] rounded-none border-x-0 border-b-0 md:hidden">
        <div className="relative z-10 mx-auto flex max-w-lg items-center justify-around px-2 pb-[env(safe-area-inset-bottom)]">
        {navItems.map((item) => {
          const active = isActive(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center gap-1 py-2.5 text-[11px] transition-colors ${
                active ? "font-semibold text-primary" : "text-foreground/65 hover:text-primary"
              }`}
            >
              <div className="relative">
                <Icon size={19} strokeWidth={active ? 2.5 : 2} />
                {item.href === "/cart" && (
                  <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-secondary px-1 text-[9px] font-bold text-secondary-foreground">
                    <CartCountBadge />
                  </span>
                )}
                {item.href === "/wishlist" && wishlistCount > 0 && (
                  <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">
                    {wishlistCount > 99 ? "99+" : wishlistCount}
                  </span>
                )}
              </div>
              <span>{item.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setMoreOpen((open) => !open);
          }}
          aria-label={moreOpen ? "Close menu" : "Open menu"}
          aria-expanded={moreOpen}
          aria-controls="mobile-more-menu"
          className="pointer-events-auto relative z-10 flex min-h-[40px] min-w-[40px] flex-1 touch-manipulation items-center justify-center py-2.5 text-foreground/65 transition-colors hover:text-primary"
        >
          {moreOpen ? <X size={20} strokeWidth={2} /> : <Menu size={20} strokeWidth={2} />}
        </button>
        </div>
      </nav>
      {menuLayer}
    </>
  );
}
