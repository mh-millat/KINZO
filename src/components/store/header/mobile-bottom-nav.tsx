"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Home,
  LayoutGrid,
  ShoppingCart,
  Heart,
  MoreHorizontal,
  Package,
  Tags,
  UserRound,
  X,
} from "lucide-react";

type CategoryNavItem = {
  name: string;
  slug: string;
};

const navItems = [
  { label: "Home", href: "/", icon: Home },
  { label: "Categories", href: "/categories", icon: LayoutGrid },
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

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card md:hidden">
      {moreOpen && (
        <div id="mobile-more-menu" className="absolute inset-x-0 bottom-full border-t border-border bg-card shadow-lg">
          <div className="mx-auto max-h-[65vh] max-w-lg space-y-1 overflow-y-auto p-4">
            <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Explore KINZO
            </p>

            <Link href="/products" onClick={() => setMoreOpen(false)} className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-foreground hover:bg-muted">
              <Package size={19} /> All Products
            </Link>
            <Link href="/brands" onClick={() => setMoreOpen(false)} className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-foreground hover:bg-muted">
              <Tags size={19} /> Brands
            </Link>
            <Link href="/profile" onClick={() => setMoreOpen(false)} className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-foreground hover:bg-muted">
              <UserRound size={19} /> Profile
            </Link>

            {categories.length > 0 && (
              <>
                <p className="px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Categories
                </p>
                {categories.map((category) => (
                  <Link
                    key={category.slug}
                    href={`/categories?category=${encodeURIComponent(category.slug)}`}
                    onClick={() => setMoreOpen(false)}
                    className="block rounded-lg px-3 py-3 text-sm text-foreground hover:bg-muted"
                  >
                    {category.name}
                  </Link>
                ))}
              </>
            )}
          </div>
        </div>
      )}

      <div className="mx-auto flex max-w-lg items-center justify-around px-2 pb-[env(safe-area-inset-bottom)]">
        {navItems.map((item) => {
          const active = isActive(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center gap-1 py-3 text-xs transition-colors ${
                active ? "font-semibold text-primary" : "text-foreground/60 hover:text-primary"
              }`}
            >
              <Icon size={22} strokeWidth={active ? 2.5 : 2} />
              <span>{item.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => setMoreOpen((open) => !open)}
          aria-label={moreOpen ? "Close more menu" : "Open more menu"}
          aria-expanded={moreOpen}
          aria-controls="mobile-more-menu"
          className={`flex min-w-0 flex-1 flex-col items-center gap-1 py-3 text-xs transition-colors ${
            moreOpen || ["/products", "/brands", "/profile"].some(isActive)
              ? "font-semibold text-primary"
              : "text-foreground/60 hover:text-primary"
          }`}
        >
          {moreOpen ? <X size={22} /> : <MoreHorizontal size={22} />}
          <span>More</span>
        </button>
      </div>
    </nav>
  );
}

