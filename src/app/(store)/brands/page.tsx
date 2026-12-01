import Link from "next/link";
import { getActiveBrands } from "@/lib/brand/brand.service";

export default async function BrandsPage() {
    const brands = await getActiveBrands();

    return (
        <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <div className="mb-8">
                <p className="text-sm font-medium text-primary">KINZO Store</p>
                <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                    Shop by Brand
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                    Explore products from your favorite brands.
                </p>
            </div>

            {brands.length === 0 ? (
                <div className="rounded-xl border border-border px-5 py-16 text-center">
                    <h2 className="text-lg font-semibold text-foreground">
                        No brands available
                    </h2>
                    <p className="mt-2 text-sm text-muted-foreground">
                        Please check back later.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
                    {brands.map((brand) => (
                        <Link
                            key={brand._id}
                            href={`/brands/${brand.slug}`}
                            className="group flex min-h-40 flex-col items-center justify-center gap-3 rounded-xl border border-border bg-card p-5 text-center transition-shadow hover:shadow-md"
                        >
                            {brand.logoUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                    src={brand.logoUrl}
                                    alt={`${brand.name} logo`}
                                    loading="lazy"
                                    className="h-16 w-full object-contain"
                                />
                            ) : (
                                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted text-xl font-bold text-muted-foreground">
                                    {brand.name.slice(0, 1).toUpperCase()}
                                </div>
                            )}
                            <h2 className="font-semibold text-foreground">
                                {brand.name}
                            </h2>
                            {brand.description && (
                                <p className="line-clamp-2 text-xs text-muted-foreground">
                                    {brand.description}
                                </p>
                            )}
                        </Link>
                    ))}
                </div>
            )}
        </main>
    );
}
