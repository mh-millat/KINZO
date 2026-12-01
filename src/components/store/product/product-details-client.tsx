"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import {
    ShoppingCart,
    Minus,
    Plus,
    Check,
    Package,
} from "lucide-react";
import {
    showSuccess,
    showErrorToast,
} from "@/lib/sweetalert";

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
}: {
    product: ProductDetails;
}) {
    const router = useRouter();
    const pathname = usePathname();

    const [selectedVariantId, setSelectedVariantId] = useState("");
    const [quantity, setQuantity] = useState(1);
    const [activeImage, setActiveImage] = useState(0);
    const [adding, setAdding] = useState(false);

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

    async function handleAddToCart() {
        if (product.hasVariants && !selectedVariant) {
            await showErrorToast({
                title: "Choose an option",
                text: "Please select a product option first.",
            });
            return;
        }

        if (!canAdd || quantity > availableQty) {
            await showErrorToast({
                title: "Currently unavailable",
                text: "Please check the available stock.",
            });
            return;
        }

        setAdding(true);

        try {
            const response = await fetch("/api/cart", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json",
                },
                credentials: "same-origin",
                body: JSON.stringify({
                    productId: product.id,
                    ...(selectedVariant
                        ? { variantId: selectedVariant.id }
                        : {}),
                    quantity,
                }),
            });

            const data = await response.json().catch(() => null);

            if (response.status === 401) {
                router.push(
                    `/login?next=${encodeURIComponent(pathname || "/")}`,
                );
                return;
            }

            if (!response.ok || !data?.success) {
                throw new Error("CART_REQUEST_FAILED");
            }

            await showSuccess({
                title: "Added to cart",
                text: "Your product has been added to the cart.",
            });
        } catch {
            await showErrorToast({
                title: "Unable to add product",
                text: "Please try again. Your cart has not been changed by this page.",
            });
        } finally {
            setAdding(false);
        }
    }

    return (
        <div className="mx-auto max-w-7xl px-4 py-8 text-foreground sm:px-6 lg:px-8 lg:py-12">
            <nav className="mb-6 text-sm text-muted-foreground">
                <a href="/" className="transition hover:text-primary">Home</a>
                <span className="mx-2">/</span>
                <a
                    href={`/categories/${encodeURIComponent(product.category.slug)}`}
                    className="transition hover:text-primary"
                >
                    {product.category.name}
                </a>
                <span className="mx-2">/</span>
                <span className="text-foreground">{product.name}</span>
            </nav>

            <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
                <section>
                    <div className="relative aspect-square overflow-hidden rounded-2xl border border-border bg-card">
                        {currentImages[activeImage] ? (
                            <Image
                                src={currentImages[activeImage].imageUrl}
                                alt={currentImages[activeImage].altText}
                                fill
                                priority
                                sizes="(max-width: 1024px) 100vw, 50vw"
                                className="object-contain p-4"
                                unoptimized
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
                                    <Image
                                        src={image.imageUrl}
                                        alt={image.altText}
                                        fill
                                        sizes="100px"
                                        className="object-contain p-1"
                                        unoptimized
                                    />
                                </button>
                            ))}
                        </div>
                    )}
                </section>

                <section className="min-w-0">
                    <span className="inline-flex rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                        {product.category.name}
                    </span>

                    <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
                        {product.name}
                    </h1>

                    {product.shortDescription && (
                        <p className="mt-4 leading-7 text-muted-foreground">
                            {product.shortDescription}
                        </p>
                    )}

                    <div className="mt-6 flex flex-wrap items-baseline gap-3">
                        <span className="text-3xl font-bold text-primary">
                            {formatPrice(currentPrice)}
                        </span>
                        {comparePrice !== null && comparePrice > currentPrice && (
                            <span className="text-lg text-muted-foreground line-through">
                                {formatPrice(comparePrice)}
                            </span>
                        )}
                        {product.hasVariants && (
                            <span className="text-xs text-muted-foreground">
                                {selectedVariant ? "Selected option" : "Starting price"}
                            </span>
                        )}
                    </div>

                    {product.hasVariants && (
                        <div className="mt-8">
                            <h2 className="mb-3 text-sm font-semibold">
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
                                            className={`rounded-xl border px-4 py-3 text-sm font-medium transition ${
                                                selected
                                                    ? "border-primary bg-primary/10 text-primary ring-2 ring-primary/15"
                                                    : "border-border bg-card hover:border-primary/50"
                                            } disabled:cursor-not-allowed disabled:opacity-40`}
                                        >
                                            <span className="flex items-center gap-2">
                                                {variant.name}
                                                {selected && <Check className="h-4 w-4" />}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <div className="mt-6 flex items-center gap-2 text-sm">
                        {canAdd ? (
                            <>
                                <span className="h-2 w-2 rounded-full bg-green-500" />
                                <span className="font-medium text-green-600">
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

                    <div className="mt-7 flex flex-wrap items-center gap-4">
                        <div className="flex h-12 items-center rounded-xl border border-border">
                            <button
                                type="button"
                                onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                                disabled={quantity <= 1 || adding}
                                className="flex h-full w-11 items-center justify-center text-muted-foreground transition hover:text-primary disabled:opacity-40"
                                aria-label="Decrease quantity"
                            >
                                <Minus className="h-4 w-4" />
                            </button>
                            <span className="min-w-9 text-center text-sm font-semibold">
                                {quantity}
                            </span>
                            <button
                                type="button"
                                onClick={() => setQuantity((value) => Math.min(availableQty, value + 1))}
                                disabled={!canAdd || quantity >= availableQty || adding}
                                className="flex h-full w-11 items-center justify-center text-muted-foreground transition hover:text-primary disabled:opacity-40"
                                aria-label="Increase quantity"
                            >
                                <Plus className="h-4 w-4" />
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={handleAddToCart}
                            disabled={adding || !canAdd}
                            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none sm:min-w-52"
                        >
                            <ShoppingCart className="h-4 w-4" />
                            {adding ? "Adding..." : "Add to Cart"}
                        </button>
                    </div>

                    <div className="mt-10 border-t border-border pt-7">
                        <h2 className="text-lg font-semibold">Product details</h2>
                        <div className="mt-4 whitespace-pre-line text-sm leading-7 text-muted-foreground">
                            {product.description || "No additional description available."}
                        </div>
                    </div>
                </section>
            </div>
        </div>
    );
}
