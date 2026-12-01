import Link from "next/link";
import { getActiveHomepageBanners } from "@/lib/admin/admin-homepage.service";
import {
  getStorefrontCategories,
  getTopSellingProducts,
} from "@/lib/store/storefront.service";
import CompactProductCard from "@/components/store/product/compact-product-card";
import {
  MotionFadeIn,
  MotionStagger,
  MotionStaggerItem,
} from "@/components/shared/motion-primitives";

export default async function StoreHomePage() {
  const [banners, topSellingProducts, categories] = await Promise.all([
    getActiveHomepageBanners().catch(() => []),
    getTopSellingProducts().catch(() => []),
    getStorefrontCategories().catch(() => []),
  ]);

  const visibleCategories = categories.filter(
    (category) => category.products.length > 0,
  );

  return (
    <div className="min-h-screen">
      {banners.length > 0 ? (
        <section className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">
          <MotionFadeIn>
            <div className="grid gap-3 md:grid-cols-2">
              {banners.map((banner) => (
                <article
                  key={banner._id}
                  className="glass-card relative isolate flex min-h-48 overflow-hidden rounded-2xl sm:min-h-56"
                >
                  {banner.imageUrl && (
                    <img
                      src={banner.imageUrl}
                      alt={banner.imageAlt}
                      fetchPriority="high"
                      className="absolute inset-0 -z-20 h-full w-full object-cover"
                    />
                  )}

                  <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/80 via-black/45 to-transparent" />

                  <div className="flex w-full max-w-md flex-col items-start justify-center p-5 sm:p-7">
                    <h1 className="text-xl font-bold leading-tight text-white sm:text-2xl">
                      {banner.title}
                    </h1>

                    {banner.subtitle && (
                      <p className="mt-1.5 max-w-sm text-xs leading-5 text-white/85 sm:text-sm">
                        {banner.subtitle}
                      </p>
                    )}

                    {banner.ctaLabel && (
                      <Link
                        href={banner.ctaUrl}
                        className="mt-4 inline-flex min-h-9 items-center justify-center rounded-xl bg-primary px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-secondary"
                      >
                        {banner.ctaLabel}
                      </Link>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </MotionFadeIn>
        </section>
      ) : (
        <section className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
          <MotionFadeIn>
            <div className="glass-card flex flex-col items-start justify-between gap-5 rounded-2xl p-6 sm:flex-row sm:items-center sm:p-8">
              <div className="max-w-xl">
                <span className="inline-flex items-center rounded-full bg-secondary/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-secondary">
                  Welcome to KINZO
                </span>

                <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  Curated essentials.{" "}
                  <span className="bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                    Crafted for everyday.
                  </span>
                </h1>

                <p className="mt-2 max-w-md text-xs leading-5 text-muted-foreground sm:text-sm">
                  Discover quality products with fast Cash on Delivery across Bangladesh.
                </p>

                <Link
                  href="#products"
                  className="mt-4 inline-flex min-h-9 items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition hover:bg-secondary"
                >
                  Explore Products
                </Link>
              </div>

              <div className="glass-card hidden shrink-0 rounded-2xl px-6 py-4 text-center sm:block">
                <span className="bg-gradient-to-r from-primary to-secondary bg-clip-text text-3xl font-black tracking-tighter text-transparent">
                  KINZO
                </span>
                <p className="mt-1 text-[10px] font-medium tracking-[0.2em] text-muted-foreground">
                  YOUR EVERYDAY STORE
                </p>
              </div>
            </div>
          </MotionFadeIn>
        </section>
      )}

      {topSellingProducts.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-9 sm:px-6">
          <MotionFadeIn delay={0.05}>
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
                  Customer favourites
                </p>
                <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground sm:text-xl">
                  Top Selling
                </h2>
              </div>
              <Link
                href="/products"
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
          </MotionFadeIn>
        </section>
      )}

      <section
        id="products"
        className="mx-auto max-w-6xl scroll-mt-20 px-4 py-9 sm:px-6"
      >
        <div className="mb-6">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">
            Discover KINZO
          </p>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight text-foreground sm:text-xl">
            Shop by Category
          </h2>
        </div>

        {visibleCategories.length > 0 ? (
          <div className="space-y-9">
            {visibleCategories.map((category) => (
              <section key={category.id}>
                <div className="mb-3.5 flex items-center justify-between gap-4">
                  <h3 className="text-base font-semibold text-foreground sm:text-lg">
                    {category.name}
                  </h3>

                  <Link
                    href={`/categories/${encodeURIComponent(category.slug)}`}
                    className="shrink-0 text-xs font-semibold text-primary transition hover:text-secondary"
                  >
                    View all
                  </Link>
                </div>

                <MotionStagger className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-5">
                  {category.products.map((product) => (
                    <MotionStaggerItem key={product.id}>
                      <CompactProductCard product={product} />
                    </MotionStaggerItem>
                  ))}
                </MotionStagger>
              </section>
            ))}
          </div>
        ) : topSellingProducts.length === 0 ? (
          <div className="glass-card rounded-2xl px-6 py-10 text-center">
            <h3 className="text-sm font-semibold text-foreground">
              Products are coming soon
            </h3>
            <p className="mt-1.5 text-xs text-muted-foreground">
              We are preparing our collection. Please check back soon.
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}
