"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import StorefrontImage from "@/components/store/storefront-image";
import {
    ShoppingCart,
    Minus,
    Plus,
    Check,
    Package,
} from "lucide-react";
import { showErrorToast } from "@/lib/sweetalert";
import { useStorefrontState } from "@/components/providers/storefront-state-provider";

type ActiveCoupon = {
    code: string;
    discountType: "PERCENTAGE" | "FIXED";
    discountValue: number;
    minOrderAmountMinor: number;
    maxDiscountAmountMinor: number | null;
    applicableScope: "ALL" | "CATEGORY" | "PRODUCT";
    categoryIds: string[];
    productIds: string[];
};

type ProductImage = {
    imageUrl: string;
    altText: string;
};

type ProductVariant = {
    id: string;
    name: string;
    attributes: Record<string, unknown>;
    priceMinor: number;
    comparePriceMinor: number | null;
    availableQty: number;
    images: ProductImage[];
};

type ProductDetails = {
    id: string;
    name: string;
    slug: string;
    description: string;
    shortDescription: string | null;
    category: {
        id: string;
        name: string;
        slug: string;
    };
    priceMinor: number;
    comparePriceMinor: number | null;
    currency: "BDT";
    availableQty: number;
    inStock: boolean;
    hasVariants: boolean;
    images: ProductImage[];
    variants: ProductVariant[];
};

export default function ProductDetailsClient({
    product,
    focusBuy = false,
}: {
    product: ProductDetails;
    focusBuy?: boolean;
}) {
    const router = useRouter();
    const { optimisticAddToCart } = useStorefrontState();
    const [selectedVariantId, setSelectedVariantId] = useState("");
    const [quantity, setQuantity] = useState(1);
    const [activeImage, setActiveImage] = useState(0);
    const [buyFocused, setBuyFocused] = useState(false);
    const [coupons, setCoupons] = useState<ActiveCoupon[]>([]);
    const [claimedCoupon, setClaimedCoupon] = useState("");
    const [claimMessage, setClaimMessage] = useState("");

    useEffect(() => {
        let cancelled = false;
        void fetch("/api/coupons/active", { cache: "no-store" })
            .then((response) => response.json())
            .then((data) => {
                if (!cancelled && data?.success && Array.isArray(data.coupons)) setCoupons(data.coupons);
            })
            .catch(() => { if (!cancelled) setCoupons([]); });
        try { setClaimedCoupon(window.localStorage.getItem("claimedCouponCode") ?? ""); } catch { setClaimedCoupon(""); }
        return () => { cancelled = true; };
    }, []);

    const productCoupons = coupons.filter((coupon) => coupon.applicableScope === "ALL"
        || (coupon.applicableScope === "CATEGORY" && coupon.categoryIds.includes(product.category.id))
        || (coupon.applicableScope === "PRODUCT" && coupon.productIds.includes(product.id)));

    function claimCoupon(code: string) {
        try { window.localStorage.setItem("claimedCouponCode", code); } catch {
            setClaimMessage("Coupon could not be saved in this browser. You can still enter the code in your cart.");
            return;
        }
        setClaimedCoupon(code);
        setClaimMessage(`${code} saved. It will be applied when you open your cart.`);
        window.setTimeout(() => setClaimMessage(""), 3200);
    }

    useEffect(() => {
        const focusTarget = () => {
            if (!focusBuy && window.location.hash !== "#buy-now") return;
            const target = document.getElementById("buy-now");
            if (!target) return;
            const buyButton = target.querySelector<HTMLButtonElement>("button");
            target.scrollIntoView({
                behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
                block: "center",
            });
            buyButton?.focus({ preventScroll: true });
            setBuyFocused(true);
            const timeout = window.setTimeout(() => setBuyFocused(false), 1800);
            return timeout;
        };

        let timeout: number | undefined;
        const frame = window.requestAnimationFrame(() => {
            timeout = focusTarget();
        });
        const onHashChange = () => {
            if (timeout !== undefined) window.clearTimeout(timeout);
            timeout = focusTarget();
        };
        window.addEventListener("hashchange", onHashChange);
        return () => {
            window.cancelAnimationFrame(frame);
            window.removeEventListener("hashchange", onHashChange);
            if (timeout !== undefined) window.clearTimeout(timeout);
        };
    }, [focusBuy, product.slug]);

    const selectedVariant = useMemo(
        () => product.variants.find(
            (variant) => variant.id === selectedVariantId,
        ),
        [product.variants, selectedVariantId],
    );

    const currentImages = selectedVariant?.images.length
        ? selectedVariant.images
        : product.images;

    const currentPrice = selectedVariant?.priceMinor ?? product.priceMinor;
    const comparePrice =
        selectedVariant?.comparePriceMinor ?? product.comparePriceMinor;

    const availableQty = product.hasVariants
        ? selectedVariant?.availableQty ?? 0
        : product.availableQty;

    const canAdd = product.hasVariants
        ? Boolean(selectedVariant && availableQty > 0)
        : product.inStock;

    function formatPrice(value: number) {
        return new Intl.NumberFormat("en-BD", {
            style: "currency",
            currency: "BDT",
            maximumFractionDigits: 2,
        }).format(value / 100);
    }

    function selectVariant(id: string) {
        setSelectedVariantId(id);
        setQuantity(1);
        setActiveImage(0);
    }

    function handleAddToCart() {
        if (product.hasVariants && !selectedVariant) {
            void showErrorToast({
                title: "Choose an option",
                text: "Please select a product option first.",
            });
            return;
        }

        if (!canAdd || quantity > availableQty) {
            void showErrorToast({
                title: "Currently unavailable",
                text: "Please check the available stock.",
            });
            return;
        }

        void optimisticAddToCart({
            productId: product.id,
            categoryId: product.category.id,
            ...(selectedVariant ? { variantId: selectedVariant.id } : {}),
            quantity,
            unitPriceMinor: currentPrice,
            productNameSnapshot: selectedVariant
                ? `${product.name} (${selectedVariant.name})`
                : product.name,
            imageSnapshot: currentImages[0]?.imageUrl ?? null,
            availableQty,
        });
    }

    async function handleBuyNow() {
        if (product.hasVariants && !selectedVariant) {
            void showErrorToast({
                title: "Choose an option",
                text: "Please select a product option first.",
            });
            return;
        }

        if (!canAdd || quantity > availableQty) {
            void showErrorToast({
                title: "Currently unavailable",
                text: "Please check the available stock.",
            });
            return;
        }

        const added = await optimisticAddToCart({
            productId: product.id,
            categoryId: product.category.id,
            ...(selectedVariant ? { variantId: selectedVariant.id } : {}),
            quantity,
            unitPriceMinor: currentPrice,
            productNameSnapshot: selectedVariant
                ? `${product.name} (${selectedVariant.name})`
                : product.name,
            imageSnapshot: currentImages[0]?.imageUrl ?? null,
            availableQty,
        });

        if (added) router.push("/cart");
    }

    return (
        <div className="mx-auto max-w-6xl px-4 py-6 text-foreground sm:px-6 lg:py-8">
            <nav className="mb-4 text-[11px] text-muted-foreground">
                <Link href="/" className="transition hover:text-primary">Home</Link>
                <span className="mx-1.5">/</span>
                <Link
                    href={`/categories/${encodeURIComponent(product.category.slug)}`}
                    className="transition hover:text-primary"
                >
                    {product.category.name}
                </Link>
                <span className="mx-1.5">/</span>
                <span className="text-foreground">{product.name}</span>
            </nav>

            <div className="grid gap-6 lg:grid-cols-2 lg:gap-10">
                <section>
                    <div className="glass-card relative aspect-square overflow-hidden rounded-2xl">
                        {currentImages[activeImage] ? (
                            <StorefrontImage
                                src={currentImages[activeImage].imageUrl}
                                alt={currentImages[activeImage].altText}
                                sizes="(max-width: 1024px) 100vw, 50vw"
                                loading="eager"
                                fetchPriority="high"
                                className="object-contain p-4"
                            />
                        ) : (
                            <div className="flex h-full flex-col items-center justify-center gap-3 text-muted-foreground">
                                <Package className="h-14 w-14" />
                                <span className="text-sm">Image coming soon</span>
                            </div>
                        )}
                    </div>

                    {currentImages.length > 1 && (
                        <div className="mt-4 grid grid-cols-5 gap-3 sm:grid-cols-6">
                            {currentImages.map((image, index) => (
                                <button
                                    key={`${image.imageUrl}-${index}`}
                                    type="button"
                                    onClick={() => setActiveImage(index)}
                                    aria-label={`View product image ${index + 1}`}
                                    aria-pressed={activeImage === index}
                                    className={`relative aspect-square overflow-hidden rounded-xl border bg-card ${
                                        activeImage === index
                                            ? "border-primary ring-2 ring-primary/20"
                                            : "border-border hover:border-primary/50"
                                    }`}
                                >
                                    <StorefrontImage
                                        src={image.imageUrl}
                                        alt={image.altText}
                                        sizes="100px"
                                        className="object-contain p-1"
                                    />
                                </button>
                            ))}
                        </div>
                    )}
                </section>

                <section className="glass-card min-w-0 rounded-2xl p-5 sm:p-6">
                    <span className="inline-flex rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                        {product.category.name}
                    </span>

                    <h1 className="mt-3 text-xl font-bold tracking-tight sm:text-2xl">
                        {product.name}
                    </h1>

                    {product.shortDescription && (
                        <p className="mt-2.5 text-xs leading-5 text-muted-foreground sm:text-sm">
                            {product.shortDescription}
                        </p>
                    )}

                    <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
                        <span className="text-2xl font-bold text-primary">
                            {formatPrice(currentPrice)}
                        </span>
                        {comparePrice !== null && comparePrice > currentPrice && (
                            <span className="text-sm text-muted-foreground line-through">
                                {formatPrice(comparePrice)}
                            </span>
                        )}
                        {product.hasVariants && (
                            <span className="text-[11px] text-muted-foreground">
                                {selectedVariant ? "Selected option" : "Starting price"}
                            </span>
                        )}
                    </div>

                    {productCoupons.length > 0 && (
                        <div className="mt-4 space-y-2" aria-label="Available offers">
                            {productCoupons.map((coupon) => (
                                <div key={coupon.code} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2.5">
                                    <div className="min-w-0">
                                        <p className="text-xs font-semibold text-primary">
                                            {coupon.discountType === "PERCENTAGE" ? `${coupon.discountValue}% OFF` : `${formatPrice(coupon.discountValue)} OFF`} · {coupon.code}
                                        </p>
                                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                                            Min {formatPrice(coupon.minOrderAmountMinor)}{coupon.maxDiscountAmountMinor ? ` · Max ${formatPrice(coupon.maxDiscountAmountMinor)}` : ""}
                                        </p>
                                    </div>
                                    <button type="button" onClick={() => claimCoupon(coupon.code)} className="rounded-lg border border-primary/30 px-3 py-1.5 text-[11px] font-semibold text-primary hover:bg-primary/10">
                                        {claimedCoupon === coupon.code ? "✓ Claimed" : "Claim Coupon"}
                                    </button>
                                </div>
                            ))}
                            {claimMessage && <p role="status" className="text-[11px] text-secondary">{claimMessage}</p>}
                        </div>
                    )}

                    {product.hasVariants && (
                        <div className="mt-5">
                            <h2 className="mb-2 text-xs font-semibold text-foreground">
                                Choose an option
                            </h2>
                            <div className="flex flex-wrap gap-2">
                                {product.variants.map((variant) => {
                                    const selected =
                                        selectedVariantId === variant.id;
                                    const unavailable =
                                        variant.availableQty <= 0;

                                    return (
                                        <button
                                            key={variant.id}
                                            type="button"
                                            disabled={unavailable}
                                            onClick={() => selectVariant(variant.id)}
                                            aria-pressed={selected}
                                            className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                                                selected
                                                    ? "border-primary bg-primary/15 text-primary ring-2 ring-primary/15"
                                                    : "border-border bg-background/50 hover:border-primary/50"
                                            } disabled:cursor-not-allowed disabled:opacity-40`}
                                        >
                                            <span className="flex items-center gap-1.5">
                                                {variant.name}
                                                {selected && <Check className="h-3.5 w-3.5" />}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <div className="mt-4 flex items-center gap-2 text-xs">
                        {canAdd ? (
                            <>
                                <span className="h-2 w-2 rounded-full bg-secondary" />
                                <span className="font-medium text-secondary">
                                    {availableQty <= 5
                                        ? `Only ${availableQty} left`
                                        : "In stock"}
                                </span>
                            </>
                        ) : (
                            <>
                                <span className="h-2 w-2 rounded-full bg-muted-foreground" />
                                <span className="font-medium text-muted-foreground">
                                    {product.hasVariants && !selectedVariant
                                        ? "Select an option to check availability"
                                        : "Out of stock"}
                                </span>
                            </>
                        )}
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-3">
                        <div className="flex h-10 items-center rounded-xl border border-border bg-background/50">
                            <button
                                type="button"
                                onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                                disabled={quantity <= 1}
                                className="flex h-full w-9 items-center justify-center text-muted-foreground transition hover:text-primary disabled:opacity-40"
                                aria-label="Decrease quantity"
                            >
                                <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-8 text-center text-xs font-semibold">
                                {quantity}
                            </span>
                            <button
                                type="button"
                                onClick={() => setQuantity((value) => Math.min(availableQty, value + 1))}
                                disabled={!canAdd || quantity >= availableQty}
                                className="flex h-full w-9 items-center justify-center text-muted-foreground transition hover:text-primary disabled:opacity-40"
                                aria-label="Increase quantity"
                            >
                                <Plus className="h-3.5 w-3.5" />
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={handleAddToCart}
                            disabled={!canAdd}
                            className="flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground shadow-sm transition hover:bg-secondary active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none sm:min-w-44"
                        >
                            <ShoppingCart className="h-3.5 w-3.5" />
                            Add to Cart
                        </button>
                    </div>

                    <div id="buy-now" className={`mt-3 rounded-xl transition-shadow motion-reduce:transition-none ${buyFocused ? "ring-2 ring-[#4F46E5] ring-offset-2 ring-offset-white shadow-[0_0_0_6px_rgba(234,88,12,0.12)]" : ""}`}>
                        <button
                            type="button"
                            onClick={() => void handleBuyNow()}
                            disabled={!product.inStock}
                            className="min-h-11 w-full rounded-xl bg-[#1E1B4B] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#4F46E5] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transform-none motion-reduce:transition-none"
                        >
                            Buy Now
                        </button>
                    </div>

                    <div className="mt-6 border-t border-border pt-5">
                        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Product details</h2>
                        <div className="mt-4 whitespace-pre-line text-sm leading-7 text-muted-foreground">
                            {product.description || "No additional description available."}
                        </div>
                    </div>
                </section>
            </div>
        </div>
    );
}
