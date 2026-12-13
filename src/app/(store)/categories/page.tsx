import Link from "next/link";
import { getActiveCategories } from "@/lib/category/category.service";
import { MotionFadeIn } from "@/components/shared/motion-primitives";
import CategoryThumbnail from "@/components/store/category-thumbnail";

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

  return (
    <div className="mx-auto min-h-screen w-full max-w-[1680px] overflow-x-clip px-3 py-6 text-foreground sm:px-5 lg:px-6">
      <nav aria-label="Breadcrumb" className="mb-4 text-[11px] text-muted-foreground">
        <Link href="/" className="transition hover:text-primary">
          Home
        </Link>
        <span className="mx-1.5">/</span>
        <span className="text-foreground">Categories</span>
      </nav>

      <MotionFadeIn>
        <header className="glass-card mb-6 rounded-xl bg-gradient-to-br from-primary/15 via-card to-secondary/10 px-5 py-6 sm:px-7">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
            KINZO COLLECTIONS
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">
            Shop by Category
          </h1>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {categories.length} {categories.length === 1 ? "category" : "categories"} available
          </p>
        </header>
      </MotionFadeIn>

      {categories.length === 0 ? (
        <section className="glass-card rounded-xl px-6 py-12 text-center">
          <h2 className="text-sm font-semibold">No categories available yet</h2>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Please check back later for new collections.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition hover:bg-secondary hover:text-secondary-foreground"
          >
            Back to Home
          </Link>
        </section>
      ) : (
        <div className="min-w-0 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {categories.map((category) => (
            <Link
              key={category._id}
              href={`/categories/${encodeURIComponent(category.slug)}`}
              className="glass-card group flex min-w-0 flex-col overflow-hidden rounded-xl p-2.5 text-center hover:-translate-y-0.5"
            >
              <CategoryThumbnail
                src={category.imageUrl}
                alt={category.name}
                className="aspect-square w-full rounded-lg transition-transform duration-300 group-hover:scale-105"
              />
              <h2 className="mt-2 line-clamp-1 text-xs font-semibold text-foreground">
                {category.name}
              </h2>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
