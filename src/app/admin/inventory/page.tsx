"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Activity,
  AlertTriangle,
  Boxes,
  History,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { showErrorToast, showSuccess } from "@/lib/sweetalert";

type InventoryItem = {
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
  isLowStock: boolean;
  updatedAt: string;
};

type Summary = {
  products: { total: number; published: number; draft: number };
  inventory: {
    totalItems: number;
    availableStock: number;
    reservedStock: number;
    totalStock: number;
    lowStockItems: number;
    outOfStockItems: number;
  };
};

type Movement = {
  movementId: string;
  productId: string;
  productName: string;
  variantId: string | null;
  variantName: string | null;
  sku: string | null;
  movementType: string;
  quantity: number;
  note: string | null;
  admin: {
    firstName: string;
    lastName: string | null;
    email: string;
  } | null;
  createdAt: string;
};

type InventoryResponse = {
  success: boolean;
  data?: InventoryItem[];
  message?: string;
};

type MovementResponse = {
  success: boolean;
  data?: {
    productName: string;
    movements: Movement[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  };
  message?: string;
};

const numberFormat = new Intl.NumberFormat("en-US");

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-BD", {
        dateStyle: "medium",
        timeStyle: "short",
      });
}

export default function InventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [selected, setSelected] = useState<InventoryItem | null>(null);
  const [adjustmentType, setAdjustmentType] = useState<"ADD" | "REMOVE" | "SET">("ADD");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [historyProduct, setHistoryProduct] = useState<InventoryItem | null>(null);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadData = useCallback(async (background = false) => {
    if (background) setRefreshing(true);
    else setLoading(true);

    try {
      const [inventoryResponse, summaryResponse] = await Promise.all([
        fetch("/api/admin/inventory", {
          cache: "no-store",
          headers: { Accept: "application/json" },
        }),
        fetch("/api/admin/inventory/summary", {
          cache: "no-store",
          headers: { Accept: "application/json" },
        }),
      ]);

      const inventoryJson = await inventoryResponse.json().catch(() => null);
      const summaryJson = await summaryResponse.json().catch(() => null);

      if (!inventoryResponse.ok || !inventoryJson?.success) {
        throw new Error(inventoryJson?.message || "Unable to load inventory.");
      }

      if (!summaryResponse.ok || !summaryJson?.success) {
        throw new Error(summaryJson?.message || "Unable to load inventory summary.");
      }

      setItems(Array.isArray(inventoryJson.data) ? inventoryJson.data : []);
      setSummary(summaryJson.data ?? null);
    } catch (error) {
      showErrorToast({
        title: "Inventory could not be loaded",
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

    return items.filter((item) => {
      const matchesSearch =
        !query ||
        item.productName.toLowerCase().includes(query) ||
        (item.sku ?? "").toLowerCase().includes(query) ||
        (item.variantName ?? "").toLowerCase().includes(query);

      const matchesFilter =
        filter === "ALL" ||
        (filter === "LOW" && item.isLowStock && item.availableQty > 0) ||
        (filter === "OUT" && item.availableQty === 0);

      return matchesSearch && matchesFilter;
    });
  }, [items, search, filter]);

  function openAdjustment(item: InventoryItem) {
    setSelected(item);
    setAdjustmentType("ADD");
    setQuantity("");
    setNote("");
  }

  async function submitAdjustment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selected) return;

    const parsedQuantity = Number(quantity);

    if (!Number.isSafeInteger(parsedQuantity) || parsedQuantity <= 0 || parsedQuantity > 1000000) {
      showErrorToast({
        title: "Invalid quantity",
        text: "Enter a whole number between 1 and 1,000,000.",
      });
      return;
    }

    if (adjustmentType === "REMOVE" && parsedQuantity > selected.availableQty) {
      showErrorToast({
        title: "Insufficient stock",
        text: `Only ${selected.availableQty} units are currently available.`,
      });
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(
        `/api/admin/inventory/${encodeURIComponent(selected.productId)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          cache: "no-store",
          body: JSON.stringify({
            variantId: selected.variantId,
            adjustmentType,
            quantity: parsedQuantity,
            ...(note.trim() ? { note: note.trim() } : {}),
          }),
        },
      );

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Stock adjustment failed.");
      }

      setSelected(null);
      await loadData(true);
      await showSuccess({
        title: "Stock updated",
        text: "Inventory adjustment was saved successfully.",
      });
    } catch (error) {
      showErrorToast({
        title: "Adjustment failed",
        text: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function openHistory(item: InventoryItem) {
    setHistoryProduct(item);
    setMovements([]);
    setHistoryLoading(true);

    try {
      const response = await fetch(
        `/api/admin/inventory/${encodeURIComponent(item.productId)}/movements?page=1&limit=20`,
        { cache: "no-store", headers: { Accept: "application/json" } },
      );

      const result = (await response.json().catch(() => null)) as MovementResponse | null;

      if (!response.ok || !result?.success || !result.data) {
        throw new Error(result?.message || "Unable to load stock history.");
      }

      setMovements(result.data.movements ?? []);
    } catch (error) {
      setHistoryProduct(null);
      showErrorToast({
        title: "History unavailable",
        text: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setHistoryLoading(false);
    }
  }

  const stats = summary?.inventory;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Inventory</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Monitor stock levels and manage inventory adjustments.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData(true)}
          disabled={loading || refreshing}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-muted disabled:opacity-50"
        >
          <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total Stock", value: stats?.totalStock, icon: Boxes, color: "text-primary" },
          { label: "Available Stock", value: stats?.availableStock, icon: Package, color: "text-emerald-600" },
          { label: "Reserved Stock", value: stats?.reservedStock, icon: SlidersHorizontal, color: "text-blue-600" },
          { label: "Low Stock Items", value: stats?.lowStockItems, icon: AlertTriangle, color: "text-amber-600" },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-muted-foreground">{card.label}</p>
                <Icon size={19} className={card.color} />
              </div>
              <p className="mt-3 text-2xl font-bold tabular-nums">
                {loading ? "—" : numberFormat.format(card.value ?? 0)}
              </p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">Inventory Records</p>
          <p className="mt-1 text-lg font-semibold">{numberFormat.format(stats?.totalItems ?? 0)}</p>
        </div>
        <div className="rounded-xl border border-border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">Out of Stock</p>
          <p className="mt-1 text-lg font-semibold text-red-600">{numberFormat.format(stats?.outOfStockItems ?? 0)}</p>
        </div>
        <div className="rounded-xl border border-border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">Products</p>
          <p className="mt-1 text-lg font-semibold">{numberFormat.format(summary?.products.total ?? 0)}</p>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-col gap-4 border-b border-border p-4 sm:p-5">
          <div>
            <h2 className="text-lg font-semibold">Stock Overview</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {filteredItems.length} records shown from the latest {items.length} inventory records.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search product, variant or SKU..."
                aria-label="Search inventory"
                className="w-full rounded-xl border border-border bg-background py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-primary"
              />
            </div>
            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              aria-label="Filter inventory"
              className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
            >
              <option value="ALL">All stock</option>
              <option value="LOW">Low stock</option>
              <option value="OUT">Out of stock</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 size={18} className="animate-spin" /> Loading inventory...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="px-4 py-16 text-center">
            <Package size={30} className="mx-auto text-muted-foreground" />
            <p className="mt-3 font-semibold">No inventory records found</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try another search or filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-semibold">Product</th>
                  <th className="px-4 py-3 font-semibold">SKU</th>
                  <th className="px-4 py-3 text-right font-semibold">Available</th>
                  <th className="px-4 py-3 text-right font-semibold">Reserved</th>
                  <th className="px-4 py-3 text-right font-semibold">Total</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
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
                    <td className="px-4 py-4 text-muted-foreground">{item.sku || "—"}</td>
                    <td className="px-4 py-4 text-right font-semibold tabular-nums">{numberFormat.format(item.availableQty)}</td>
                    <td className="px-4 py-4 text-right tabular-nums">{numberFormat.format(item.reservedQty)}</td>
                    <td className="px-4 py-4 text-right tabular-nums">{numberFormat.format(item.totalStock)}</td>
                    <td className="px-4 py-4">
                      {item.availableQty === 0 ? (
                        <span className="rounded-full bg-red-500/10 px-2.5 py-1 text-xs font-semibold text-red-600">Out of stock</span>
                      ) : item.isLowStock ? (
                        <span className="rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-600">Low stock</span>
                      ) : (
                        <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-600">In stock</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openHistory(item)}
                          title="Stock movement history"
                          aria-label={`View history for ${item.productName}`}
                          className="rounded-lg border border-border p-2 transition hover:bg-muted"
                        >
                          <History size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openAdjustment(item)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white transition hover:opacity-90"
                        >
                          <Plus size={15} /> Adjust
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selected && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-black/50 p-4" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !saving) setSelected(null);
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="adjust-title" className="my-auto w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="adjust-title" className="text-lg font-bold">Adjust stock</h2>
                <p className="mt-1 text-sm text-muted-foreground">{selected.productName}</p>
                <p className="text-xs text-muted-foreground">{selected.variantName || "Default product"} · Available: {selected.availableQty}</p>
              </div>
              <button type="button" disabled={saving} onClick={() => setSelected(null)} aria-label="Close adjustment" className="rounded-lg p-2 hover:bg-muted disabled:opacity-50">
                <X size={19} />
              </button>
            </div>

            <form onSubmit={submitAdjustment} className="mt-5 space-y-4">
              <div>
                <label htmlFor="adjustment-type" className="mb-1.5 block text-sm font-medium">Adjustment type</label>
                <select
                  id="adjustment-type"
                  value={adjustmentType}
                  onChange={(event) => setAdjustmentType(event.target.value as "ADD" | "REMOVE" | "SET")}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
                >
                  <option value="ADD">Add stock</option>
                  <option value="REMOVE">Remove stock</option>
                  <option value="SET">Set available stock</option>
                </select>
              </div>

              <div>
                <label htmlFor="adjustment-quantity" className="mb-1.5 block text-sm font-medium">
                  {adjustmentType === "SET" ? "New available quantity" : "Quantity"}
                </label>
                <input
                  id="adjustment-quantity"
                  type="number"
                  min="1"
                  max="1000000"
                  step="1"
                  required
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  placeholder="Enter quantity"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
                />
                {adjustmentType === "REMOVE" && (
                  <p className="mt-1 text-xs text-muted-foreground">Maximum removable quantity: {selected.availableQty}</p>
                )}
              </div>

              <div>
                <label htmlFor="adjustment-note" className="mb-1.5 block text-sm font-medium">Note <span className="font-normal text-muted-foreground">(optional)</span></label>
                <textarea
                  id="adjustment-note"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder="Reason for this adjustment..."
                  className="w-full resize-y rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
                />
                <p className="mt-1 text-right text-xs text-muted-foreground">{note.length}/500</p>
              </div>

              <div className="flex gap-2 pt-1">
                <button type="button" disabled={saving} onClick={() => setSelected(null)} className="flex-1 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted disabled:opacity-50">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="flex-1 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
                  {saving ? "Saving..." : "Save adjustment"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {historyProduct && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-black/50 p-4" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !historyLoading) setHistoryProduct(null);
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="history-title" className="my-auto max-h-[85vh] w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
            <div className="flex items-start justify-between border-b border-border p-5">
              <div>
                <h2 id="history-title" className="text-lg font-bold">Stock movement history</h2>
                <p className="mt-1 text-sm text-muted-foreground">{historyProduct.productName} · Latest 20 movements</p>
              </div>
              <button type="button" disabled={historyLoading} onClick={() => setHistoryProduct(null)} aria-label="Close history" className="rounded-lg p-2 hover:bg-muted disabled:opacity-50">
                <X size={19} />
              </button>
            </div>
            <div className="max-h-[65vh] overflow-y-auto p-5">
              {historyLoading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
                  <Loader2 size={18} className="animate-spin" /> Loading history...
                </div>
              ) : movements.length === 0 ? (
                <div className="py-12 text-center">
                  <Activity size={28} className="mx-auto text-muted-foreground" />
                  <p className="mt-3 font-semibold">No stock movements yet</p>
                  <p className="mt-1 text-sm text-muted-foreground">Adjustments will appear here.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {movements.map((movement) => (
                    <div key={movement.movementId} className="rounded-xl border border-border p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            movement.quantity > 0
                              ? "bg-emerald-500/10 text-emerald-600"
                              : movement.quantity < 0
                                ? "bg-red-500/10 text-red-600"
                                : "bg-muted text-muted-foreground"
                          }`}>
                            {movement.movementType}
                          </span>
                          <span className="font-semibold tabular-nums">
                            {movement.quantity > 0 ? "+" : ""}{numberFormat.format(movement.quantity)}
                          </span>
                        </div>
                        <span className="text-xs text-muted-foreground">{formatDate(movement.createdAt)}</span>
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        {movement.variantName || "Default product"}{movement.sku ? ` · ${movement.sku}` : ""}
                      </p>
                      {movement.note && <p className="mt-2 text-sm">{movement.note}</p>}
                      <p className="mt-2 text-xs text-muted-foreground">
                        By {movement.admin ? `${movement.admin.firstName} ${movement.admin.lastName ?? ""}`.trim() : "Unknown admin"}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
