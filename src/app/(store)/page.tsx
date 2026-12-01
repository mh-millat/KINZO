import Link from "next/link";
import { getActiveHomepageBanners } from "@/lib/admin/admin-homepage.service";
import {
    getStorefrontCategories,
    getTopSellingProducts,
} from "@/lib/store/storefront.service";

type StoreProductCard = {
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
        maximumFractionDigits: 2,
    }).format(priceMinor / 100);
}

function ProductCard({ product }: { product: StoreProductCard }) {
    if (product.priceMinor === null) return null;
    return (
        <Link
            href={`/products/${encodeURIComponent(product.slug)}`}
            className="group overflow-hidden rounded-xl border border-border bg-card transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
        >
            <div className="relative aspect-square overflow-hidden bg-muted">
                {product.imageUrl ? (
                    <img
                        src={product.imageUrl}
                        alt={product.imageAlt}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                ) : (
                    <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                        Image coming soon
                    </div>
                )}

                {!product.inStock && (
                    <span className="absolute left-2 top-2 rounded-full bg-background/95 px-2.5 py-1 text-[11px] font-medium text-muted-foreground shadow-sm">
                        Out of stock
                    </span>
                )}

                {product.comparePriceMinor !== null &&
                    product.comparePriceMinor > product.priceMinor && (
                        <span className="absolute right-2 top-2 rounded-full bg-destructive px-2.5 py-1 text-[11px] font-semibold text-destructive-foreground">
                            Sale
                        </span>
                    )}
            </div>

            <div className="p-3 sm:p-4">
                <h3 className="line-clamp-2 min-h-10 text-sm font-semibold text-foreground sm:text-base">
                    {product.name}
                </h3>

                <div className="mt-2 flex flex-wrap items-center gap-2">
                    {product.hasVariants && (
                        <span className="text-xs text-muted-foreground">From</span>
                    )}
                    <span className="font-bold text-primary">
                        {formatPrice(product.priceMinor)}
                    </span>
                </div>

                {product.comparePriceMinor !== null &&
                    product.comparePriceMinor > product.priceMinor && (
                        <p className="mt-1 text-xs text-muted-foreground line-through">
                            {formatPrice(product.comparePriceMinor)}
                        </p>
                    )}
            </div>
        </Link>
    );
}

export default async function StoreHomePage() {
    const [banners, topSellingProducts, categories] = await Promise.all([
        getActiveHomepageBanners().catch(() => []),
        getTopSellingProducts().catch(() => []),
        getStorefrontCategories().catch(() => []),
    ]);

    const visibleCategories = categories.filter(
        (category) => category.products.length > 0,
    );

    return (
        <div className="min-h-screen">
            {banners.length > 0 ? (
                <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
                    <div className="grid gap-4 md:grid-cols-2">
                        {banners.map((banner) => (
                            <article
                                key={banner._id}
                                className="relative isolate flex min-h-56 overflow-hidden rounded-2xl border border-border bg-muted sm:min-h-64"
                            >
                                {banner.imageUrl && (
                                    <img
                                        src={banner.imageUrl}
                                        alt={banner.imageAlt}
                                        fetchPriority="high"
                                        className="absolute inset-0 -z-20 h-full w-full object-cover"
                                    />
                                )}

                                <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/75 via-black/45 to-black/10" />

                                <div className="flex w-full max-w-xl flex-col items-start justify-center p-6 sm:p-8">
                                    <h1 className="text-2xl font-bold leading-tight text-white sm:text-3xl">
                                        {banner.title}
                                    </h1>

                                    {banner.subtitle && (
                                        <p className="mt-2 max-w-md text-sm leading-6 text-white/85 sm:text-base">
                                            {banner.subtitle}
                                        </p>
                                    )}

                                    {banner.ctaLabel && (
                                        <Link
                                            href={banner.ctaUrl}
                                            className="mt-5 inline-flex min-h-10 items-center justify-center rounded-lg bg-white px-5 py-2 text-sm font-semibold text-gray-900 transition hover:bg-white/90"
                                        >
                                            {banner.ctaLabel}
                                        </Link>
                                    )}
                                </div>
                            </article>
                        ))}
                    </div>
                </section>
            ) : (
                <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
                    <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-primary/10 bg-gradient-to-r from-primary/10 via-background to-primary/5 p-6 sm:flex-row sm:items-center sm:p-9">
                        <div className="max-w-2xl">
                            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                                Welcome to KINZO
                            </span>

                            <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                                Find what you love.{" "}
                                <span className="text-primary">
                                    Shop with confidence.
                                </span>
                            </h1>

                            <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
                                Discover quality products and enjoy a smooth shopping experience.
                            </p>

                            <Link
                                href="#products"
                                className="mt-5 inline-flex min-h-10 items-center justify-center rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
                            >
                                Explore Products
                            </Link>
                        </div>

                        <div className="hidden shrink-0 rounded-xl border border-primary/10 bg-card/80 px-8 py-6 text-center sm:block">
                            <span className="text-4xl font-black tracking-tighter text-primary">
                                KINZO
                            </span>
                            <p className="mt-1 text-[10px] font-medium tracking-[0.2em] text-muted-foreground">
                                YOUR EVERYDAY STORE
                            </p>
                        </div>
                    </div>
                </section>
            )}

            {topSellingProducts.length > 0 && (
                <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
                    <div className="mb-6 flex items-end justify-between gap-4">
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                                Customer favourites
                            </p>
                            <h2 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
                                Top Selling
                            </h2>
                        </div>
                        <span className="text-xs text-muted-foreground">
                            Popular picks
                        </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                        {topSellingProducts.map((product) => (
                            <ProductCard key={product.id} product={product} />
                        ))}
                    </div>
                </section>
            )}

            <section
                id="products"
                className="mx-auto max-w-7xl scroll-mt-24 px-4 py-12 sm:px-6 lg:px-8"
            >
                <div className="mb-7">
                    <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                        Discover KINZO
                    </p>
                    <h2 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
                        Shop by Category
                    </h2>
                    <p className="mt-2 text-sm text-muted-foreground">
                        Explore products from our available categories.
                    </p>
                </div>

                {visibleCategories.length > 0 ? (
                    <div className="space-y-12">
                        {visibleCategories.map((category) => (
                            <section key={category.id}>
                                <div className="mb-5 flex items-center justify-between gap-4">
                                    <div>
                                        <h3 className="text-lg font-bold text-foreground sm:text-xl">
                                            {category.name}
                                        </h3>
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            Discover products in this category
                                        </p>
                                    </div>

                                    <Link
                                        href={`/categories/${encodeURIComponent(category.slug)}`}
                                        className="shrink-0 text-sm font-semibold text-primary transition hover:underline"
                                    >
                                        View all
                                    </Link>
                                </div>

                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                                    {category.products.map((product) => (
                                        <ProductCard key={product.id} product={product} />
                                    ))}
                                </div>
                            </section>
                        ))}
                    </div>
                ) : topSellingProducts.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center">
                        <h3 className="text-base font-semibold text-foreground">
                            Products are coming soon
                        </h3>
                        <p className="mt-2 text-sm text-muted-foreground">
                            We are preparing our collection. Please check back soon.
                        </p>
                    </div>
                ) : null}
            </section>
        </div>
    );
}




