import Link from "next/link";
import { getAllStorefrontProductListings, getStorefrontProductListing } from "@/lib/store/storefront-listing.service";
import CompactProductCard from "@/components/store/product/compact-product-card";
import HomepageSectionHeading from "@/components/store/home/homepage-section-heading";
import {
  MotionFadeIn,
  MotionStagger,
  MotionStaggerItem,
} from "@/components/shared/motion-primitives";

type ProductsPageProps = {
  searchParams: Promise<{ page?: string; q?: string; minPrice?: string; maxPrice?: string }>;
};

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const params = await searchParams;
  const requestedPage = Number(params.page ?? "1");
  const query = (params.q ?? "").trim().slice(0, 100);
  const parsePriceMinor = (value: string | undefined) => {
    if (value === undefined || value.trim() === "") return undefined;
    const amount = Number(value);
    return Number.isFinite(amount) && amount >= 0 ? Math.round(amount * 100) : undefined;
  };
  const minPriceMinor = parsePriceMinor(params.minPrice);
  const maxPriceMinor = parsePriceMinor(params.maxPrice);
  const hasPriceRange = minPriceMinor !== undefined || maxPriceMinor !== undefined;

  const { products, pagination } = query || hasPriceRange
    ? await (async () => {
        const allProducts = await getAllStorefrontProductListings({ search: query || undefined });
        const filtered = allProducts.filter((product) =>
          (!hasPriceRange || product.inStock)
          && (minPriceMinor === undefined || product.priceMinor >= minPriceMinor)
          && (maxPriceMinor === undefined || product.priceMinor <= maxPriceMinor),
        );
        const pageSize = 12;
        const pageCount = Math.ceil(filtered.length / pageSize);
        const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
        return {
          products: filtered.slice((page - 1) * pageSize, page * pageSize),
          pagination: {
            page,
            pageSize,
            totalProducts: filtered.length,
            totalPages: pageCount,
            hasPrevious: page > 1 && pageCount > 0,
            hasNext: page < pageCount,
          },
        };
      })()
    : await getStorefrontProductListing({ page: requestedPage });

  const buildPageHref = (page: number) => {
    const search = new URLSearchParams();
    search.set("page", String(page));
    if (query) search.set("q", query);
    if (params.minPrice) search.set("minPrice", params.minPrice);
    if (params.maxPrice) search.set("maxPrice", params.maxPrice);
    return `/products?${search.toString()}`;
  };

  return (
    <main className="mx-auto w-full max-w-[1680px] overflow-x-clip px-3 py-6 sm:px-5 lg:px-6">
      <MotionFadeIn>
        <div className="mb-6">
          <HomepageSectionHeading title="All Products" titleAs="h1" />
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

          <nav
            aria-label="Product pagination"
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
        </>
      )}
    </main>
  );
}
