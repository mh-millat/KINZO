"use client";

import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { useStorefrontState } from "@/components/providers/storefront-state-provider";
import type { CompactProductCardData } from "./compact-product-card";

export default function CompactProductCardActions({
  product,
}: {
  product: CompactProductCardData;
}) {
  const router = useRouter();
  const { wishlistIds, optimisticAddToCart, optimisticToggleWishlist } = useStorefrontState();
  const wishlisted = wishlistIds.has(product.id);
  const discountPercent =
    product.comparePriceMinor !== null &&
    product.priceMinor !== null &&
    product.comparePriceMinor > product.priceMinor
      ? Math.round(
          ((product.comparePriceMinor - product.priceMinor) /
            product.comparePriceMinor) *
            100,
        )
      : 0;

  async function handleBuyNow() {
    if (product.hasVariants) {
      router.push(`/products/${encodeURIComponent(product.slug)}`);
      return;
    }

    if (!product.inStock || product.priceMinor === null) return;

    const added = await optimisticAddToCart({
      productId: product.id,
      quantity: 1,
      unitPriceMinor: product.priceMinor,
      productNameSnapshot: product.name,
      imageSnapshot: product.imageUrl,
      availableQty: 10,
    });

    if (added) router.push("/cart");
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      <div className="absolute inset-x-2 top-2 flex justify-end">
        {discountPercent > 0 && (
          <span className="mr-auto rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-secondary-foreground shadow-sm">
            -{discountPercent}%
          </span>
        )}
        {!product.inStock && (
          <span className="mr-2 rounded-full bg-background/90 px-2 py-0.5 text-[10px] font-medium text-muted-foreground backdrop-blur-sm">
            Sold out
          </span>
        )}
        <button
          type="button"
          aria-label={wishlisted ? "Remove from wishlist" : "Save to wishlist"}
          onClick={() => void optimisticToggleWishlist(product.id)}
          className={`pointer-events-auto flex h-7 w-7 items-center justify-center rounded-full backdrop-blur-md transition active:scale-90 ${
            wishlisted
              ? "bg-secondary text-secondary-foreground"
              : "bg-background/85 text-foreground hover:bg-secondary hover:text-secondary-foreground"
          }`}
        >
          <Heart size={13} className={wishlisted ? "fill-current" : ""} />
        </button>
      </div>
      <button
        type="button"
        onClick={() => void handleBuyNow()}
        disabled={!product.inStock}
        className="pointer-events-auto absolute inset-x-2 bottom-2 rounded-lg bg-primary px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-secondary hover:text-secondary-foreground disabled:opacity-40"
      >
        {product.inStock ? "Buy Now" : "Sold Out"}
      </button>
    </div>
  );
}
