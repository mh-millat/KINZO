import Link from "next/link";
import { getStorefrontProductListing } from "@/lib/store/storefront-listing.service";
import CompactProductCard from "@/components/store/product/compact-product-card";
import {
  MotionFadeIn,
  MotionStagger,
  MotionStaggerItem,
} from "@/components/shared/motion-primitives";

type ShopPageProps = {
  searchParams: Promise<{
    page?: string;
    sort?: string;
    flashSale?: string;
  }>;
};

export default async function ShopPage({ searchParams }: ShopPageProps) {
  const params = await searchParams;
  const requestedPage = Number(params.page ?? "1");
  const isNewest = params.sort === "newest";
  const isFlashSale = params.flashSale === "true";

  const { products, pagination } = await getStorefrontProductListing({
    page: requestedPage,
    sort: isNewest ? "newest" : undefined,
    flashSale: isFlashSale,
  });

  const title = isFlashSale
    ? "Flash Sale"
    : isNewest
      ? "New Arrivals"
      : "All Products";

  const subtitle = isFlashSale
    ? "Limited-time markdowns across KINZO."
    : isNewest
      ? "Fresh drops just added to the store."
      : "Explore our complete collection.";

  const buildPageHref = (page: number) => {
    const q = new URLSearchParams();
    q.set("page", String(page));
    if (isNewest) q.set("sort", "newest");
    if (isFlashSale) q.set("flashSale", "true");
    return `/shop?${q.toString()}`;
  };

  return (
    <main className="mx-auto w-full max-w-[1680px] overflow-x-clip px-3 py-6 sm:px-5 lg:px-6">
      <MotionFadeIn>
        <div className="glass-card mb-6 rounded-2xl bg-gradient-to-br from-primary/15 via-card to-secondary/10 px-5 py-6 sm:px-7">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
            KINZO Store
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            {title}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
        </div>
      </MotionFadeIn>

      {products.length === 0 ? (
        <div className="glass-card rounded-2xl px-5 py-12 text-center">
          <h2 className="text-sm font-semibold text-foreground">
            No products found
          </h2>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Please check back later for new products.
          </p>
        </div>
      ) : (
        <>
          <MotionStagger className="min-w-0 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-6">
            {products.map((product, index) => (
              <MotionStaggerItem key={product.id} className="min-w-0">
                <CompactProductCard
                  product={product}
                  imageLoading={index === 0 ? "eager" : "lazy"}
                  imageFetchPriority={index === 0 ? "high" : "auto"}
                />
              </MotionStaggerItem>
            ))}
          </MotionStagger>

          {pagination.totalPages > 1 && (
            <nav
              aria-label="Shop pagination"
              className="mt-7 flex items-center justify-center gap-3"
            >
              {pagination.hasPrevious ? (
                <Link
                  href={buildPageHref(pagination.page - 1)}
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
                Page {pagination.page} of {pagination.totalPages || 1}
              </span>

              {pagination.hasNext ? (
                <Link
                  href={buildPageHref(pagination.page + 1)}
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
      )}
    </main>
  );
}
