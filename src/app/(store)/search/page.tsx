import Link from "next/link";
import { getStorefrontProductListing } from "@/lib/store/storefront-listing.service";
import CompactProductCard from "@/components/store/product/compact-product-card";
import {
  MotionFadeIn,
  MotionStagger,
  MotionStaggerItem,
} from "@/components/shared/motion-primitives";

type SearchPageProps = {
  searchParams: Promise<{ q?: string; page?: string }>;
};

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const query = (params.q ?? "").trim().slice(0, 100);
  const requestedPage = Number(params.page ?? "1");

  const { products, pagination } = query
    ? await getStorefrontProductListing({
        page: requestedPage,
        search: query,
      })
    : { products: [], pagination: null };

  return (
    <main className="mx-auto w-full max-w-[1680px] overflow-x-clip px-3 py-6 sm:px-5 lg:px-6">
      <MotionFadeIn>
        <div className="mb-6">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
            KINZO Store
          </p>
          <h1 className="mt-0.5 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Search Products
          </h1>
          {query ? (
            <p className="mt-1 text-xs text-muted-foreground">
              Search results for &quot;{query}&quot;
            </p>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">
              Enter a product name in the search bar to find products.
            </p>
          )}
        </div>
      </MotionFadeIn>

      {!query ? (
        <div className="glass-card rounded-2xl px-5 py-12 text-center">
          <h2 className="text-sm font-semibold text-foreground">
            What are you looking for?
          </h2>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Use the search bar above to discover products.
          </p>
        </div>
      ) : products.length === 0 ? (
        <div className="glass-card rounded-2xl px-5 py-12 text-center">
          <h2 className="text-sm font-semibold text-foreground">
            No products found
          </h2>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Try another product name or a different keyword.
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

          {pagination && (
            <nav
              aria-label="Search pagination"
              className="mt-7 flex items-center justify-center gap-3"
            >
              {pagination.hasPrevious ? (
                <Link
                  href={`/search?q=${encodeURIComponent(query)}&page=${pagination.page - 1}`}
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
                  href={`/search?q=${encodeURIComponent(query)}&page=${pagination.page + 1}`}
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
