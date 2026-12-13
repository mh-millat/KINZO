import Link from "next/link";
import { Package } from "lucide-react";
import StorefrontImage from "@/components/store/storefront-image";
import CompactProductCardActions from "./compact-product-card-actions";

export type CompactProductCardData = {
  id: string;
  name: string;
  slug: string;
  priceMinor: number | null;
  comparePriceMinor: number | null;
  imageUrl: string | null;
  imageAlt: string;
  inStock: boolean;
  hasVariants: boolean;
};

function formatPrice(priceMinor: number) {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 0,
  }).format(priceMinor / 100);
}

export default function CompactProductCard({
  product,
  imageLoading = "lazy",
  imageFetchPriority,
}: {
  product: CompactProductCardData;
  imageLoading?: "eager" | "lazy";
  imageFetchPriority?: "high" | "low" | "auto";
}) {
  if (product.priceMinor === null) return null;

  return (
    <article className="kinzo-product-card glass-card group relative flex min-w-0 w-full flex-col overflow-hidden rounded-2xl">
      <Link
        href={`/products/${encodeURIComponent(product.slug)}`}
        className="flex min-w-0 flex-1 flex-col"
      >
        <div className="relative aspect-square w-full overflow-hidden bg-muted/60">
          {product.imageUrl ? (
            <StorefrontImage
              src={product.imageUrl}
              alt={product.imageAlt}
              sizes="(max-width: 639px) 50vw, (max-width: 767px) 33vw, (max-width: 1023px) 25vw, (max-width: 1279px) 20vw, 16vw"
              loading={imageLoading}
              fetchPriority={imageFetchPriority}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-muted-foreground">
              <Package size={24} />
            </div>
          )}
        </div>

        <div className="min-h-[68px] flex-1 px-2 pb-12 pt-2">
          <h3 className="line-clamp-1 text-xs font-medium leading-snug text-foreground">
            {product.name}
          </h3>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xs font-bold text-primary sm:text-sm">
              {formatPrice(product.priceMinor)}
            </span>
            {product.comparePriceMinor !== null &&
              product.comparePriceMinor > product.priceMinor && (
                <span className="text-[10px] text-muted-foreground line-through">
                  {formatPrice(product.comparePriceMinor)}
                </span>
              )}
          </div>
        </div>
      </Link>
      <CompactProductCardActions product={product} />
    </article>
  );
}
