"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, Package, RefreshCw, Flame, Tag, X, Save } from "lucide-react";
import { showErrorToast, showSuccess } from "@/lib/sweetalert";

type Product = {
  _id: string;
  name: string;
  slug: string;
  categoryId: string;
  brandId?: string | null;
  basePriceMinor: number;
  comparePriceMinor?: number | null;
  currency: string;
  status: "DRAFT" | "PUBLISHED";
  isFlashSale?: boolean;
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

function toMinorUnits(value: string): number | null {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value.trim())) return null;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return null;
  const minor = Math.round(amount * 100);
  return Number.isSafeInteger(minor) && minor <= 2_147_483_647 ? minor : null;
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [inventory, setInventory] = useState<InventoryRecord[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [flashSaleFilter, setFlashSaleFilter] = useState<"ALL" | "FLASH_SALE">("ALL");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [bulkSaving, setBulkSaving] = useState(false);

  const [pricingProduct, setPricingProduct] = useState<Product | null>(null);
  const [salePriceInput, setSalePriceInput] = useState("");
  const [comparePriceInput, setComparePriceInput] = useState("");
  const [flashActiveInput, setFlashActiveInput] = useState(false);
  const [applyToVariantsInput, setApplyToVariantsInput] = useState(false);
  const [savingPricing, setSavingPricing] = useState(false);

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
        throw new Error("Unable to load products.");
      }

      setProducts(Array.isArray(productsResult.data) ? productsResult.data : []);

      if (categoriesResponse.ok) {
        const result =
          (await categoriesResponse.json().catch(() => null)) as ApiResponse<Category[]> | null;
        setCategories(
          result?.success && Array.isArray(result.data) ? result.data : [],
        );
      } else {
        setCategories([]);
      }

      if (brandsResponse.ok) {
        const result =
          (await brandsResponse.json().catch(() => null)) as ApiResponse<Brand[]> | null;
        setBrands(
          result?.success && Array.isArray(result.data) ? result.data : [],
        );
      } else {
        setBrands([]);
      }

      if (inventoryResponse.ok) {
        const result =
          (await inventoryResponse.json().catch(() => null)) as ApiResponse<InventoryRecord[]> | null;
        setInventory(
          result?.success && Array.isArray(result.data) ? result.data : [],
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
    [categories],
  );

  const brandNames = useMemo(
    () => new Map(brands.map((brand) => [brand._id, brand.name])),
    [brands],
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

      const matchesFlashSale =
        flashSaleFilter === "ALL" || Boolean(product.isFlashSale);

      return matchesSearch && matchesStatus && matchesFlashSale;
    });
  }, [products, search, statusFilter, flashSaleFilter]);

  const publishedCount = products.filter(
    (product) => product.status === "PUBLISHED",
  ).length;

  const flashSaleCount = products.filter(
    (product) => Boolean(product.isFlashSale),
  ).length;

  const lowStockCount = products.filter(
    (product) => stockByProduct.get(product._id)?.isLowStock,
  ).length;

  const allVisibleSelected =
    filteredProducts.length > 0 &&
    filteredProducts.every((product) => selectedIds.includes(product._id));

  function toggleSelectAll() {
    if (allVisibleSelected) {
      const visibleSet = new Set(filteredProducts.map((p) => p._id));
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const next = new Set(selectedIds);
      for (const product of filteredProducts) {
        next.add(product._id);
      }
      setSelectedIds(Array.from(next));
    }
  }

  function toggleRowSelection(productId: string) {
    setSelectedIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId],
    );
  }

  async function handleToggleFlashSale(product: Product) {
    const nextValue = !Boolean(product.isFlashSale);
    setTogglingId(product._id);

    try {
      const response = await fetch(
        `/api/admin/products/${encodeURIComponent(product._id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isFlashSale: nextValue }),
        },
      );
      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Failed to update Flash Sale state.");
      }

      setProducts((prev) =>
        prev.map((item) =>
          item._id === product._id ? { ...item, isFlashSale: nextValue } : item,
        ),
      );
      await showSuccess({
        title: nextValue ? "Added to Flash Sale" : "Removed from Flash Sale",
        text: `${product.name} updated.`,
      });
    } catch (err) {
      await showErrorToast({
        title: "Flash Sale update failed",
        text: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setTogglingId(null);
    }
  }

  async function handleBulkFlashSale(isFlashSale: boolean) {
    if (selectedIds.length === 0) return;
    setBulkSaving(true);

    try {
      const response = await fetch("/api/admin/products/flash-sale", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productIds: selectedIds, isFlashSale }),
      });
      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Bulk Flash Sale update failed.");
      }

      const selectedSet = new Set(selectedIds);
      setProducts((prev) =>
        prev.map((item) =>
          selectedSet.has(item._id) ? { ...item, isFlashSale } : item,
        ),
      );
      setSelectedIds([]);
      await showSuccess({
        title: "Flash Sale updated",
        text: result.message || "Selected products updated.",
      });
    } catch (err) {
      await showErrorToast({
        title: "Bulk update failed",
        text: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setBulkSaving(false);
    }
  }

  function openPricingModal(product: Product) {
    setPricingProduct(product);
    setSalePriceInput((product.basePriceMinor / 100).toFixed(2));
    setComparePriceInput(
      product.comparePriceMinor != null
        ? (product.comparePriceMinor / 100).toFixed(2)
        : "",
    );
    setFlashActiveInput(Boolean(product.isFlashSale));
    setApplyToVariantsInput(false);
  }

  async function handleSavePricing(e: React.FormEvent) {
    e.preventDefault();
    if (!pricingProduct) return;

    const basePriceMinor = toMinorUnits(salePriceInput);
    if (basePriceMinor === null) {
      await showErrorToast({
        title: "Invalid sale price",
        text: "Enter a valid BDT price (e.g. 990 or 990.00).",
      });
      return;
    }

    const comparePriceMinor = comparePriceInput.trim()
      ? toMinorUnits(comparePriceInput)
      : null;

    if (comparePriceInput.trim() && comparePriceMinor === null) {
      await showErrorToast({
        title: "Invalid original price",
        text: "Enter a valid BDT compare price.",
      });
      return;
    }

    if (comparePriceMinor !== null && comparePriceMinor <= basePriceMinor) {
      await showErrorToast({
        title: "Invalid discount pricing",
        text: "Original (compare) price must be greater than the sale price.",
      });
      return;
    }

    setSavingPricing(true);
    try {
      const response = await fetch(
        `/api/admin/products/${encodeURIComponent(pricingProduct._id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            basePriceMinor,
            comparePriceMinor,
            isFlashSale: flashActiveInput,
            applyPriceToActiveVariants: applyToVariantsInput,
          }),
        },
      );
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Could not update pricing.");
      }

      setProducts((prev) =>
        prev.map((item) =>
          item._id === pricingProduct._id
            ? {
                ...item,
                basePriceMinor,
                comparePriceMinor,
                isFlashSale: flashActiveInput,
              }
            : item,
        ),
      );
      setPricingProduct(null);
      await showSuccess({
        title: "Pricing & Flash Sale saved",
        text: `${pricingProduct.name} updated.`,
      });
    } catch (err) {
      await showErrorToast({
        title: "Save failed",
        text: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setSavingPricing(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Store Management</p>
          <h1 className="mt-0.5 text-xl font-bold tracking-tight">
            Products &amp; Flash Sale
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Manage catalog products, toggle Flash Sale items, and update discount pricing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/products/new"
            className="inline-flex items-center justify-center rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            Add Product
          </Link>
          <button
            type="button"
            onClick={() => void loadProducts(true)}
            disabled={loading || refreshing}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border px-3.5 py-2 text-xs font-medium transition-colors hover:bg-muted disabled:opacity-50"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="glass-card rounded-xl p-3.5">
          <p className="text-xs text-muted-foreground">Products loaded</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums">
            {loading ? "—" : products.length}
          </p>
        </div>

        <div className="glass-card rounded-xl p-3.5">
          <p className="text-xs text-muted-foreground">Published</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums">
            {loading ? "—" : publishedCount}
          </p>
        </div>

        <div className="glass-card rounded-xl p-3.5">
          <p className="text-xs text-secondary">Active Flash Sale</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-secondary">
            {loading ? "—" : flashSaleCount}
          </p>
        </div>

        <div className="glass-card rounded-xl p-3.5">
          <p className="text-xs text-muted-foreground">Low stock products</p>
          <p className="mt-1.5 text-xl font-bold tabular-nums">
            {loading ? "—" : lowStockCount}
          </p>
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-xl border border-secondary/35 bg-secondary/10 px-4 py-2.5 text-xs">
          <span className="font-semibold text-foreground">
            {selectedIds.length} product{selectedIds.length === 1 ? "" : "s"} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bulkSaving}
              onClick={() => void handleBulkFlashSale(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-secondary px-3 py-1.5 font-semibold text-secondary-foreground transition hover:opacity-90 disabled:opacity-50"
            >
              <Flame size={13} />
              Add to Flash Sale
            </button>
            <button
              type="button"
              disabled={bulkSaving}
              onClick={() => void handleBulkFlashSale(false)}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 font-medium text-foreground transition hover:bg-muted disabled:opacity-50"
            >
              Remove from Flash Sale
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="rounded-lg px-2 py-1 text-muted-foreground hover:text-foreground"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      <section className="glass-card overflow-hidden rounded-2xl">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold">All products</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Check products to bulk-assign Flash Sale, or toggle &amp; edit pricing inline.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search products..."
                aria-label="Search products"
                className="h-9 w-full rounded-xl border border-border bg-background pl-8 pr-3 text-xs outline-none transition-colors placeholder:text-muted-foreground focus:border-primary sm:w-56"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter by product status"
              className="h-9 rounded-xl border border-border bg-background px-3 text-xs outline-none focus:border-primary"
            >
              <option value="ALL">All statuses</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Draft</option>
            </select>

            <select
              value={flashSaleFilter}
              onChange={(event) =>
                setFlashSaleFilter(event.target.value as "ALL" | "FLASH_SALE")
              }
              aria-label="Filter by Flash Sale"
              className="h-9 rounded-xl border border-border bg-background px-3 text-xs outline-none focus:border-secondary"
            >
              <option value="ALL">All items</option>
              <option value="FLASH_SALE">Flash Sale only</option>
            </select>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="m-4 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-xs text-red-500"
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
            <RefreshCw size={22} className="animate-spin text-muted-foreground" />
            <p className="text-xs text-muted-foreground">Loading products...</p>
          </div>
        ) : !error && filteredProducts.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center p-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
              <Package size={22} className="text-muted-foreground" />
            </div>
            <h3 className="mt-3 text-sm font-semibold">
              {products.length === 0 ? "No products yet" : "No matching products"}
            </h3>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">
              {products.length === 0
                ? "Products will appear here when they are added to your store."
                : "Try a different search term or change your filters."}
            </p>
            {(search || statusFilter !== "ALL" || flashSaleFilter !== "ALL") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("ALL");
                  setFlashSaleFilter("ALL");
                }}
                className="mt-3 rounded-lg px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : !error ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[840px] text-left text-xs">
                <thead className="bg-muted/50 text-[11px] text-muted-foreground">
                  <tr>
                    <th className="w-10 px-4 py-3">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAll}
                        aria-label="Select all visible products"
                        className="h-4 w-4 rounded accent-secondary"
                      />
                    </th>
                    <th className="px-4 py-3 font-semibold">Product</th>
                    <th className="px-4 py-3 font-semibold">Category / Brand</th>
                    <th className="px-4 py-3 font-semibold">Price / Sale</th>
                    <th className="px-4 py-3 font-semibold">Stock</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Flash Sale</th>
                    <th className="px-4 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredProducts.map((product) => {
                    const stock = stockByProduct.get(product._id);
                    const isChecked = selectedIds.includes(product._id);
                    const isFlash = Boolean(product.isFlashSale);
                    const hasDiscount =
                      product.comparePriceMinor != null &&
                      product.comparePriceMinor > product.basePriceMinor;

                    return (
                      <tr key={product._id} className="transition-colors hover:bg-muted/30">
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleRowSelection(product._id)}
                            aria-label={`Select ${product.name}`}
                            className="h-4 w-4 rounded accent-secondary"
                          />
                        </td>

                        <td className="px-4 py-3">
                          <p className="max-w-xs truncate font-semibold text-foreground">
                            {product.name}
                          </p>
                          <p className="mt-0.5 max-w-xs truncate text-[11px] text-muted-foreground">
                            {product.slug}
                          </p>
                        </td>

                        <td className="px-4 py-3">
                          <p>{categoryNames.get(product.categoryId) ?? "—"}</p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {product.brandId
                              ? brandNames.get(product.brandId) ?? "—"
                              : "No brand"}
                          </p>
                        </td>

                        <td className="px-4 py-3 tabular-nums">
                          <div className="font-semibold text-foreground">
                            {formatPrice(product.basePriceMinor)}
                          </div>
                          {hasDiscount && (
                            <div className="text-[11px] text-muted-foreground line-through">
                              {formatPrice(product.comparePriceMinor!)}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          {stock ? (
                            <div>
                              <p className="font-medium tabular-nums">
                                {stock.availableQty}
                              </p>
                              {stock.isLowStock && (
                                <span className="mt-0.5 inline-flex rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-medium text-red-500">
                                  Low stock
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              product.status === "PUBLISHED"
                                ? "bg-primary/15 text-primary"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {product.status === "PUBLISHED" ? "Published" : "Draft"}
                          </span>
                        </td>

                        <td className="px-4 py-3">
                          <button
                            type="button"
                            disabled={togglingId === product._id}
                            onClick={() => void handleToggleFlashSale(product)}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition disabled:opacity-50 ${
                              isFlash
                                ? "border border-secondary/40 bg-secondary/20 text-secondary"
                                : "border border-border bg-background text-muted-foreground hover:border-secondary/40 hover:text-secondary"
                            }`}
                          >
                            <Flame size={12} />
                            {isFlash ? "Active" : "Off"}
                          </button>
                        </td>

                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openPricingModal(product)}
                              className="inline-flex items-center gap-1 rounded-lg border border-secondary/35 bg-secondary/10 px-2.5 py-1.5 text-[11px] font-semibold text-secondary transition hover:bg-secondary/20"
                            >
                              <Tag size={11} />
                              Sale Price
                            </button>
                            <Link
                              href={`/admin/products/${encodeURIComponent(product._id)}/edit`}
                              className="inline-flex items-center rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-semibold transition-colors hover:bg-muted"
                            >
                              Edit
                            </Link>
                          </div>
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

      {pricingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="glass-card w-full max-w-md rounded-2xl p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
                  Flash Sale &amp; Discount Pricing
                </p>
                <h3 className="mt-0.5 text-sm font-bold text-foreground">
                  {pricingProduct.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPricingProduct(null)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSavePricing} className="mt-4 space-y-3 text-xs">
              <label className="block">
                <span className="font-medium text-foreground">Sale Price (BDT)</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={salePriceInput}
                  onChange={(e) => setSalePriceInput(e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-border bg-background px-3 text-xs outline-none focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="font-medium text-foreground">
                  Original / Compare Price (BDT, optional)
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Leave blank for no strikethrough"
                  value={comparePriceInput}
                  onChange={(e) => setComparePriceInput(e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-border bg-background px-3 text-xs outline-none focus:border-primary"
                />
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-secondary/30 bg-secondary/10 px-3 py-2.5">
                <input
                  type="checkbox"
                  checked={flashActiveInput}
                  onChange={(e) => setFlashActiveInput(e.target.checked)}
                  className="h-4 w-4 accent-secondary"
                />
                <span className="font-semibold text-secondary">
                  Include in active Flash Sale
                </span>
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-background px-3 py-2.5">
                <input
                  type="checkbox"
                  checked={applyToVariantsInput}
                  onChange={(e) => setApplyToVariantsInput(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                <span className="text-foreground">
                  Apply sale &amp; compare price to all active variants
                </span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPricingProduct(null)}
                  className="rounded-xl border border-border px-3.5 py-2 font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPricing}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 font-semibold text-white transition hover:bg-secondary hover:text-secondary-foreground disabled:opacity-50"
                >
                  <Save size={13} />
                  {savingPricing ? "Saving..." : "Save Pricing"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
