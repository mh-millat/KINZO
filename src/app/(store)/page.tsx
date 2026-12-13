import Link from "next/link";
import { Truck, Zap, Sparkles, ArrowRight } from "lucide-react";
import { getActiveHomepageBanners } from "@/lib/admin/admin-homepage.service";
import {
  getStorefrontCategories,
  getTopSellingProducts,
} from "@/lib/store/storefront.service";
import { getStorefrontProductListing } from "@/lib/store/storefront-listing.service";
import CompactProductCard from "@/components/store/product/compact-product-card";
import StorefrontImage from "@/components/store/storefront-image";
import StoreFaqAccordion from "@/components/store/home/store-faq-accordion";
import HomepageSectionHeading from "@/components/store/home/homepage-section-heading";
import CategoryThumbnail from "@/components/store/category-thumbnail";
import {
  MotionFadeIn,
  MotionStagger,
  MotionStaggerItem,
} from "@/components/shared/motion-primitives";

export const dynamic = "force-dynamic";

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const containerClass = "mx-auto w-full max-w-[1680px] px-3 sm:px-5 lg:px-6";
const singleRowGridClass =
  "min-w-0 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-6";

export default async function StoreHomePage() {
  const [banners, newArrivalsResult, flashSaleResult, topSellingProducts, categories] =
    await Promise.all([
      getActiveHomepageBanners().catch(() => []),
      getStorefrontProductListing({ sort: "newest", limit: 6 }).catch(() => ({
        products: [],
        pagination: null,
      })),
      getStorefrontProductListing({ flashSale: true, limit: 6 }).catch(() => ({
        products: [],
        pagination: null,
      })),
      getTopSellingProducts().catch(() => []),
      getStorefrontCategories().catch(() => []),
    ]);

  const heroBanners = banners.filter(
    (banner) => !banner.placement || banner.placement === "HERO",
  ).slice(0, 1);
  const midPageBanners = banners.filter(
    (banner) => banner.placement === "MID_PAGE",
  );

  const newArrivals = newArrivalsResult.products.slice(0, 6);
  const flashSaleProducts = flashSaleResult.products.slice(0, 6);

  const collectionCategories = categories.filter(
    (category) => category.showInCollection !== false,
  );

  const randomizedHomeCategories = shuffleArray(
    categories
      .filter((category) => category.showOnHome !== false)
      .map((category) => ({
        ...category,
        stockedProducts: category.products.filter((product) => product.inStock).slice(0, 6),
      }))
      .filter((category) => category.stockedProducts.length > 0),
  );

  return (
    <div className="min-h-screen overflow-x-clip">
      {/* Compact Rounded Hero Banner */}
      <section className={`${containerClass} pt-4`}>
        <MotionFadeIn>
          {heroBanners.length > 0 ? (
            <div className={`grid gap-3 ${heroBanners.length > 1 ? "md:grid-cols-2" : ""}`}>
              {heroBanners.map((banner, index) => (
                <article
                  key={banner._id}
                  className="glass-card relative isolate flex min-h-48 overflow-hidden rounded-xl sm:min-h-60"
                >
                  {banner.imageUrl && (
                    <StorefrontImage
                      src={banner.imageUrl}
                      alt={banner.imageAlt}
                      sizes={heroBanners.length > 1 ? "(max-width: 767px) 100vw, 50vw" : "100vw"}
                      fetchPriority={index === 0 ? "high" : "auto"}
                      loading={index === 0 ? "eager" : "lazy"}
                      className="absolute inset-0 -z-20 h-full w-full object-cover"
                    />
                  )}

                  <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0D0F14]/85 via-[#0D0F14]/50 to-transparent" />

                  <div className="flex w-full max-w-md flex-col items-start justify-center p-5 sm:p-8">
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
            <article className="glass-card relative overflow-hidden rounded-xl bg-gradient-to-r from-primary/15 via-card to-secondary/10 p-5 sm:p-8">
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

            <span className="font-medium">Easy Size Exchange</span>
          </div>
        </div>
      </section>

      <div className="home-section-bands">
      {/* Our Collection (Auto-Adjusting Grid of Admin/Owner Selected Categories) */}
      {collectionCategories.length > 0 && (
        <section className="home-section-band">
          <div className={`${containerClass} py-8`}>
          <HomepageSectionHeading title="Our Collection" eyebrow="Curated Categories" />

          <div className="min-w-0 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-6">
            {collectionCategories.map((category) => (
              <Link
                key={category.id}
                href={`/categories/${encodeURIComponent(category.slug)}`}
                className="glass-card group flex min-w-0 flex-col overflow-hidden rounded-xl p-2 text-center hover:-translate-y-0.5"
              >
                <CategoryThumbnail
                  src={category.imageUrl}
                  alt={category.name}
                  className="aspect-square w-full rounded-lg transition-transform duration-300 group-hover:scale-105"
                  iconSize={20}
                />
                <span className="mt-1.5 line-clamp-1 text-xs font-medium text-foreground">
                  {category.name}
                </span>
              </Link>
            ))}
          </div>

          <div className="mt-4 flex justify-center">
            <Link
              href="/categories"
              className="inline-flex items-center gap-1.5 rounded-xl border border-primary/35 bg-primary/10 px-5 py-2 text-xs font-semibold text-primary transition hover:bg-primary hover:text-white"
            >
              All Categories
              <ArrowRight size={13} />
            </Link>
          </div>
          </div>
        </section>
      )}

      {/* Active Flash Sale Section (Single Line) */}
      {flashSaleProducts.length > 0 && (
        <section className="home-section-band">
          <div className={`${containerClass} py-8`}>
          <HomepageSectionHeading title="Flash Sale" eyebrow="Limited Time Deals" accent="secondary" />

          <MotionStagger className={singleRowGridClass}>
            {flashSaleProducts.map((product) => (
              <MotionStaggerItem key={product.id} className="min-w-0">
                <CompactProductCard product={product} />
              </MotionStaggerItem>
            ))}
          </MotionStagger>
          <div className="mt-4 flex justify-center">
            <Link href="/shop?flashSale=true" className="inline-flex items-center gap-1.5 rounded-xl border border-secondary/35 bg-secondary/10 px-5 py-2 text-xs font-semibold text-secondary transition hover:bg-secondary hover:text-white">
              View all deals
              <ArrowRight size={13} />
            </Link>
          </div>
          </div>
        </section>
      )}

      {/* New Arrivals (Single Line) */}
      {newArrivals.length > 0 && (
        <section className="home-section-band">
          <div className={`${containerClass} py-8`}>
          <HomepageSectionHeading title="New Arrivals" eyebrow="Fresh Drops" />

          <MotionStagger className={singleRowGridClass}>
            {newArrivals.map((product) => (
              <MotionStaggerItem key={product.id} className="min-w-0">
                <CompactProductCard product={product} />
              </MotionStaggerItem>
            ))}
          </MotionStagger>
          <div className="mt-4 flex justify-center">
            <Link href="/shop?sort=newest" className="inline-flex items-center gap-1.5 rounded-xl border border-primary/35 bg-primary/10 px-5 py-2 text-xs font-semibold text-primary transition hover:bg-primary hover:text-white">
              View all arrivals
              <ArrowRight size={13} />
            </Link>
          </div>
          </div>
        </section>
      )}

      {/* Sleek Mid-Page Collection Banners */}
      {midPageBanners.length > 0 && (
        <section className="home-section-band">
          <div className={`${containerClass} py-8`}>
          <div className={`grid gap-3 ${midPageBanners.length > 1 ? "md:grid-cols-2" : ""}`}>
            {midPageBanners.map((banner) => (
              <article
                key={banner._id}
                className="glass-card relative isolate flex min-h-36 overflow-hidden rounded-xl sm:min-h-44"
              >
                {banner.imageUrl && (
                  <StorefrontImage
                    src={banner.imageUrl}
                    alt={banner.imageAlt}
                    sizes="(max-width: 767px) 100vw, 50vw"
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
          </div>
        </section>
      )}

      {/* Randomized category product rows */}
      {randomizedHomeCategories.map((category) => (
        <section key={category.id} className="home-section-band">
          <div className={`${containerClass} py-8`}>
          <HomepageSectionHeading title={category.name} />

          {/* Single responsive row of stocked products */}
          <MotionStagger className={singleRowGridClass}>
            {category.stockedProducts.map((product) => (
              <MotionStaggerItem key={product.id} className="min-w-0">
                <CompactProductCard product={product} />
              </MotionStaggerItem>
            ))}
          </MotionStagger>

          <div className="mt-4 flex justify-center">
            <Link
              href={`/categories/${encodeURIComponent(category.slug)}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-primary/35 bg-primary/10 px-5 py-2 text-xs font-semibold text-primary transition hover:bg-primary hover:text-white"
            >
              Shop {category.name}
              <ArrowRight size={13} />
            </Link>
          </div>
          </div>
        </section>
      ))}

      {/* Best Sellers / Trending (Single Line) */}
      {topSellingProducts.length > 0 && (
        <section className="home-section-band">
          <div className={`${containerClass} py-8`}>
          <HomepageSectionHeading title="Best Sellers & Trending" eyebrow="Customer Favourites" accent="secondary" />

          <MotionStagger className={singleRowGridClass}>
            {topSellingProducts.slice(0, 6).map((product) => (
              <MotionStaggerItem key={product.id} className="min-w-0">
                <CompactProductCard product={product} />
              </MotionStaggerItem>
            ))}
          </MotionStagger>
          <div className="mt-4 flex justify-center">
            <Link href="/shop" className="inline-flex items-center gap-1.5 rounded-xl border border-primary/35 bg-primary/10 px-5 py-2 text-xs font-semibold text-primary transition hover:bg-primary hover:text-white">
              View all products
              <ArrowRight size={13} />
            </Link>
          </div>
          </div>
        </section>
      )}

      {/* Compact FAQ Accordion Before Footer */}
      <section className="home-section-band pb-10">
        <StoreFaqAccordion />
      </section>
      </div>
    </div>
  );
}
