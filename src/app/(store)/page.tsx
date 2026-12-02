import Link from "next/link";
import { Truck, Zap, RefreshCw, Sparkles, ArrowRight, Layers, Flame } from "lucide-react";
import { getActiveHomepageBanners } from "@/lib/admin/admin-homepage.service";
import {
  getStorefrontCategories,
  getTopSellingProducts,
} from "@/lib/store/storefront.service";
import { getStorefrontProductListing } from "@/lib/store/storefront-listing.service";
import CompactProductCard from "@/components/store/product/compact-product-card";
import {
  MotionFadeIn,
  MotionStagger,
  MotionStaggerItem,
} from "@/components/shared/motion-primitives";

export default async function StoreHomePage() {
  const [banners, newArrivalsResult, flashSaleResult, topSellingProducts, categories] =
    await Promise.all([
      getActiveHomepageBanners().catch(() => []),
      getStorefrontProductListing({ sort: "newest", limit: 10 }).catch(() => ({
        products: [],
        pagination: null,
      })),
      getStorefrontProductListing({ flashSale: true, limit: 10 }).catch(() => ({
        products: [],
        pagination: null,
      })),
      getTopSellingProducts().catch(() => []),
      getStorefrontCategories().catch(() => []),
    ]);

  const heroBanners = banners.filter(
    (banner) => !banner.placement || banner.placement === "HERO",
  );
  const midPageBanners = banners.filter(
    (banner) => banner.placement === "MID_PAGE",
  );
  const newArrivals = newArrivalsResult.products;
  const flashSaleProducts = flashSaleResult.products;
  const stockedCategories = categories.filter((category) => category.products.length > 0);

  return (
    <div className="min-h-screen">
      {/* Compact Rounded Hero Banner */}
      <section className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
        <MotionFadeIn>
          {heroBanners.length > 0 ? (
            <div className={`grid gap-3 ${heroBanners.length > 1 ? "md:grid-cols-2" : ""}`}>
              {heroBanners.map((banner) => (
                <article
                  key={banner._id}
                  className="glass-card relative isolate flex min-h-44 overflow-hidden rounded-xl sm:min-h-52"
                >
                  {banner.imageUrl && (
                    <img
                      src={banner.imageUrl}
                      alt={banner.imageAlt}
                      fetchPriority="high"
                      className="absolute inset-0 -z-20 h-full w-full object-cover"
                    />
                  )}

                  <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0D0F14]/85 via-[#0D0F14]/50 to-transparent" />

                  <div className="flex w-full max-w-md flex-col items-start justify-center p-5 sm:p-7">
                    <h1 className="text-lg font-bold leading-tight text-white sm:text-2xl">
                      {banner.title}
                    </h1>
                    {banner.subtitle && (
                      <p className="mt-1.5 max-w-sm text-xs leading-5 text-white/85">
                        {banner.subtitle}
                      </p>
                    )}
                    {banner.ctaLabel && (
                      <Link
                        href={banner.ctaUrl}
                        className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition hover:bg-secondary hover:text-secondary-foreground"
                      >
                        {banner.ctaLabel}
                        <ArrowRight size={13} />
                      </Link>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <article className="glass-card relative overflow-hidden rounded-xl bg-gradient-to-r from-primary/15 via-card to-secondary/10 p-5 sm:p-7">
              <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                <div className="max-w-xl">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-secondary">
                    <Sparkles size={11} />
                    KINZO Collection
                  </span>
                  <h1 className="mt-2.5 text-lg font-bold tracking-tight text-foreground sm:text-2xl">
                    NEW SEASON DROP{" "}
                    <span className="text-primary">•</span>{" "}
                    STREETWEAR &amp; EVERYDAY FOOTWEAR
                  </h1>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Clean essentials, sharp silhouettes, and nationwide Cash on Delivery.
                  </p>
                </div>

                <Link
                  href="/shop?sort=newest"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-secondary hover:text-secondary-foreground"
                >
                  Shop New Arrivals
                  <ArrowRight size={14} />
                </Link>
              </div>
            </article>
          )}
        </MotionFadeIn>

        {/* Slim Trust Strip */}
        <div className="glass-card mt-3 grid grid-cols-1 gap-2 rounded-xl px-4 py-2.5 text-xs sm:grid-cols-3 sm:gap-4">
          <div className="flex items-center justify-center gap-2 text-foreground/90">
            <Truck size={14} className="shrink-0 text-primary" />
            <span className="font-medium">Cash on Delivery Nationwide</span>
          </div>
          <div className="flex items-center justify-center gap-2 text-foreground/90">
            <Zap size={14} className="shrink-0 text-secondary" />
            <span className="font-medium">Fast Dispatch</span>
          </div>
          <div className="flex items-center justify-center gap-2 text-foreground/90">
            <RefreshCw size={14} className="shrink-0 text-primary" />
            <span className="font-medium">Easy Size Exchange</span>
          </div>
        </div>
      </section>

      {/* Shop by Categories (Small Square Tiles) */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
          <div className="mb-3.5 flex items-center justify-between">
            <h2 className="text-sm font-bold tracking-tight text-foreground sm:text-base">
              Shop by Categories
            </h2>
            <Link
              href="/categories"
              className="text-xs font-semibold text-primary transition hover:text-secondary"
            >
              All Categories
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
            {categories.slice(0, 12).map((category) => (
              <Link
                key={category.id}
                href={`/categories/${encodeURIComponent(category.slug)}`}
                className="glass-card group flex flex-col overflow-hidden rounded-xl p-2 text-center hover:-translate-y-0.5"
              >
                <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-muted/60">
                  {category.imageUrl ? (
                    <img
                      src={category.imageUrl}
                      alt={category.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-primary/70">
                      <Layers size={20} />
                    </div>
                  )}
                </div>
                <span className="mt-1.5 line-clamp-1 text-xs font-medium text-foreground">
                  {category.name}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* New Arrivals */}
      {newArrivals.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-9 sm:px-6">
          <div className="mb-3.5 flex items-center justify-between gap-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-primary">
                Fresh Drops
              </p>
              <h2 className="text-sm font-bold tracking-tight text-foreground sm:text-base">
                New Arrivals
              </h2>
            </div>
            <Link
              href="/shop?sort=newest"
              className="text-xs font-semibold text-primary transition hover:text-secondary"
            >
              View all
            </Link>
          </div>

          <MotionStagger className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-5">
            {newArrivals.map((product) => (
              <MotionStaggerItem key={product.id}>
                <CompactProductCard product={product} />
              </MotionStaggerItem>
            ))}
          </MotionStagger>
        </section>
      )}

      {/* Sleek Mid-Page Collection Banners */}
      <section className="mx-auto max-w-6xl px-4 pt-9 sm:px-6">
        {midPageBanners.length > 0 ? (
          <div className={`grid gap-3 ${midPageBanners.length > 1 ? "md:grid-cols-2" : ""}`}>
            {midPageBanners.map((banner) => (
              <article
                key={banner._id}
                className="glass-card relative isolate flex min-h-36 overflow-hidden rounded-xl sm:min-h-40"
              >
                {banner.imageUrl && (
                  <img
                    src={banner.imageUrl}
                    alt={banner.imageAlt}
                    loading="lazy"
                    className="absolute inset-0 -z-20 h-full w-full object-cover"
                  />
                )}
                <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0D0F14]/85 via-[#0D0F14]/45 to-transparent" />
                <div className="flex w-full max-w-sm flex-col items-start justify-center p-5">
                  <h3 className="text-sm font-bold text-white sm:text-base">
                    {banner.title}
                  </h3>
                  {banner.subtitle && (
                    <p className="mt-1 text-xs text-white/80">{banner.subtitle}</p>
                  )}
                  {banner.ctaLabel && (
                    <Link
                      href={banner.ctaUrl}
                      className="mt-3 inline-flex items-center gap-1 rounded-lg bg-secondary px-3 py-1.5 text-[11px] font-semibold text-secondary-foreground transition hover:opacity-90"
                    >
                      {banner.ctaLabel}
                      <ArrowRight size={12} />
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            <Link
              href="/categories/hoodies"
              className="glass-card group flex items-center justify-between rounded-xl bg-gradient-to-r from-primary/15 via-card to-transparent p-5 hover:-translate-y-0.5"
            >
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-primary">
                  Streetwear Edit
                </p>
                <h3 className="mt-1 text-sm font-bold text-foreground sm:text-base">
                  HOODIES &amp; LAYERS
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Heavyweight fleece &amp; everyday fits
                </p>
              </div>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-primary/15 text-primary transition group-hover:bg-primary group-hover:text-white">
                <ArrowRight size={15} />
              </span>
            </Link>

            <Link
              href="/categories/shoes"
              className="glass-card group flex items-center justify-between rounded-xl bg-gradient-to-r from-secondary/15 via-card to-transparent p-5 hover:-translate-y-0.5"
            >
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-secondary">
                  Footwear Edit
                </p>
                <h3 className="mt-1 text-sm font-bold text-foreground sm:text-base">
                  SNEAKERS &amp; LOAFERS
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Clean silhouettes built for daily wear
                </p>
              </div>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-secondary/15 text-secondary transition group-hover:bg-secondary group-hover:text-secondary-foreground">
                <ArrowRight size={15} />
              </span>
            </Link>
          </div>
        )}
      </section>

      {/* Active Flash Sale Section (Admin/Owner Selected) */}
      {flashSaleProducts.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-9 sm:px-6">
          <div className="mb-3.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-secondary/15 text-secondary">
                <Flame size={14} />
              </span>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-secondary">
                  Limited Time Deals
                </p>
                <h2 className="text-sm font-bold tracking-tight text-foreground sm:text-base">
                  Flash Sale
                </h2>
              </div>
            </div>
            <Link
              href="/shop?flashSale=true"
              className="text-xs font-semibold text-secondary transition hover:opacity-80"
            >
              View all deals
            </Link>
          </div>

          <MotionStagger className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-5">
            {flashSaleProducts.map((product) => (
              <MotionStaggerItem key={product.id}>
                <CompactProductCard product={product} />
              </MotionStaggerItem>
            ))}
          </MotionStagger>
        </section>
      )}

      {/* Category-Matched Sections (Banner-then-Products Rhythm) */}
      {stockedCategories.map((category) => (
        <section key={category.id} className="mx-auto max-w-6xl px-4 pt-9 sm:px-6">
          <article className="glass-card relative isolate mb-4 flex min-h-28 items-center justify-between overflow-hidden rounded-xl bg-gradient-to-r from-primary/15 via-card to-secondary/10 px-5 py-4 sm:min-h-32 sm:px-6">
            {category.bannerUrl && (
              <>
                <img
                  src={category.bannerUrl}
                  alt={category.name}
                  loading="lazy"
                  className="absolute inset-0 -z-20 h-full w-full object-cover"
                />
                <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0D0F14]/85 via-[#0D0F14]/55 to-transparent" />
              </>
            )}

            <div className="max-w-lg">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-secondary">
                KINZO Collection
              </p>
              <h2
                className={`mt-0.5 text-sm font-bold tracking-tight sm:text-lg ${
                  category.bannerUrl ? "text-white" : "text-foreground"
                }`}
              >
                {category.name}
              </h2>
              {category.description && (
                <p
                  className={`mt-0.5 line-clamp-1 text-xs ${
                    category.bannerUrl ? "text-white/80" : "text-muted-foreground"
                  }`}
                >
                  {category.description}
                </p>
              )}
            </div>

            <Link
              href={`/categories/${encodeURIComponent(category.slug)}`}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-secondary hover:text-secondary-foreground"
            >
              Shop {category.name}
              <ArrowRight size={13} />
            </Link>
          </article>

          <MotionStagger className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-5">
            {category.products.map((product) => (
              <MotionStaggerItem key={product.id}>
                <CompactProductCard product={product} />
              </MotionStaggerItem>
            ))}
          </MotionStagger>
        </section>
      ))}

      {/* Best Sellers / Trending Footwear */}
      {topSellingProducts.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-9 sm:px-6">
          <div className="mb-3.5 flex items-center justify-between gap-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-secondary">
                Customer Favourites
              </p>
              <h2 className="text-sm font-bold tracking-tight text-foreground sm:text-base">
                Best Sellers &amp; Trending Footwear
              </h2>
            </div>
            <Link
              href="/shop"
              className="text-xs font-semibold text-primary transition hover:text-secondary"
            >
              View all
            </Link>
          </div>

          <MotionStagger className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-5">
            {topSellingProducts.map((product) => (
              <MotionStaggerItem key={product.id}>
                <CompactProductCard product={product} />
              </MotionStaggerItem>
            ))}
          </MotionStagger>
        </section>
      )}
    </div>
  );
}
