import Link from "next/link";
import {
  Search,
  UserRound,
  Heart,
  ShoppingCart,
} from "lucide-react";
import ThemeToggle from "@/components/shared/theme-toggle";

type CategoryNavItem = {
  name: string;
  slug: string;
};

export default function DesktopHeader({
  categories,
}: {
  categories: CategoryNavItem[];
}) {
  return (
    <header className="sticky top-0 z-40 hidden border-b border-border bg-card md:block">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-6 px-6">
        <Link href="/" className="shrink-0 text-3xl font-bold text-primary">
          KINZO
        </Link>

        <form
          action="/search"
          method="GET"
          className="flex h-12 max-w-xl flex-1 items-center rounded-lg border border-border bg-muted px-4"
        >
          <Search size={20} className="shrink-0 text-foreground/50" />
          <input
            type="search"
            name="q"
            placeholder="Search products..."
            aria-label="Search products"
            className="h-full w-full bg-transparent px-3 text-sm text-foreground outline-none placeholder:text-foreground/50"
          />
        </form>

        <div className="flex shrink-0 items-center gap-3">
          <Link href="/profile" aria-label="Account" title="Account" className="flex h-10 w-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted hover:text-primary">
            <UserRound size={22} />
          </Link>
          <Link href="/wishlist" aria-label="Wishlist" title="Wishlist" className="flex h-10 w-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted hover:text-primary">
            <Heart size={22} />
          </Link>
          <Link href="/cart" aria-label="Cart" title="Cart" className="flex h-10 w-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted hover:text-primary">
            <ShoppingCart size={22} />
          </Link>
          <ThemeToggle />
        </div>
      </div>

      <nav className="border-t border-border">
        <div className="mx-auto flex h-12 max-w-7xl items-center gap-7 overflow-x-auto px-6">
          <Link href="/products" className="shrink-0 text-sm font-semibold text-primary hover:opacity-75">
            All Products
          </Link>
          <Link href="/categories" className="shrink-0 text-sm font-semibold text-primary hover:opacity-75">
            Categories
          </Link>
          <Link href="/brands" className="shrink-0 text-sm font-medium text-foreground/70 transition-colors hover:text-primary">
            Brands
          </Link>
          {categories.map((category) => (
            <Link
              key={category.slug}
              href={`/categories?category=${encodeURIComponent(category.slug)}`}
              className="shrink-0 text-sm font-medium text-foreground/70 transition-colors hover:text-primary"
            >
              {category.name}
            </Link>
          ))}
        </div>
      </nav>
    </header>
  );
}
