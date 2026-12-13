import Link from "next/link";
import { getActiveBrands } from "@/lib/brand/brand.service";
import {
  MotionFadeIn,
  MotionStagger,
  MotionStaggerItem,
} from "@/components/shared/motion-primitives";
import StorefrontImage from "@/components/store/storefront-image";

export default async function BrandsPage() {
  const brands = await getActiveBrands();

  return (
    <main className="mx-auto w-full max-w-[1680px] overflow-x-clip px-3 py-6 sm:px-5 lg:px-6">
      <MotionFadeIn>
        <div className="mb-6">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
            KINZO Store
          </p>
          <h1 className="mt-0.5 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Shop by Brand
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Explore products from your favorite brands.
          </p>
        </div>
      </MotionFadeIn>

      {brands.length === 0 ? (
        <div className="glass-card rounded-2xl px-5 py-12 text-center">
          <h2 className="text-sm font-semibold text-foreground">
            No brands available
          </h2>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Please check back later.
          </p>
        </div>
      ) : (
        <MotionStagger className="min-w-0 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-6">
          {brands.map((brand) => (
            <MotionStaggerItem key={brand._id} className="min-w-0">
              <Link
                href={`/brands/${brand.slug}`}
                className="glass-card group flex min-h-36 min-w-0 flex-col items-center justify-center gap-2.5 rounded-2xl p-4 text-center hover:-translate-y-0.5"
              >
                {brand.logoUrl ? (
                  <div className="relative h-12 w-full">
                    <StorefrontImage
                      src={brand.logoUrl}
                      alt={`${brand.name} logo`}
                      sizes="(max-width: 639px) 50vw, 160px"
                      loading="lazy"
                      className="object-contain"
                    />
                  </div>
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-base font-bold text-primary">
                    {brand.name.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <h2 className="line-clamp-1 text-xs font-semibold text-foreground sm:text-sm">
                  {brand.name}
                </h2>
                {brand.description && (
                  <p className="line-clamp-1 text-[11px] text-muted-foreground">
                    {brand.description}
                  </p>
                )}
              </Link>
            </MotionStaggerItem>
          ))}
        </MotionStagger>
      )}
    </main>
  );
}
