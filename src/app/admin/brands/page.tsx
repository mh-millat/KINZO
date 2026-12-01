"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { showConfirm, showError, showSuccess } from "@/lib/sweetalert";

type Brand = {
  _id: string;
  name: string;
  slug: string;
  logoUrl?: string | null;
  description?: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
};

type BrandForm = {
  name: string;
  slug: string;
  logoUrl: string;
  description: string;
  isActive: boolean;
};

const emptyForm: BrandForm = {
  name: "",
  slug: "",
  logoUrl: "",
  description: "",
  isActive: true,
};

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function getApiMessage(payload: unknown, fallback: string) {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "message" in payload &&
    typeof payload.message === "string"
  ) {
    return payload.message;
  }

  return fallback;
}

export default function AdminBrandsPage() {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Brand | null>(null);
  const [form, setForm] = useState<BrandForm>(emptyForm);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [formError, setFormError] = useState("");

  const loadBrands = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const response = await fetch("/api/admin/brands", {
        method: "GET",
        cache: "no-store",
      });
      const payload = await response.json().catch(() => null);

      if (!response.ok || !payload?.success) {
        throw new Error(getApiMessage(payload, "Brands could not be loaded."));
      }

      setBrands(Array.isArray(payload.data) ? payload.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadBrands();
  }, [loadBrands]);

  const counts = useMemo(() => ({
    total: brands.length,
    active: brands.filter((brand) => brand.isActive).length,
    inactive: brands.filter((brand) => !brand.isActive).length,
  }), [brands]);

  const filteredBrands = useMemo(() => {
    const query = search.trim().toLowerCase();

    return brands.filter((brand) => {
      const matchesSearch =
        !query ||
        brand.name.toLowerCase().includes(query) ||
        brand.slug.toLowerCase().includes(query) ||
        (brand.description ?? "").toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" && brand.isActive) ||
        (statusFilter === "INACTIVE" && !brand.isActive);

      return matchesSearch && matchesStatus;
    });
  }, [brands, search, statusFilter]);

  function openCreateModal() {
    setEditing(null);
    setForm(emptyForm);
    setSlugTouched(false);
    setFormError("");
    setModalOpen(true);
  }

  function openEditModal(brand: Brand) {
    setEditing(brand);
    setForm({
      name: brand.name,
      slug: brand.slug,
      logoUrl: brand.logoUrl ?? "",
      description: brand.description ?? "",
      isActive: brand.isActive,
    });
    setSlugTouched(true);
    setFormError("");
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
  }

  function updateField<K extends keyof BrandForm>(key: K, value: BrandForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError("");

    const body = {
      name: form.name.trim(),
      slug: form.slug.trim(),
      logoUrl: form.logoUrl.trim() || null,
      description: form.description.trim() || null,
      isActive: form.isActive,
    };

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(body.slug)) {
      setFormError("Use lowercase English letters, numbers and hyphens only for the slug.");
      setSaving(false);
      return;
    }

    try {
      const response = await fetch(
        editing ? `/api/admin/brands/${editing._id}` : "/api/admin/brands",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );

      const payload = await response.json().catch(() => null);

      if (!response.ok || !payload?.success) {
        throw new Error(getApiMessage(payload, "Brand could not be saved."));
      }

      setModalOpen(false);
      setEditing(null);
      setForm(emptyForm);

      await showSuccess({
        title: editing ? "Brand updated" : "Brand created",
        text: editing ? "Brand details have been updated." : "Your new brand has been created.",
      });

      await loadBrands();
    } catch (err) {
      await showError({
        title: "Brand operation failed",
        text: err instanceof Error ? err.message : "Something went wrong.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(brand: Brand) {
    const nextStatus = !brand.isActive;
    setActionId(brand._id);
    setError("");

    try {
      const response = await fetch(`/api/admin/brands/${brand._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextStatus }),
      });

      const payload = await response.json().catch(() => null);

      if (!response.ok || !payload?.success) {
        throw new Error(getApiMessage(payload, "Brand status could not be updated."));
      }

      await showSuccess({
        title: nextStatus ? "Brand activated" : "Brand deactivated",
        text: `${brand.name} is now ${nextStatus ? "active" : "inactive"}.`,
      });

      await loadBrands(true);
    } catch (err) {
      await showError({
        title: "Brand operation failed",
        text: err instanceof Error ? err.message : "Something went wrong.",
      });
    } finally {
      setActionId(null);
    }
  }

  async function deleteBrand(brand: Brand) {
    const confirmed = await showConfirm({
      title: "Delete brand?",
      text: `Permanently delete "${brand.name}"? Brands assigned to products cannot be deleted. Deactivate those brands instead.`,
      confirmButtonText: "Yes, delete",
      cancelButtonText: "Keep brand",
    });

    if (!confirmed) return;

    setActionId(brand._id);
    setError("");

    try {
      const response = await fetch(`/api/admin/brands/${brand._id}`, {
        method: "DELETE",
      });
      const payload = await response.json().catch(() => null);

      if (!response.ok || !payload?.success) {
        throw new Error(getApiMessage(payload, "Brand could not be deleted."));
      }

      await showSuccess({
        title: "Brand deleted",
        text: `${brand.name} has been deleted.`,
      });

      await loadBrands(true);
    } catch (err) {
      await showError({
        title: "Brand operation failed",
        text: err instanceof Error ? err.message : "Something went wrong.",
      });
    } finally {
      setActionId(null);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15";

  const buttonClass =
    "inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Store management</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">Brands</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage the brands available across your store.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className={`${buttonClass} bg-primary text-primary-foreground hover:opacity-90`}
        >
          <span className="mr-2 text-lg leading-none">+</span>
          Add brand
        </button>
      </div>

      {error && !modalOpen && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
          <button
            type="button"
            onClick={() => void loadBrands(true)}
            className="ml-3 font-semibold underline"
          >
            Try again
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { label: "Total brands", value: counts.total },
          { label: "Active brands", value: counts.active },
          { label: "Inactive brands", value: counts.inactive },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl border border-border bg-card p-5">
            <p className="text-sm text-muted-foreground">{item.label}</p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{item.value}</p>
          </div>
        ))}
      </div>

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-foreground">All brands</h2>
            <p className="mt-1 text-xs text-muted-foreground">Search and manage your brand list.</p>
          </div>
          <button
            type="button"
            onClick={() => void loadBrands(true)}
            disabled={loading || refreshing}
            className={`${buttonClass} border border-border bg-background text-foreground hover:bg-muted`}
          >
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by brand name, slug or description..."
            aria-label="Search brands"
            className={`${inputClass} lg:max-w-sm`}
          />

          <div className="flex flex-wrap gap-2">
            {([
              ["ALL", "All"],
              ["ACTIVE", "Active"],
              ["INACTIVE", "Inactive"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setStatusFilter(value)}
                className={`${buttonClass} ${
                  statusFilter === value
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-background text-muted-foreground hover:bg-muted"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-muted-foreground">Loading brands...</div>
        ) : filteredBrands.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-medium text-foreground">No brands found</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {search || statusFilter !== "ALL"
                ? "Try changing your search or filter."
                : "Create your first brand to get started."}
            </p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Brand</th>
                    <th className="px-5 py-3 font-semibold">Slug</th>
                    <th className="px-5 py-3 font-semibold">Logo</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredBrands.map((brand) => (
                    <tr key={brand._id} className="transition hover:bg-muted/20">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-foreground">{brand.name}</p>
                        {brand.description && (
                          <p className="mt-1 max-w-xs truncate text-xs text-muted-foreground">
                            {brand.description}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4 text-muted-foreground">{brand.slug}</td>
                      <td className="px-5 py-4">
                        {brand.logoUrl ? (
                          <a href={brand.logoUrl} target="_blank" rel="noreferrer" className="text-xs font-medium text-primary hover:underline">
                            View logo
                          </a>
                        ) : (
                          <span className="text-xs text-muted-foreground">Not set</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                          brand.isActive ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                        }`}>
                          {brand.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(brand)}
                            className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={actionId === brand._id}
                            onClick={() => void toggleStatus(brand)}
                            className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
                          >
                            {actionId === brand._id ? "Please wait..." : brand.isActive ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            type="button"
                            disabled={actionId === brand._id}
                            onClick={() => void deleteBrand(brand)}
                            className="rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/5 disabled:opacity-50"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-border md:hidden">
              {filteredBrands.map((brand) => (
                <div key={brand._id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground">{brand.name}</p>
                      <p className="mt-1 break-all text-xs text-muted-foreground">{brand.slug}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      brand.isActive ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                    }`}>
                      {brand.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>

                  {brand.description && (
                    <p className="text-sm text-muted-foreground">{brand.description}</p>
                  )}

                  {brand.logoUrl && (
                    <a href={brand.logoUrl} target="_blank" rel="noreferrer" className="text-xs font-medium text-primary hover:underline">
                      View logo
                    </a>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(brand)}
                      className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={actionId === brand._id}
                      onClick={() => void toggleStatus(brand)}
                      className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground disabled:opacity-50"
                    >
                      {brand.isActive ? "Deactivate" : "Activate"}
                    </button>
                    <button
                      type="button"
                      disabled={actionId === brand._id}
                      onClick={() => void deleteBrand(brand)}
                      className="rounded-lg border border-destructive/30 px-3 py-2 text-xs font-semibold text-destructive disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {!loading && filteredBrands.length > 0 && (
          <div className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
            Showing {filteredBrands.length} of {brands.length} brands
          </div>
        )}
      </section>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="brand-modal-title"
            className="my-auto w-full max-w-xl rounded-2xl border border-border bg-card shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h2 id="brand-modal-title" className="text-lg font-bold text-foreground">
                  {editing ? "Edit brand" : "Create brand"}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Add clear details to identify this brand.
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                aria-label="Close dialog"
                className="rounded-lg px-3 py-2 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              {formError && (
                <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="brand-name" className="mb-1.5 block text-sm font-medium text-foreground">
                  Brand name <span className="text-destructive">*</span>
                </label>
                <input
                  id="brand-name"
                  required
                  minLength={2}
                  maxLength={100}
                  value={form.name}
                  onChange={(event) => {
                    const name = event.target.value;
                    updateField("name", name);
                    if (!slugTouched) updateField("slug", slugify(name));
                  }}
                  placeholder="e.g. Samsung"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="brand-slug" className="mb-1.5 block text-sm font-medium text-foreground">
                  URL slug <span className="text-destructive">*</span>
                </label>
                <input
                  id="brand-slug"
                  required
                  minLength={2}
                  maxLength={120}
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  title="Use lowercase English letters, numbers and hyphens only."
                  value={form.slug}
                  onChange={(event) => {
                    setSlugTouched(true);
                    updateField("slug", event.target.value.toLowerCase());
                  }}
                  placeholder="samsung"
                  className={inputClass}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Lowercase English letters, numbers and hyphens only.
                </p>
              </div>

              <div>
                <label htmlFor="brand-logo" className="mb-1.5 block text-sm font-medium text-foreground">
                  Logo URL
                </label>
                <input
                  id="brand-logo"
                  type="url"
                  value={form.logoUrl}
                  onChange={(event) => updateField("logoUrl", event.target.value)}
                  placeholder="https://example.com/brand-logo.png"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="brand-description" className="mb-1.5 block text-sm font-medium text-foreground">
                  Description
                </label>
                <textarea
                  id="brand-description"
                  rows={3}
                  maxLength={1000}
                  value={form.description}
                  onChange={(event) => updateField("description", event.target.value)}
                  placeholder="Short brand description (optional)"
                  className={inputClass}
                />
                <p className="mt-1 text-right text-xs text-muted-foreground">
                  {form.description.length}/1000
                </p>
              </div>

              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border p-3">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(event) => updateField("isActive", event.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                <span>
                  <span className="block text-sm font-medium text-foreground">Active brand</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Active brands are available in product creation and the storefront.
                  </span>
                </span>
              </label>

              <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className={`${buttonClass} border border-border bg-background text-foreground hover:bg-muted`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className={`${buttonClass} bg-primary text-primary-foreground hover:opacity-90`}
                >
                  {saving ? "Saving..." : editing ? "Save changes" : "Create brand"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
