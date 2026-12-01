"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, Package, RefreshCw } from "lucide-react";


type Product = {
  _id: string;
  name: string;
  slug: string;
  categoryId: string;
  brandId?: string | null;
  basePriceMinor: number;
  currency: string;
  status: "DRAFT" | "PUBLISHED";
  createdAt?: string;
};

type Category = {
  _id: string;
  name: string;
};

type Brand = {
  _id: string;
  name: string;
};

type InventoryRecord = {
  productId: string;
  availableQty: number;
  isLowStock: boolean;
};

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

type StockSummary = {
  availableQty: number;
  isLowStock: boolean;
};

const currencyFormatter = new Intl.NumberFormat("en-BD", {
  style: "currency",
  currency: "BDT",
  maximumFractionDigits: 2,
});

function formatPrice(amountMinor: number) {
  return currencyFormatter.format(amountMinor / 100);
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [inventory, setInventory] = useState<InventoryRecord[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  async function loadProducts(isRefresh = false) {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const [productsResponse, categoriesResponse, brandsResponse, inventoryResponse] =
        await Promise.all([
          fetch("/api/admin/products", { cache: "no-store" }),
          fetch("/api/admin/categories", { cache: "no-store" }),
          fetch("/api/admin/brands", { cache: "no-store" }),
          fetch("/api/admin/inventory", { cache: "no-store" }),
        ]);

      const productsResult =
        (await productsResponse.json().catch(() => null)) as ApiResponse<Product[]> | null;

      if (!productsResponse.ok || !productsResult?.success) {
        throw new Error(
          "Unable to load products."
        );
      }

      setProducts(Array.isArray(productsResult.data) ? productsResult.data : []);

      if (categoriesResponse.ok) {
        const result =
          (await categoriesResponse.json().catch(() => null)) as ApiResponse<Category[]> | null;
        setCategories(
          result?.success && Array.isArray(result.data) ? result.data : []
        );
      } else {
        setCategories([]);
      }

      if (brandsResponse.ok) {
        const result =
          (await brandsResponse.json().catch(() => null)) as ApiResponse<Brand[]> | null;
        setBrands(
          result?.success && Array.isArray(result.data) ? result.data : []
        );
      } else {
        setBrands([]);
      }

      if (inventoryResponse.ok) {
        const result =
          (await inventoryResponse.json().catch(() => null)) as ApiResponse<InventoryRecord[]> | null;
        setInventory(
          result?.success && Array.isArray(result.data) ? result.data : []
        );
      } else {
        setInventory([]);
      }
    } catch {
      const message = "We couldn't load products right now. Please try again.";
      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    void loadProducts();
  }, []);

  const categoryNames = useMemo(
    () => new Map(categories.map((category) => [category._id, category.name])),
    [categories]
  );

  const brandNames = useMemo(
    () => new Map(brands.map((brand) => [brand._id, brand.name])),
    [brands]
  );

  const stockByProduct = useMemo(() => {
    const result = new Map<string, StockSummary>();

    for (const record of inventory) {
      const current = result.get(record.productId);

      if (current) {
        current.availableQty += record.availableQty;
        current.isLowStock = current.isLowStock || record.isLowStock;
      } else {
        result.set(record.productId, {
          availableQty: record.availableQty,
          isLowStock: record.isLowStock,
        });
      }
    }

    return result;
  }, [inventory]);

  const filteredProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        !normalizedSearch ||
        product.name.toLowerCase().includes(normalizedSearch) ||
        product.slug.toLowerCase().includes(normalizedSearch);

      const matchesStatus =
        statusFilter === "ALL" || product.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [products, search, statusFilter]);

  const publishedCount = products.filter(
    (product) => product.status === "PUBLISHED"
  ).length;

  const draftCount = products.filter(
    (product) => product.status === "DRAFT"
  ).length;

  const lowStockCount = products.filter(
    (product) => stockByProduct.get(product._id)?.isLowStock
  ).length;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Store Management</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">
            Products
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            View and monitor your store products.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/products/new"
            className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            Add Product
          </Link>
          <button
            type="button"
            onClick={() => void loadProducts(true)}
            disabled={loading || refreshing}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={refreshing ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Products loaded</p>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {loading ? "â€”" : products.length}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Published</p>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {loading ? "â€”" : publishedCount}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Drafts</p>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {loading ? "â€”" : draftCount}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Low stock products</p>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {loading ? "â€”" : lowStockCount}
          </p>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold">All products</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Showing the latest 100 products.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Link href="/admin/products/new" className="inline-flex h-10 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90">Add Product</Link>
            <div className="relative">
              <Search
                size={17}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search products..."
                aria-label="Search products"
                className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary sm:w-64"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter by product status"
              className="h-10 rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary"
            >
              <option value="ALL">All statuses</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Draft</option>
            </select>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="m-4 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-600"
          >
            <p>{error}</p>
            <button
              type="button"
              onClick={() => void loadProducts()}
              className="mt-2 font-semibold underline underline-offset-2"
            >
              Try again
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3 p-8 text-center">
            <RefreshCw size={24} className="animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Loading products...</p>
          </div>
        ) : !error && filteredProducts.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center p-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
              <Package size={26} className="text-muted-foreground" />
            </div>
            <h3 className="mt-4 font-semibold">
              {products.length === 0 ? "No products yet" : "No matching products"}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              {products.length === 0
                ? "Products will appear here when they are added to your store."
                : "Try a different search term or change the status filter."}
            </p>
            {(search || statusFilter !== "ALL") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("ALL");
                }}
                className="mt-4 rounded-lg px-3 py-2 text-sm font-semibold text-primary hover:bg-primary/10"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : !error ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Product</th>
                    <th className="px-4 py-3 font-semibold">Category / Brand</th>
                    <th className="px-4 py-3 font-semibold">Price</th>
                    <th className="px-4 py-3 font-semibold">Available stock</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredProducts.map((product) => {
                    const stock = stockByProduct.get(product._id);

                    return (
                      <tr key={product._id} className="transition-colors hover:bg-muted/30">
                        <td className="px-5 py-4">
                          <p className="max-w-xs truncate font-semibold">
                            {product.name}
                          </p>
                          <p className="mt-1 max-w-xs truncate text-xs text-muted-foreground">
                            {product.slug}
                          </p>
                        </td>

                        <td className="px-4 py-4">
                          <p>{categoryNames.get(product.categoryId) ?? "â€”"}</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {product.brandId
                              ? brandNames.get(product.brandId) ?? "â€”"
                              : "No brand"}
                          </p>
                        </td>

                        <td className="px-4 py-4 font-medium tabular-nums">
                          {formatPrice(product.basePriceMinor)}
                        </td>

                        <td className="px-4 py-4">
                          {stock ? (
                            <div>
                              <p className="font-medium tabular-nums">
                                {stock.availableQty}
                              </p>
                              {stock.isLowStock && (
                                <span className="mt-1 inline-flex rounded-full bg-red-500/10 px-2 py-0.5 text-xs font-medium text-red-600">
                                  Low stock
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">â€”</span>
                          )}
                        </td>

                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                              product.status === "PUBLISHED"
                                ? "bg-primary/10 text-primary"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {product.status === "PUBLISHED" ? "Published" : "Draft"}
                          </span>
                        </td>
                      <td className="px-4 py-4">
                        <Link href={`/admin/products/${encodeURIComponent(product._id)}/edit`} className="inline-flex items-center rounded-lg border border-border px-3 py-2 text-xs font-semibold transition-colors hover:bg-muted">
                          Edit
                        </Link>
                      </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
              Showing {filteredProducts.length} of {products.length} loaded products
            </div>
          </>
        ) : null}
      </section>
    </div>
  );
}





