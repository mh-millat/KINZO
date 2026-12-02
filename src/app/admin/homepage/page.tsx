"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ImagePlus, Pencil, Trash2, RefreshCw, Save, X,
  ChevronUp, ChevronDown, Star, Upload,
} from "lucide-react";
import {
  showConfirm, showErrorToast, showSuccess,
} from "@/lib/sweetalert";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

type Banner = {
  _id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  imagePublicId: string;
  imageAlt: string;
  ctaLabel: string;
  ctaUrl: string;
  placement?: "HERO" | "MID_PAGE";
  isActive: boolean;
  sortOrder: number;
};

type Product = {
  _id: string;
  name: string;
  slug: string;
  basePriceMinor: number;
  currency: string;
  status: string;
};

type BannerForm = {
  title: string;
  subtitle: string;
  imageAlt: string;
  ctaLabel: string;
  ctaUrl: string;
  placement: "HERO" | "MID_PAGE";
  isActive: boolean;
  sortOrder: number;
};

const emptyForm: BannerForm = {
  title: "",
  subtitle: "",
  imageAlt: "",
  ctaLabel: "",
  ctaUrl: "/shop",
  placement: "HERO",
  isActive: true,
  sortOrder: 0,
};

const currencyFormatter = new Intl.NumberFormat("en-BD", {
  style: "currency",
  currency: "BDT",
  maximumFractionDigits: 2,
});

function formatPrice(amount: number) {
  return currencyFormatter.format(amount / 100);
}

async function readResponse<T>(response: Response): Promise<ApiResponse<T>> {
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    throw new Error(result?.message || "Something went wrong. Please try again.");
  }
  return result as ApiResponse<T>;
}

export default function AdminHomepagePage() {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [topSelling, setTopSelling] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingTop, setSavingTop] = useState(false);
  const [savingBanner, setSavingBanner] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<BannerForm>(emptyForm);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [search, setSearch] = useState("");

  async function loadData() {
    setLoading(true);
    try {
      const [bannerResponse, productResponse, topResponse] = await Promise.all([
        fetch("/api/admin/homepage/banners", { cache: "no-store" }),
        fetch("/api/admin/products?status=PUBLISHED", { cache: "no-store" }),
        fetch("/api/admin/homepage/top-selling", { cache: "no-store" }),
      ]);

      const [bannerResult, productResult, topResult] = await Promise.all([
        readResponse<Banner[]>(bannerResponse),
        readResponse<Product[]>(productResponse),
        readResponse<string[]>(topResponse),
      ]);

      setBanners(Array.isArray(bannerResult.data) ? bannerResult.data : []);
      setProducts(Array.isArray(productResult.data) ? productResult.data : []);
      setTopSelling(Array.isArray(topResult.data) ? topResult.data : []);
    } catch (error) {
      await showErrorToast({
        title: "Unable to load homepage settings",
        text: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  const selectedProducts = useMemo(
    () => topSelling
      .map((id) => products.find((product) => product._id === id))
      .filter((product): product is Product => Boolean(product)),
    [topSelling, products],
  );

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((product) =>
      !query ||
      product.name.toLowerCase().includes(query) ||
      product.slug.toLowerCase().includes(query),
    );
  }, [products, search]);

  function openNewBanner() {
    setEditingId(null);
    setForm(emptyForm);
    setSelectedFile(null);
    setFormOpen(true);
  }

  function openEditBanner(banner: Banner) {
    setEditingId(banner._id);
    setForm({
      title: banner.title,
      subtitle: banner.subtitle,
      imageAlt: banner.imageAlt,
      ctaLabel: banner.ctaLabel,
      ctaUrl: banner.ctaUrl,
      placement: banner.placement === "MID_PAGE" ? "MID_PAGE" : "HERO",
      isActive: banner.isActive,
      sortOrder: banner.sortOrder,
    });
    setSelectedFile(null);
    setFormOpen(true);
  }

  async function saveBanner(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editingId && !selectedFile) {
      await showErrorToast({
        title: "Banner image required",
        text: "Please select an image for this banner.",
      });
      return;
    }

    if (selectedFile && !selectedFile.type.startsWith("image/")) {
      await showErrorToast({
        title: "Invalid image",
        text: "Please select a valid image file.",
      });
      return;
    }

    setSavingBanner(true);

    try {
      let imageUrl: string | undefined;
      let imagePublicId: string | undefined;

      if (selectedFile) {
        const uploadData = new FormData();
        uploadData.append("file", selectedFile);
        uploadData.append("folder", "banners");

        const uploadResponse = await fetch("/api/admin/uploads/images", {
          method: "POST",
          body: uploadData,
        });

        const uploadResult = await readResponse<{
          imageUrl: string;
          publicId: string;
        }>(uploadResponse);

        imageUrl = uploadResult.data.imageUrl;
        imagePublicId = uploadResult.data.publicId;
      }

      const payload = {
        ...form,
        ...(imageUrl && imagePublicId ? { imageUrl, imagePublicId } : {}),
      };

      const response = await fetch(
        editingId
          ? `/api/admin/homepage/banners/${editingId}`
          : "/api/admin/homepage/banners",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      await readResponse<Banner>(response);

      setFormOpen(false);
      setEditingId(null);
      setSelectedFile(null);
      await loadData();
      await showSuccess({
        title: editingId ? "Banner updated" : "Banner created",
        text: "Your homepage banner has been saved.",
      });
    } catch (error) {
      await showErrorToast({
        title: "Could not save banner",
        text: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setSavingBanner(false);
    }
  }

  async function toggleBanner(banner: Banner) {
    try {
      const response = await fetch(`/api/admin/homepage/banners/${banner._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !banner.isActive }),
      });
      await readResponse<Banner>(response);
      setBanners((current) => current.map((item) =>
        item._id === banner._id ? { ...item, isActive: !item.isActive } : item,
      ));
      await showSuccess({
        title: banner.isActive ? "Banner deactivated" : "Banner activated",
      });
    } catch (error) {
      await showErrorToast({
        title: "Could not update banner",
        text: error instanceof Error ? error.message : "Please try again.",
      });
    }
  }

  async function deleteBanner(banner: Banner) {
    const confirmed = await showConfirm({
      title: "Delete this banner?",
      text: "This banner will be removed from homepage management.",
      confirmButtonText: "Delete banner",
    });
    if (!confirmed) return;

    try {
      const response = await fetch(`/api/admin/homepage/banners/${banner._id}`, {
        method: "DELETE",
      });
      await readResponse<unknown>(response);
      setBanners((current) => current.filter((item) => item._id !== banner._id));
      await showSuccess({ title: "Banner deleted" });
    } catch (error) {
      await showErrorToast({
        title: "Could not delete banner",
        text: error instanceof Error ? error.message : "Please try again.",
      });
    }
  }

  function toggleTopProduct(id: string) {
    setTopSelling((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 12) {
        void showErrorToast({
          title: "Selection limit reached",
          text: "You can select up to 12 Top Selling products.",
        });
        return current;
      }
      return [...current, id];
    });
  }

  function moveTopProduct(index: number, direction: -1 | 1) {
    setTopSelling((current) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= current.length) return current;
      const next = [...current];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
  }

  async function saveTopSelling() {
    setSavingTop(true);
    try {
      const response = await fetch("/api/admin/homepage/top-selling", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productIds: topSelling }),
      });
      await readResponse<string[]>(response);
      await showSuccess({ title: "Top Selling updated" });
    } catch (error) {
      await showErrorToast({
        title: "Could not save Top Selling",
        text: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setSavingTop(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Store Management</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Homepage Management</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage homepage banners and featured products.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted disabled:opacity-50"
        >
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
          Loading homepage settings...
        </div>
      ) : (
        <>
          <section className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold">Homepage Banners</h2>
                <p className="text-sm text-muted-foreground">
                  {banners.length} banner{banners.length === 1 ? "" : "s"} configured.
                </p>
              </div>
              <button
                type="button"
                onClick={openNewBanner}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                <ImagePlus size={17} />
                Add Banner
              </button>
            </div>

            {formOpen && (
              <form
                onSubmit={saveBanner}
                className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-6"
              >
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-semibold">
                    {editingId ? "Edit Banner" : "Create Banner"}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="rounded-lg p-2 hover:bg-muted"
                    aria-label="Close banner form"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="space-y-1.5 text-sm">
                    <span className="font-medium">Banner title *</span>
                    <input
                      required
                      maxLength={100}
                      value={form.title}
                      onChange={(event) => setForm({ ...form, title: event.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary"
                      placeholder="Discover something new"
                    />
                  </label>
                  <label className="space-y-1.5 text-sm">
                    <span className="font-medium">Image alt text *</span>
                    <input
                      required
                      maxLength={150}
                      value={form.imageAlt}
                      onChange={(event) => setForm({ ...form, imageAlt: event.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary"
                      placeholder="Describe the banner image"
                    />
                  </label>
                  <label className="space-y-1.5 text-sm sm:col-span-2">
                    <span className="font-medium">Subtitle</span>
                    <textarea
                      rows={2}
                      maxLength={250}
                      value={form.subtitle}
                      onChange={(event) => setForm({ ...form, subtitle: event.target.value })}
                      className="w-full resize-y rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary"
                      placeholder="A short supporting message"
                    />
                  </label>
                  <label className="space-y-1.5 text-sm sm:col-span-2">
                    <span className="font-medium">Banner image {editingId ? "(optional replacement)" : "*"}</span>
                    <span className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-border p-3">
                      <Upload size={19} className="text-muted-foreground" />
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)}
                        className="min-w-0 flex-1 text-sm"
                      />
                    </span>
                    {selectedFile && (
                      <span className="text-xs text-muted-foreground">{selectedFile.name}</span>
                    )}
                  </label>
                  <label className="space-y-1.5 text-sm">
                    <span className="font-medium">Button label</span>
                    <input
                      maxLength={40}
                      value={form.ctaLabel}
                      onChange={(event) => setForm({ ...form, ctaLabel: event.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary"
                      placeholder="Shop now"
                    />
                  </label>
                  <label className="space-y-1.5 text-sm">
                    <span className="font-medium">Button destination</span>
                    <input
                      required
                      maxLength={500}
                      value={form.ctaUrl}
                      onChange={(event) => setForm({ ...form, ctaUrl: event.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary"
                      placeholder="/products"
                    />
                    <span className="text-xs text-muted-foreground">Use an internal path beginning with /</span>
                  </label>
                  <label className="space-y-1.5 text-sm">
                    <span className="font-medium">Placement *</span>
                    <select
                      value={form.placement}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          placement: event.target.value === "MID_PAGE" ? "MID_PAGE" : "HERO",
                        })
                      }
                      className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary"
                    >
                      <option value="HERO">Hero Banner (Top)</option>
                      <option value="MID_PAGE">Mid-Page Collection Banner</option>
                    </select>
                  </label>
                  <label className="space-y-1.5 text-sm">
                    <span className="font-medium">Display order</span>
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      value={form.sortOrder}
                      onChange={(event) => setForm({ ...form, sortOrder: Number(event.target.value) })}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-primary"
                    />
                  </label>
                  <label className="flex items-center gap-2 self-end pb-2 text-sm">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(event) => setForm({ ...form, isActive: event.target.checked })}
                      className="h-4 w-4 accent-primary"
                    />
                    Show this banner on homepage
                  </label>
                </div>

                <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                  <button
                    type="submit"
                    disabled={savingBanner}
                    className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                  >
                    <Save size={16} />
                    {savingBanner ? "Saving..." : editingId ? "Save changes" : "Create banner"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    disabled={savingBanner}
                    className="rounded-xl border border-border px-4 py-2.5 text-sm hover:bg-muted"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {banners.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
                <ImagePlus size={28} className="mx-auto text-muted-foreground" />
                <p className="mt-3 font-medium">No banners yet</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Add a banner to introduce promotions on your homepage.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {banners.map((banner) => (
                  <article
                    key={banner._id}
                    className="overflow-hidden rounded-2xl border border-border bg-card"
                  >
                    <div className="relative aspect-[16/7] bg-muted">
                      <img
                        src={banner.imageUrl}
                        alt={banner.imageAlt}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute left-3 top-3 rounded-full bg-primary/90 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                        {banner.placement === "MID_PAGE" ? "MID_PAGE" : "HERO"}
                      </span>
                      <span className={`absolute right-3 top-3 rounded-full px-3 py-1 text-xs font-semibold ${
                        banner.isActive
                          ? "bg-emerald-600 text-white"
                          : "bg-black/65 text-white"
                      }`}>
                        {banner.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>
                    <div className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate font-semibold">{banner.title}</h3>
                          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                            {banner.subtitle || "No subtitle"}
                          </p>
                          <p className="mt-2 text-xs text-muted-foreground">
                            Display order: {banner.sortOrder}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                        <button
                          type="button"
                          onClick={() => void toggleBanner(banner)}
                          className="rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted"
                        >
                          {banner.isActive ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditBanner(banner)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted"
                        >
                          <Pencil size={14} /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteBanner(banner)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-500/10"
                        >
                          <Trash2 size={14} /> Delete
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4 border-t border-border pt-7">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                  <Star size={19} className="text-primary" />
                  Top Selling Products
                </h2>
                <p className="text-sm text-muted-foreground">
                  Choose up to 12 published products and arrange their display order.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void saveTopSelling()}
                disabled={savingTop}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                <Save size={16} />
                {savingTop ? "Saving..." : "Save selection"}
              </button>
            </div>

            <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-semibold">Selected products</h3>
                <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                  {topSelling.length} / 12
                </span>
              </div>

              {selectedProducts.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No Top Selling products selected yet.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-border">
                  {selectedProducts.map((product, index) => (
                    <div key={product._id} className="flex items-center gap-3 py-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-sm font-semibold">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{product.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatPrice(product.basePriceMinor)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => moveTopProduct(index, -1)}
                          aria-label={`Move ${product.name} up`}
                          className="rounded-lg p-2 hover:bg-muted disabled:opacity-30"
                        >
                          <ChevronUp size={17} />
                        </button>
                        <button
                          type="button"
                          disabled={index === selectedProducts.length - 1}
                          onClick={() => moveTopProduct(index, 1)}
                          aria-label={`Move ${product.name} down`}
                          className="rounded-lg p-2 hover:bg-muted disabled:opacity-30"
                        >
                          <ChevronDown size={17} />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleTopProduct(product._id)}
                          aria-label={`Remove ${product.name}`}
                          className="rounded-lg p-2 text-red-600 hover:bg-red-500/10"
                        >
                          <X size={17} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <h3 className="font-semibold">Published products</h3>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search products..."
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary sm:max-w-xs"
                />
              </div>

              {filteredProducts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  No published products found.
                </div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredProducts.map((product) => {
                    const selected = topSelling.includes(product._id);
                    return (
                      <label
                        key={product._id}
                        className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors ${
                          selected
                            ? "border-primary bg-primary/5"
                            : "border-border bg-card hover:bg-muted/50"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleTopProduct(product._id)}
                          className="h-4 w-4 shrink-0 accent-primary"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{product.name}</span>
                          <span className="block text-xs text-muted-foreground">
                            {formatPrice(product.basePriceMinor)}
                          </span>
                        </span>
                        {selected && <Star size={16} className="shrink-0 text-primary" />}
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
