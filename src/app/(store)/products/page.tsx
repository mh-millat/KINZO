import Link from "next/link";
import { getStorefrontProductListing } from "@/lib/store/storefront-listing.service";
import CompactProductCard from "@/components/store/product/compact-product-card";
import {
  MotionFadeIn,
  MotionStagger,
  MotionStaggerItem,
} from "@/components/shared/motion-primitives";

type ProductsPageProps = {
  searchParams: Promise<{ page?: string }>;
};

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const params = await searchParams;
  const requestedPage = Number(params.page ?? "1");
  const { products, pagination } = await getStorefrontProductListing({
    page: requestedPage,
  });

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      <MotionFadeIn>
        <div className="mb-6">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
            KINZO Store
          </p>
          <h1 className="mt-0.5 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            All Products
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Explore our available products.
          </p>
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
          <MotionStagger className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-5">
            {products.map((product) => (
              <MotionStaggerItem key={product.id}>
                <CompactProductCard product={product} />
              </MotionStaggerItem>
            ))}
          </MotionStagger>

          <nav
            aria-label="Product pagination"
            className="mt-7 flex items-center justify-center gap-3"
          >
            {pagination.hasPrevious ? (
              <Link
                href={`/products?page=${pagination.page - 1}`}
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
                href={`/products?page=${pagination.page + 1}`}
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
