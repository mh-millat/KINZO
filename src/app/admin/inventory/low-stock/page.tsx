"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Loader2,
  Package,
  RefreshCw,
  Search,
} from "lucide-react";
import { showErrorToast } from "@/lib/sweetalert";

type LowStockItem = {
  inventoryId: string;
  productId: string;
  productName: string;
  productSlug: string | null;
  variantId: string | null;
  variantName: string | null;
  sku: string | null;
  availableQty: number;
  reservedQty: number;
  totalStock: number;
  lowStockAlertAt: number;
  updatedAt: string;
};

export default function LowStockPage() {
  const [items, setItems] = useState<LowStockItem[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  const loadData = useCallback(async (background = false) => {
    if (background) setRefreshing(true);
    else setLoading(true);

    try {
      const response = await fetch("/api/admin/inventory/low-stock", {
        cache: "no-store",
        headers: { Accept: "application/json" },
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Unable to load low stock items.");
      }

      setItems(Array.isArray(result.data) ? result.data : []);
      setCount(typeof result.count === "number" ? result.count : 0);
    } catch (error) {
      showErrorToast({
        title: "Low stock data unavailable",
        text: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return items;

    return items.filter((item) =>
      item.productName.toLowerCase().includes(query) ||
      (item.variantName ?? "").toLowerCase().includes(query) ||
      (item.sku ?? "").toLowerCase().includes(query)
    );
  }, [items, search]);

  const numberFormat = new Intl.NumberFormat("en-US");

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Link
            href="/admin/inventory"
            className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-foreground"
          >
            <ArrowLeft size={16} />
            Back to Inventory
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">Low Stock</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Products that have reached or fallen below their stock alert threshold.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadData(true)}
          disabled={loading || refreshing}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold transition hover:bg-muted disabled:opacity-50"
        >
          <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-muted-foreground">Low Stock Records</p>
            <AlertTriangle size={20} className="text-amber-600" />
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums">
            {loading ? "—" : numberFormat.format(count)}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-muted-foreground">Out of Stock</p>
            <Package size={20} className="text-red-600" />
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums">
            {loading ? "—" : numberFormat.format(items.filter((item) => item.availableQty === 0).length)}
          </p>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-col gap-4 border-b border-border p-4 sm:p-5">
          <div>
            <h2 className="text-lg font-semibold">Stock Alerts</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Showing {filteredItems.length} of {items.length} loaded records.
              {count >= 200 ? " The API returns up to 200 records." : ""}
            </p>
          </div>

          <div className="relative">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search product, variant or SKU..."
              aria-label="Search low stock records"
              className="w-full rounded-xl border border-border bg-background py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-primary"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 size={18} className="animate-spin" />
            Loading stock alerts...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="px-4 py-16 text-center">
            <Package size={30} className="mx-auto text-muted-foreground" />
            <p className="mt-3 font-semibold">
              {items.length === 0 ? "No low stock items" : "No matching records"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {items.length === 0
                ? "All inventory records are currently above their alert thresholds."
                : "Try a different search term."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-semibold">Product</th>
                  <th className="px-4 py-3 font-semibold">SKU</th>
                  <th className="px-4 py-3 text-right font-semibold">Available</th>
                  <th className="px-4 py-3 text-right font-semibold">Reserved</th>
                  <th className="px-4 py-3 text-right font-semibold">Total</th>
                  <th className="px-5 py-3 text-right font-semibold">Alert At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredItems.map((item) => (
                  <tr key={item.inventoryId} className="transition-colors hover:bg-muted/30">
                    <td className="px-5 py-4">
                      <p className="font-semibold">{item.productName}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.variantName || "Default product"}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-muted-foreground">
                      {item.sku || "—"}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <span className={`font-bold tabular-nums ${item.availableQty === 0 ? "text-red-600" : "text-amber-600"}`}>
                        {numberFormat.format(item.availableQty)}
                      </span>
                      {item.availableQty === 0 && (
                        <p className="mt-1 text-xs text-red-600">Out of stock</p>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right tabular-nums">
                      {numberFormat.format(item.reservedQty)}
                    </td>
                    <td className="px-4 py-4 text-right tabular-nums">
                      {numberFormat.format(item.totalStock)}
                    </td>
                    <td className="px-5 py-4 text-right font-semibold tabular-nums">
                      {numberFormat.format(item.lowStockAlertAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
