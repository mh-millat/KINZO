

import Link from "next/link";
import { Truck, ShieldCheck } from "lucide-react";
import KinzoLogo from "@/components/shared/kinzo-logo";

export default function StoreFooter() {
  return (
    <footer className="store-footer mt-12 border-t backdrop-blur-xl">
      <div className="mx-auto w-full max-w-[1680px] px-3 py-10 sm:px-5 lg:px-6">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Column 1: Brand */}
          <div className="space-y-3">
            <Link
              href="/"
              className="ml-3 inline-flex items-center shadow-sm sm:ml-4"
            >
              <KinzoLogo />
            </Link>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Men&apos;s streetwear &amp; everyday footwear crafted for clean fit, comfort, and daily confidence across Bangladesh.
            </p>
          </div>

          {/* Column 2: Shop */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Shop
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
              <li>
                <Link href="/categories/t-shirts" className="transition hover:text-primary">
                  T-Shirts
                </Link>
              </li>
              <li>
                <Link href="/categories/hoodies" className="transition hover:text-primary">
                  Hoodies
                </Link>
              </li>
              <li>
                <Link href="/categories/shoes" className="transition hover:text-primary">
                  Shoes
                </Link>
              </li>
              <li>
                <Link href="/categories/loafers" className="transition hover:text-primary">
                  Loafers
                </Link>
              </li>
              <li>
                <Link href="/shop?sort=newest" className="transition hover:text-primary">
                  New Arrivals
                </Link>
              </li>
              <li>
                <Link href="/shop?flashSale=true" className="font-semibold text-secondary transition hover:opacity-80">
                  Flash Sale
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Customer Care */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Customer Care
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
              <li>
                <Link href="/account" className="transition hover:text-primary">
                  My Orders
                </Link>
              </li>
              <li>
                <Link href="/wishlist" className="transition hover:text-primary">
                  Wishlist
                </Link>
              </li>
              <li>
                <Link href="/shop" className="transition hover:text-primary">
                  Delivery &amp; Exchange
                </Link>
              </li>
              <li>
                <Link href="/profile" className="transition hover:text-primary">
                  Privacy &amp; Terms
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Store Info & Payment */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Store Info &amp; Payment
            </h3>

            <p className="text-xs leading-relaxed text-muted-foreground">
              Nationwide delivery across Bangladesh with fast dispatch and easy size exchanges.
            </p>

            <div className="flex flex-wrap gap-1.5 pt-1">
              <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/15 px-2.5 py-1 text-[10px] font-semibold text-primary">
                <Truck size={11} />
                Cash on Delivery Nationwide
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-secondary/30 bg-secondary/15 px-2.5 py-1 text-[10px] font-semibold text-secondary">
                <ShieldCheck size={11} />
                SSLCommerz (Coming Soon)
              </span>
            </div>

            <p className="pt-2 text-[11px] text-muted-foreground">
              &copy; 2026 KINZO. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}