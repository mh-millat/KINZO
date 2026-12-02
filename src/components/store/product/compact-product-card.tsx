"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart, ShoppingBag, Package } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import { useStorefrontState } from "@/components/providers/storefront-state-provider";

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
}: {
  product: CompactProductCardData;
}) {
  const router = useRouter();
  const { wishlistIds, optimisticAddToCart, optimisticToggleWishlist } =
    useStorefrontState();

  if (product.priceMinor === null) return null;

  const wishlisted = wishlistIds.has(product.id);
  const discountPercent =
    product.comparePriceMinor !== null && product.comparePriceMinor > product.priceMinor
      ? Math.round(
          ((product.comparePriceMinor - product.priceMinor) / product.comparePriceMinor) * 100,
        )
      : 0;

  function handleQuickAdd(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();

    if (product.hasVariants) {
      router.push(`/products/${encodeURIComponent(product.slug)}`);
      return;
    }

    if (!product.inStock) return;

    void optimisticAddToCart({
      productId: product.id,
      quantity: 1,
      unitPriceMinor: product.priceMinor!,
      productNameSnapshot: product.name,
      imageSnapshot: product.imageUrl,
      availableQty: 10,
    });
  }

  function handleWishlist(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    void optimisticToggleWishlist(product.id);
  }

  function handleBuyNow(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();

    if (product.hasVariants) {
      router.push(`/products/${encodeURIComponent(product.slug)}`);
      return;
    }

    if (!product.inStock) return;

    void optimisticAddToCart({
      productId: product.id,
      quantity: 1,
      unitPriceMinor: product.priceMinor!,
      productNameSnapshot: product.name,
      imageSnapshot: product.imageUrl,
      availableQty: 10,
    });
    router.push("/checkout");
  }

  return (
    <MotionConfig reducedMotion="user">
      <motion.article
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.98 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        className="glass-card group relative flex flex-col overflow-hidden rounded-2xl"
      >
        <Link
          href={`/products/${encodeURIComponent(product.slug)}`}
          className="flex flex-1 flex-col"
        >
          <div className="relative aspect-square w-full overflow-hidden bg-muted/60">
            {product.imageUrl ? (
              <img
                src={product.imageUrl}
                alt={product.imageAlt}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground">
                <Package size={24} />
              </div>
            )}

            {discountPercent > 0 && (
              <span className="absolute left-2 top-2 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-secondary-foreground shadow-sm">
                -{discountPercent}%
              </span>
            )}

            {!product.inStock && (
              <span className="absolute right-2 top-2 rounded-full bg-background/85 px-2 py-0.5 text-[10px] font-medium text-muted-foreground backdrop-blur-sm">
                Sold out
              </span>
            )}

            <div className="absolute bottom-2 right-2 flex items-center gap-1.5">
              <button
                type="button"
                aria-label={wishlisted ? "Remove from wishlist" : "Save to wishlist"}
                onClick={handleWishlist}
                className={`flex h-7 w-7 items-center justify-center rounded-full backdrop-blur-md transition active:scale-90 ${
                  wishlisted
                    ? "bg-secondary text-secondary-foreground"
                    : "bg-background/75 text-foreground hover:bg-secondary hover:text-secondary-foreground"
                }`}
              >
                <Heart size={13} className={wishlisted ? "fill-current" : ""} />
              </button>
              <button
                type="button"
                aria-label={product.hasVariants ? "Select option" : "Quick add to cart"}
                onClick={handleQuickAdd}
                disabled={!product.inStock}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-white shadow-sm transition hover:opacity-90 active:scale-90 disabled:opacity-40"
              >
                <ShoppingBag size={13} />
              </button>
            </div>
          </div>

          <div className="flex flex-1 flex-col justify-between p-2">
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

            <div className="mt-2 flex items-center gap-1">
              <button
                type="button"
                onClick={handleQuickAdd}
                disabled={!product.inStock}
                className="flex-1 rounded-lg border border-primary/30 bg-primary/10 px-2 py-1 text-[10px] font-semibold text-primary transition hover:bg-primary hover:text-white disabled:opacity-40"
              >
                {product.hasVariants ? "Select Size" : "Add to Cart"}
              </button>
              <button
                type="button"
                onClick={handleBuyNow}
                disabled={!product.inStock}
                className="flex-1 rounded-lg bg-secondary/15 px-2 py-1 text-[10px] font-semibold text-secondary transition hover:bg-secondary hover:text-secondary-foreground disabled:opacity-40"
              >
                Buy Now
              </button>
            </div>
          </div>
        </Link>
      </motion.article>
    </MotionConfig>
  );
}
