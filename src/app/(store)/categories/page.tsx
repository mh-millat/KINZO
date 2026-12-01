import Link from "next/link";
import { getActiveCategories } from "@/lib/category/category.service";

type Category = {
    _id: string;
    name: string;
    slug: string;
    description?: string | null;
    imageUrl?: string | null;
    parentId: string | null;
};

export default async function CategoriesPage() {
    const categories = (await getActiveCategories()) as Category[];

    const categoryIds = new Set(categories.map((category) => category._id));

    const parentCategories = categories.filter(
        (category) => !category.parentId || !categoryIds.has(category.parentId),
    );

    const childrenByParent = new Map<string, Category[]>();

    for (const category of categories) {
        if (!category.parentId || !categoryIds.has(category.parentId)) continue;

        const children = childrenByParent.get(category.parentId) ?? [];
        children.push(category);
        childrenByParent.set(category.parentId, children);
    }

    return (
        <div className="mx-auto min-h-screen max-w-7xl px-4 py-8 text-foreground sm:px-6 lg:px-8 lg:py-12">
            <nav aria-label="Breadcrumb" className="mb-6 text-sm text-muted-foreground">
                <Link href="/" className="transition hover:text-primary">
                    Home
                </Link>
                <span className="mx-2">/</span>
                <span className="text-foreground">Categories</span>
            </nav>

            <header className="mb-8 rounded-2xl border border-border bg-gradient-to-br from-primary/10 via-background to-primary/5 px-6 py-8 sm:px-8">
                <p className="text-sm font-semibold text-primary">KINZO COLLECTIONS</p>
                <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
                    Shop by Category
                </h1>
                <p className="mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base">
                    Explore our collections and find the products you are looking for.
                </p>
                <p className="mt-4 text-sm text-muted-foreground">
                    {categories.length} {categories.length === 1 ? "category" : "categories"} available
                </p>
            </header>

            {categories.length === 0 ? (
                <section className="rounded-2xl border border-border bg-card px-6 py-16 text-center">
                    <h2 className="text-lg font-semibold">No categories available yet</h2>
                    <p className="mt-2 text-sm text-muted-foreground">
                        Please check back later for new collections.
                    </p>
                    <Link
                        href="/"
                        className="mt-5 inline-flex rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
                    >
                        Back to Home
                    </Link>
                </section>
            ) : (
                <div className="space-y-10">
                    {parentCategories.map((category) => {
                        const children = childrenByParent.get(category._id) ?? [];

                        return (
                            <section key={category._id}>
                                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h2 className="text-xl font-bold sm:text-2xl">
                                            {category.name}
                                        </h2>
                                        {category.description && (
                                            <p className="mt-1 text-sm text-muted-foreground">
                                                {category.description}
                                            </p>
                                        )}
                                    </div>

                                    <Link
                                        href={`/categories/${encodeURIComponent(category.slug)}`}
                                        className="text-sm font-semibold text-primary transition hover:opacity-75"
                                    >
                                        Explore collection →
                                    </Link>
                                </div>

                                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                                    <Link
                                        href={`/categories/${encodeURIComponent(category.slug)}`}
                                        className="group overflow-hidden rounded-2xl border border-border bg-card transition duration-200 hover:-translate-y-1 hover:shadow-lg"
                                    >
                                        <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                                            {category.imageUrl ? (
                                                <img
                                                    src={category.imageUrl}
                                                    alt={category.name}
                                                    loading="lazy"
                                                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                                />
                                            ) : (
                                                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                                                    Image coming soon
                                                </div>
                                            )}
                                        </div>
                                        <div className="p-3 sm:p-4">
                                            <h3 className="font-semibold transition group-hover:text-primary">
                                                {category.name}
                                            </h3>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                View collection
                                            </p>
                                        </div>
                                    </Link>

                                    {children.map((child) => (
                                        <Link
                                            key={child._id}
                                            href={`/categories/${encodeURIComponent(child.slug)}`}
                                            className="group overflow-hidden rounded-2xl border border-border bg-card transition duration-200 hover:-translate-y-1 hover:shadow-lg"
                                        >
                                            <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                                                {child.imageUrl ? (
                                                    <img
                                                        src={child.imageUrl}
                                                        alt={child.name}
                                                        loading="lazy"
                                                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                                    />
                                                ) : (
                                                    <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                                                        Image coming soon
                                                    </div>
                                                )}
                                            </div>
                                            <div className="p-3 sm:p-4">
                                                <h3 className="font-semibold transition group-hover:text-primary">
                                                    {child.name}
                                                </h3>
                                                <p className="mt-1 text-xs text-muted-foreground">
                                                    Explore category
                                                </p>
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            </section>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
