import Link from "next/link";
import { notFound } from "next/navigation";
import { getStoreCategoryProducts } from "@/lib/store/storefront.service";
import CompactProductCard from "@/components/store/product/compact-product-card";
import {
  MotionFadeIn,
  MotionStagger,
  MotionStaggerItem,
} from "@/components/shared/motion-primitives";

export default async function StoreCategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const requestedPage = Number(query.page ?? "1");

  const result = await getStoreCategoryProducts(slug, requestedPage);
  if (!result) notFound();

  const { category, products, pagination } = result;
  const customBanner = category.bannerUrl || null;

  return (
    <div className="mx-auto min-h-screen w-full max-w-[1680px] px-3 py-6 text-foreground sm:px-5 lg:px-6">
      <nav className="mb-4 text-[11px] text-muted-foreground">
        <Link href="/" className="transition hover:text-primary">
          Home
        </Link>
        <span className="mx-1.5">/</span>
        <Link href="/categories" className="transition hover:text-primary">
          Categories
        </Link>
        <span className="mx-1.5">/</span>
        <span className="text-foreground">{category.name}</span>
      </nav>

      <MotionFadeIn>
        <header className="glass-card relative isolate mb-6 flex min-h-32 items-center overflow-hidden rounded-xl bg-gradient-to-br from-primary/15 via-card to-secondary/10 px-5 py-6 sm:min-h-40 sm:px-7">
          {customBanner && (
            <>
              <img
                src={customBanner}
                alt={category.name}
                fetchPriority="high"
                className="absolute inset-0 -z-20 h-full w-full object-cover"
              />
              <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0D0F14]/85 via-[#0D0F14]/50 to-transparent" />
            </>
          )}

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
              KINZO COLLECTION
            </p>
            <h1 className={`mt-1 text-xl font-bold tracking-tight sm:text-2xl ${customBanner ? "text-white" : "text-foreground"}`}>
              {category.name}
            </h1>
            <p className={`mt-1 text-xs ${customBanner ? "text-white/80" : "text-muted-foreground"}`}>
              {pagination.totalProducts}{" "}
              {pagination.totalProducts === 1 ? "product" : "products"} available
            </p>
          </div>
        </header>
      </MotionFadeIn>

      {products.length > 0 ? (
        <>
          <MotionStagger className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {products.map((product) => (
              <MotionStaggerItem key={product.id}>
                <CompactProductCard product={product} />
              </MotionStaggerItem>
            ))}
          </MotionStagger>

          {pagination.totalPages > 1 && (
            <nav
              aria-label="Category pagination"
              className="mt-7 flex items-center justify-center gap-3"
            >
              {pagination.page > 1 ? (
                <Link
                  href={`/categories/${encodeURIComponent(slug)}?page=${pagination.page - 1}`}
                  className="glass-card rounded-xl px-3.5 py-2 text-xs font-medium text-foreground hover:text-primary"
                >
                  Previous
                </Link>
              ) : (
                <span className="rounded-xl border border-border px-3.5 py-2 text-xs text-muted-foreground opacity-50">
                  Previous
                </span>
              )}

              <span className="text-xs text-muted-foreground">
                Page {pagination.page} of {pagination.totalPages}
              </span>

              {pagination.page < pagination.totalPages ? (
                <Link
                  href={`/categories/${encodeURIComponent(slug)}?page=${pagination.page + 1}`}
                  className="glass-card rounded-xl px-3.5 py-2 text-xs font-medium text-foreground hover:text-primary"
                >
                  Next
                </Link>
              ) : (
                <span className="rounded-xl border border-border px-3.5 py-2 text-xs text-muted-foreground opacity-50">
                  Next
                </span>
              )}
            </nav>
          )}
        </>
      ) : (
        <div className="glass-card rounded-xl px-5 py-12 text-center">
          <h2 className="text-sm font-semibold text-foreground">
            No products in this collection yet
          </h2>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Please check back soon.
          </p>
        </div>
      )}
    </div>
  );
}
