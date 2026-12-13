import Link from "next/link";
import { notFound } from "next/navigation";
import { getActiveBrandBySlug } from "@/lib/brand/brand.service";
import { getStorefrontProductListing } from "@/lib/store/storefront-listing.service";
import CompactProductCard from "@/components/store/product/compact-product-card";
import StorefrontImage from "@/components/store/storefront-image";
import {
  MotionFadeIn,
  MotionStagger,
  MotionStaggerItem,
} from "@/components/shared/motion-primitives";

type BrandPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
};

export default async function BrandPage({
  params,
  searchParams,
}: BrandPageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const brand = await getActiveBrandBySlug(slug);

  if (!brand) notFound();

  const page = Number(query.page ?? "1");
  const { products, pagination } = await getStorefrontProductListing({
    page,
    brandId: brand._id,
  });

  return (
    <main className="mx-auto w-full max-w-[1680px] overflow-x-clip px-3 py-6 sm:px-5 lg:px-6">
      <MotionFadeIn>
        <div className="glass-card mb-6 flex flex-col items-center gap-4 rounded-2xl p-5 text-center sm:flex-row sm:text-left">
          {brand.logoUrl ? (
            <div className="relative h-16 w-24 shrink-0">
              <StorefrontImage
                src={brand.logoUrl}
                alt={`${brand.name} logo`}
                sizes="96px"
                className="object-contain"
              />
            </div>
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/15 text-xl font-bold text-primary">
              {brand.name.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
              Brand
            </p>
            <h1 className="mt-0.5 text-xl font-bold text-foreground sm:text-2xl">
              {brand.name}
            </h1>
            {brand.description && (
              <p className="mt-1 text-xs text-muted-foreground">
                {brand.description}
              </p>
            )}
          </div>
        </div>
      </MotionFadeIn>

      {products.length === 0 ? (
        <div className="glass-card rounded-2xl px-5 py-12 text-center">
          <h2 className="text-sm font-semibold text-foreground">
            No products available
          </h2>
          <p className="mt-1.5 text-xs text-muted-foreground">
            This brand has no published products yet.
          </p>
        </div>
      ) : (
        <>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Products</h2>
            <span className="text-xs text-muted-foreground">
              {pagination.totalProducts} items
            </span>
          </div>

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
            aria-label="Brand pagination"
            className="mt-7 flex items-center justify-center gap-3"
          >
            {pagination.hasPrevious ? (
              <Link
                href={`/brands/${encodeURIComponent(slug)}?page=${pagination.page - 1}`}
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
                href={`/brands/${encodeURIComponent(slug)}?page=${pagination.page + 1}`}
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
