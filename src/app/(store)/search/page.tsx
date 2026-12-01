import Link from "next/link";
import { getStorefrontProductListing } from "@/lib/store/storefront-listing.service";

type SearchPageProps = {
    searchParams: Promise<{ q?: string; page?: string }>;
};

function formatPrice(amount: number) {
    return new Intl.NumberFormat("en-BD", {
        style: "currency",
        currency: "BDT",
        maximumFractionDigits: 2,
    }).format(amount / 100);
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
    const params = await searchParams;
    const query = (params.q ?? "").trim().slice(0, 100);
    const requestedPage = Number(params.page ?? "1");

    const { products, pagination } = query
        ? await getStorefrontProductListing({
              page: requestedPage,
              search: query,
          })
        : { products: [], pagination: null };

    return (
        <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <div className="mb-8">
                <p className="text-sm font-medium text-primary">KINZO Store</p>
                <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                    Search Products
                </h1>
                {query ? (
                    <p className="mt-2 text-sm text-muted-foreground">
                        Search results for &quot;{query}&quot;
                    </p>
                ) : (
                    <p className="mt-2 text-sm text-muted-foreground">
                        Enter a product name in the search bar to find products.
                    </p>
                )}
            </div>

            {!query ? (
                <div className="rounded-xl border border-border px-5 py-16 text-center">
                    <h2 className="text-lg font-semibold text-foreground">
                        What are you looking for?
                    </h2>
                    <p className="mt-2 text-sm text-muted-foreground">
                        Use the search bar above to discover products.
                    </p>
                </div>
            ) : products.length === 0 ? (
                <div className="rounded-xl border border-border px-5 py-16 text-center">
                    <h2 className="text-lg font-semibold text-foreground">
                        No products found
                    </h2>
                    <p className="mt-2 text-sm text-muted-foreground">
                        Try another product name or a different keyword.
                    </p>
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
                        {products.map((product) => (
                            <Link
                                key={product.id}
                                href={`/products/${product.slug}`}
                                className="group overflow-hidden rounded-xl border border-border bg-card transition-shadow hover:shadow-md"
                            >
                                <div className="aspect-square overflow-hidden bg-muted">
                                    {product.imageUrl ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                            src={product.imageUrl}
                                            alt={product.imageAlt}
                                            loading="lazy"
                                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                        />
                                    ) : (
                                        <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                                            No image
                                        </div>
                                    )}
                                </div>
                                <div className="space-y-2 p-3 sm:p-4">
                                    <h2 className="line-clamp-2 text-sm font-medium text-foreground sm:text-base">
                                        {product.name}
                                    </h2>
                                    <p className="font-semibold text-foreground">
                                        {formatPrice(product.priceMinor)}
                                    </p>
                                    {product.comparePriceMinor !== null &&
                                        product.comparePriceMinor > product.priceMinor && (
                                            <p className="text-xs text-muted-foreground line-through">
                                                {formatPrice(product.comparePriceMinor)}
                                            </p>
                                        )}
                                    <p className={`text-xs ${product.inStock ? "text-green-600" : "text-destructive"}`}>
                                        {product.inStock ? "In stock" : "Out of stock"}
                                    </p>
                                </div>
                            </Link>
                        ))}
                    </div>

                    {pagination && (
                        <nav
                            aria-label="Search results pagination"
                            className="mt-8 flex items-center justify-center gap-4"
                        >
                            {pagination.hasPrevious ? (
                                <Link
                                    href={`/search?q=${encodeURIComponent(query)}&page=${pagination.page - 1}`}
                                    className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
                                >
                                    Previous
                                </Link>
                            ) : (
                                <span className="rounded-lg border border-border px-4 py-2 text-sm text-muted-foreground opacity-50">
                                    Previous
                                </span>
                            )}
                            <span className="text-sm text-muted-foreground">
                                Page {pagination.page} of {pagination.totalPages}
                            </span>
                            {pagination.hasNext ? (
                                <Link
                                    href={`/search?q=${encodeURIComponent(query)}&page=${pagination.page + 1}`}
                                    className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
                                >
                                    Next
                                </Link>
                            ) : (
                                <span className="rounded-lg border border-border px-4 py-2 text-sm text-muted-foreground opacity-50">
                                    Next
                                </span>
                            )}
                        </nav>
                    )}
                </>
            )}
        </main>
    );
}
