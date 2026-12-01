import Link from "next/link";
import { notFound } from "next/navigation";
import {
    getActiveBrandBySlug,
} from "@/lib/brand/brand.service";
import {
    getStorefrontProductListing,
} from "@/lib/store/storefront-listing.service";

type BrandPageProps = {
    params: Promise<{ slug: string }>;
    searchParams: Promise<{ page?: string }>;
};

function formatPrice(amount: number) {
    return new Intl.NumberFormat("en-BD", {
        style: "currency",
        currency: "BDT",
        maximumFractionDigits: 2,
    }).format(amount / 100);
}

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
        <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <div className="mb-8 flex flex-col items-center gap-4 rounded-xl border border-border bg-card p-6 text-center sm:flex-row sm:text-left">
                {brand.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={brand.logoUrl}
                        alt={`${brand.name} logo`}
                        className="h-20 w-28 object-contain"
                    />
                ) : (
                    <div className="flex h-20 w-20 items-center justify-center rounded-full bg-muted text-2xl font-bold text-muted-foreground">
                        {brand.name.slice(0, 1).toUpperCase()}
                    </div>
                )}
                <div>
                    <p className="text-sm font-medium text-primary">Brand</p>
                    <h1 className="mt-1 text-2xl font-bold text-foreground sm:text-3xl">
                        {brand.name}
                    </h1>
                    {brand.description && (
                        <p className="mt-2 text-sm text-muted-foreground">
                            {brand.description}
                        </p>
                    )}
                </div>
            </div>

            {products.length === 0 ? (
                <div className="rounded-xl border border-border px-5 py-16 text-center">
                    <h2 className="text-lg font-semibold text-foreground">
                        No products available
                    </h2>
                    <p className="mt-2 text-sm text-muted-foreground">
                        This brand has no published products yet.
                    </p>
                </div>
            ) : (
                <>
                    <div className="mb-5 flex items-center justify-between">
                        <h2 className="text-lg font-semibold text-foreground">
                            Products
                        </h2>
                        <span className="text-sm text-muted-foreground">
                            {pagination.totalProducts} items
                        </span>
                    </div>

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
                                    <h3 className="line-clamp-2 text-sm font-medium text-foreground sm:text-base">
                                        {product.name}
                                    </h3>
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

                    <nav
                        aria-label="Brand product pagination"
                        className="mt-8 flex items-center justify-center gap-4"
                    >
                        {pagination.hasPrevious ? (
                            <Link
                                href={`/brands/${brand.slug}?page=${pagination.page - 1}`}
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
                                href={`/brands/${brand.slug}?page=${pagination.page + 1}`}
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
                </>
            )}
        </main>
    );
}
