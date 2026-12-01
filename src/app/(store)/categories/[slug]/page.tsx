import Link from "next/link";
import { notFound } from "next/navigation";
import { getStoreCategoryProducts } from "@/lib/store/storefront.service";

function formatPrice(priceMinor: number) {
    return new Intl.NumberFormat("en-BD", {
        style: "currency",
        currency: "BDT",
        maximumFractionDigits: 2,
    }).format(priceMinor / 100);
}

export default async function StoreCategoryPage({
    params,
    searchParams,
}: {
    params: Promise<{ slug: string }>;
    searchParams: Promise<{ page?: string }>;
}) {
    const [{ slug }, query] = await Promise.all([
        params,
        searchParams,
    ]);

    const requestedPage = Number(query.page ?? "1");

    const result = await getStoreCategoryProducts(
        slug,
        requestedPage,
    );

    if (!result) notFound();

    const { category, products, pagination } = result;

    return (
        <div className="mx-auto min-h-screen max-w-7xl px-4 py-8 text-foreground sm:px-6 lg:px-8 lg:py-12">
            <nav className="mb-6 text-sm text-muted-foreground">
                <Link href="/" className="transition hover:text-primary">
                    Home
                </Link>
                <span className="mx-2">/</span>
                <span className="text-foreground">{category.name}</span>
            </nav>

            <header className="mb-8 rounded-2xl border border-border bg-gradient-to-br from-primary/10 via-background to-primary/5 px-6 py-8 sm:px-8">
                <p className="text-sm font-semibold text-primary">
                    KINZO COLLECTION
                </p>
                <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
                    {category.name}
                </h1>
                <p className="mt-3 text-sm text-muted-foreground">
                    Explore products from this collection.
                </p>
                <p className="mt-4 text-sm text-muted-foreground">
                    {pagination.totalProducts}{" "}
                    {pagination.totalProducts === 1 ? "product" : "products"}
                </p>
            </header>

            {products.length > 0 ? (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                    {products.map((product) => (
                        <Link
                            key={product.id}
                            href={`/products/${encodeURIComponent(product.slug)}`}
                            className="group overflow-hidden rounded-2xl border border-border bg-card transition duration-200 hover:-translate-y-1 hover:shadow-lg"
                        >
                            <div className="relative aspect-square overflow-hidden bg-muted">
                                {product.imageUrl ? (
                                    <img
                                        src={product.imageUrl}
                                        alt={product.imageAlt}
                                        loading="lazy"
                                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                    />
                                ) : (
                                    <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                                        Image coming soon
                                    </div>
                                )}

                                {!product.inStock && (
                                    <span className="absolute left-2 top-2 rounded-full bg-background/95 px-3 py-1 text-xs font-semibold text-muted-foreground shadow-sm">
                                        Out of stock
                                    </span>
                                )}

                                {product.comparePriceMinor !== null &&
                                    product.comparePriceMinor > product.priceMinor && (
                                        <span className="absolute right-2 top-2 rounded-full bg-destructive px-2.5 py-1 text-xs font-semibold text-destructive-foreground">
                                            Sale
                                        </span>
                                    )}
                            </div>

                            <div className="p-3 sm:p-4">
                                <h2 className="line-clamp-2 min-h-10 text-sm font-semibold sm:text-base">
                                    {product.name}
                                </h2>

                                {product.shortDescription && (
                                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                                        {product.shortDescription}
                                    </p>
                                )}

                                <div className="mt-3 flex flex-wrap items-center gap-2">
                                    {product.hasVariants && (
                                        <span className="text-xs text-muted-foreground">
                                            From
                                        </span>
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
                    ))}
                </div>
            ) : (
                <div className="rounded-2xl border border-border bg-card px-6 py-16 text-center">
                    <h2 className="text-lg font-semibold">
                        No products available yet
                    </h2>
                    <p className="mt-2 text-sm text-muted-foreground">
                        Please check back later for new products.
                    </p>
                    <Link
                        href="/"
                        className="mt-5 inline-flex rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
                    >
                        Back to home
                    </Link>
                </div>
            )}

            {pagination.totalPages > 1 && (
                <nav
                    aria-label="Product pagination"
                    className="mt-10 flex items-center justify-center gap-4"
                >
                    {pagination.hasPrevious ? (
                        <Link
                            href={`/categories/${encodeURIComponent(slug)}?page=${pagination.page - 1}`}
                            className="rounded-xl border border-border px-4 py-2 text-sm font-medium transition hover:border-primary hover:text-primary"
                        >
                            Previous
                        </Link>
                    ) : (
                        <span className="rounded-xl border border-border px-4 py-2 text-sm text-muted-foreground opacity-50">
                            Previous
                        </span>
                    )}

                    <span className="text-sm text-muted-foreground">
                        Page {pagination.page} of {pagination.totalPages}
                    </span>

                    {pagination.hasNext ? (
                        <Link
                            href={`/categories/${encodeURIComponent(slug)}?page=${pagination.page + 1}`}
                            className="rounded-xl border border-border px-4 py-2 text-sm font-medium transition hover:border-primary hover:text-primary"
                        >
                            Next
                        </Link>
                    ) : (
                        <span className="rounded-xl border border-border px-4 py-2 text-sm text-muted-foreground opacity-50">
                            Next
                        </span>
                    )}
                </nav>
            )}
        </div>
    );
}
