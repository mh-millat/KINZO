"use client";

import { showConfirm, showError, showSuccess } from "@/lib/sweetalert";

import { useCallback, useEffect, useMemo, useState } from "react";

type Category = {
  _id: string;
  name: string;
  slug: string;
  description?: string | null;
  imageUrl?: string | null;
  imagePublicId?: string | null;
  bannerUrl?: string | null;
  bannerPublicId?: string | null;
  parentId?: string | null;
  isActive: boolean;
  showInCollection?: boolean;
  showOnHome?: boolean;
  sortOrder: number;
  sizeType?: "NONE" | "CLOTHING" | "FOOTWEAR";
  sizes?: string[];
};

type CategoryForm = {
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  imagePublicId: string;
  bannerUrl: string;
  bannerPublicId: string;
  parentId: string;
  sortOrder: string;
  isActive: boolean;
  showInCollection: boolean;
  showOnHome: boolean;
  sizeType: "NONE" | "CLOTHING" | "FOOTWEAR";
  sizes: string;
};

const emptyForm: CategoryForm = {
  name: "",
  slug: "",
  description: "",
  imageUrl: "",
  imagePublicId: "",
  bannerUrl: "",
  bannerPublicId: "",
  parentId: "",
  sortOrder: "0",
  isActive: true,
  showInCollection: true,
  showOnHome: true,
  sizeType: "NONE",
  sizes: "",
};

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function getErrorMessage(_payload: unknown, fallback: string) {
  return fallback;
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState<CategoryForm>(emptyForm);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<"image" | "banner" | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/categories?includeInactive=true", {
        method: "GET",
        cache: "no-store",
      });

      const payload = await response.json().catch(() => null);

      if (!response.ok || !payload.success) {
        throw new Error(getErrorMessage(payload, "Categories could not be loaded."));
      }

      setCategories(Array.isArray(payload.data) ? payload.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const counts = useMemo(() => ({
    total: categories.length,
    active: categories.filter((category) => category.isActive).length,
    inactive: categories.filter((category) => !category.isActive).length,
  }), [categories]);

  const filteredCategories = useMemo(() => {
    const query = search.trim().toLowerCase();

    return categories.filter((category) => {
      const matchesSearch =
        !query ||
        category.name.toLowerCase().includes(query) ||
        category.slug.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" && category.isActive) ||
        (statusFilter === "INACTIVE" && !category.isActive);

      return matchesSearch && matchesStatus;
    });
  }, [categories, search, statusFilter]);

  function openCreateModal() {
    setEditing(null);
    setForm(emptyForm);
    setSlugTouched(false);
    setError("");
    setModalOpen(true);
  }

  function openEditModal(category: Category) {
    setEditing(category);
    setForm({
      name: category.name,
      slug: category.slug,
      description: category.description ?? "",
      imageUrl: category.imageUrl ?? "",
      imagePublicId: category.imagePublicId ?? "",
      bannerUrl: category.bannerUrl ?? "",
      bannerPublicId: category.bannerPublicId ?? "",
      parentId: category.parentId ?? "",
      sortOrder: String(category.sortOrder ?? 0),
      isActive: category.isActive,
      showInCollection: category.showInCollection !== false,
      showOnHome: category.showOnHome !== false,
      sizeType: category.sizeType ?? "NONE",
      sizes: (category.sizes ?? []).join(", "),
    });
    setSlugTouched(true);
    setError("");
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    setEditing(null);
    setForm(emptyForm);
  }

  function updateField<K extends keyof CategoryForm>(key: K, value: CategoryForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleCategoryImageUpload(
    field: "image" | "banner",
    file: File | null,
  ) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      await showError({ title: "Invalid image", text: "Please select a valid JPEG, PNG, or WebP image." });
      return;
    }

    setUploadingField(field);
    try {
      const uploadData = new FormData();
      uploadData.append("file", file);
      uploadData.append("folder", "categories");

      const response = await fetch("/api/admin/uploads/images", {
        method: "POST",
        body: uploadData,
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.success || !payload?.data?.imageUrl || !payload?.data?.publicId) {
        throw new Error(payload?.message || "Image upload failed.");
      }

      if (field === "image") {
        setForm((current) => ({
          ...current,
          imageUrl: payload.data.imageUrl,
          imagePublicId: payload.data.publicId,
        }));
      } else {
        setForm((current) => ({
          ...current,
          bannerUrl: payload.data.imageUrl,
          bannerPublicId: payload.data.publicId,
        }));
      }
      await showSuccess({
        title: field === "image" ? "Thumbnail uploaded" : "Banner uploaded",
      });
    } catch (err) {
      await showError({
        title: "Upload failed",
        text: err instanceof Error ? err.message : "Could not upload image.",
      });
    } finally {
      setUploadingField(null);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");

    const body = {
      name: form.name.trim(),
      slug: form.slug.trim(),
      description: form.description.trim() || null,
      imageUrl: form.imageUrl.trim() || null,
      imagePublicId: form.imagePublicId.trim() || null,
      bannerUrl: form.bannerUrl.trim() || null,
      bannerPublicId: form.bannerPublicId.trim() || null,
      parentId: form.parentId || null,
      sortOrder: Number(form.sortOrder),
      isActive: form.isActive,
      showInCollection: form.showInCollection,
      showOnHome: form.showOnHome,
      sizeType: form.sizeType,
      sizes: form.sizeType === "NONE"
        ? []
        : form.sizes.split(",").map((size) => size.trim().toUpperCase()).filter(Boolean),
    };

    if (!Number.isInteger(body.sortOrder) || body.sortOrder < 0) {
      setError("Sort order must be a non-negative whole number.");
      setSaving(false);
      return;
    }

    try {
      const response = await fetch(
        editing ? `/api/admin/categories/${editing._id}` : "/api/admin/categories",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );

      const payload = await response.json().catch(() => null);

      if (!response.ok || !payload.success) {
        throw new Error(getErrorMessage(payload, "Category could not be saved."));
      }

      setModalOpen(false);
      setEditing(null);
      setForm(emptyForm);
      await showSuccess({ title: editing ? "Category updated" : "Category created", text: editing ? "Category updated successfully." : "Category created successfully." });
      await loadCategories();
    } catch (err) {
      await showError({ title: "Category operation failed", text: err instanceof Error ? err.message : "Something went wrong." });
    } finally {
      setSaving(false);
    }
  }

  async function toggleVisibilityFlag(
    category: Category,
    field: "showInCollection" | "showOnHome",
  ) {
    const currentValue = category[field] !== false;
    const nextValue = !currentValue;
    setActionId(category._id);
    setError("");

    try {
      const response = await fetch(`/api/admin/categories/${category._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: nextValue }),
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload.success) {
        throw new Error(getErrorMessage(payload, "Category visibility could not be updated."));
      }

      setCategories((prev) =>
        prev.map((item) =>
          item._id === category._id ? { ...item, [field]: nextValue } : item,
        ),
      );
    } catch (err) {
      await showError({
        title: "Update failed",
        text: err instanceof Error ? err.message : "Something went wrong.",
      });
    } finally {
      setActionId(null);
    }
  }

  async function toggleStatus(category: Category) {
    const nextStatus = !category.isActive;
    const action = nextStatus ? "activate" : "deactivate";

    setActionId(category._id);
    setError("");

    try {
      const response = await fetch(`/api/admin/categories/${category._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextStatus }),
      });

      const payload = await response.json().catch(() => null);

      if (!response.ok || !payload.success) {
        throw new Error(getErrorMessage(payload, `Category could not be ${action}d.`));
      }

      await showSuccess({ title: nextStatus ? "Category activated" : "Category deactivated", text: `Category ${nextStatus ? "activated" : "deactivated"} successfully.` });
      await loadCategories();
    } catch (err) {
      await showError({ title: "Category operation failed", text: err instanceof Error ? err.message : "Something went wrong." });
    } finally {
      setActionId(null);
    }
  }

  async function deleteCategory(category: Category) {
    const confirmed = await showConfirm({
      title: "Delete category?",
      text: `Permanently delete "${category.name}"? Categories containing products or child categories cannot be deleted.`,
      confirmButtonText: "Yes, delete",
      cancelButtonText: "Keep category",
    });

    if (!confirmed) return;

    setActionId(category._id);
    setError("");

    try {
      const response = await fetch(`/api/admin/categories/${category._id}`, {
        method: "DELETE",
      });

      const payload = await response.json().catch(() => null);

      if (!response.ok || !payload.success) {
        throw new Error(getErrorMessage(payload, "Category could not be deleted."));
      }

      await showSuccess({ title: "Category deleted", text: "Category deleted successfully." });
      await loadCategories();
    } catch (err) {
      await showError({ title: "Category operation failed", text: err instanceof Error ? err.message : "Something went wrong." });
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
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            Categories
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Organize your products with manageable categories.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className={`${buttonClass} bg-primary text-primary-foreground hover:opacity-90`}
        >
          <span className="mr-2 text-lg leading-none">+</span>
          Add category
        </button>
      </div>

      {error && !modalOpen && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { label: "Total categories", value: counts.total },
          { label: "Active categories", value: counts.active },
          { label: "Inactive categories", value: counts.inactive },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl border border-border bg-card p-5">
            <p className="text-sm text-muted-foreground">{item.label}</p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-foreground">All categories</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Search and manage your category list.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadCategories()}
            disabled={loading}
            className={`${buttonClass} border border-border bg-background text-foreground hover:bg-muted`}
          >
            Refresh
          </button>
        </div>

        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by category name or slug..."
            aria-label="Search categories"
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
          <div className="p-12 text-center text-sm text-muted-foreground">
            Loading categories...
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-medium text-foreground">No categories found</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {search || statusFilter !== "ALL"
                ? "Try changing your search or filter."
                : "Create your first category to get started."}
            </p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Category</th>
                    <th className="px-5 py-3 font-semibold">Slug</th>
                    <th className="px-5 py-3 font-semibold">Sort order</th>
                    <th className="px-5 py-3 font-semibold">Homepage</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredCategories.map((category) => (
                    <tr key={category._id} className="transition hover:bg-muted/20">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-foreground">{category.name}</p>
                        {category.description && (
                          <p className="mt-1 max-w-xs truncate text-xs text-muted-foreground">
                            {category.description}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4 text-muted-foreground">{category.slug}</td>
                      <td className="px-5 py-4 tabular-nums text-muted-foreground">
                        {category.sortOrder}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            disabled={actionId === category._id}
                            onClick={() => void toggleVisibilityFlag(category, "showInCollection")}
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold transition ${
                              category.showInCollection !== false
                                ? "bg-primary/15 text-primary"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {category.showInCollection !== false ? "In Collection" : "Hidden Coll."}
                          </button>
                          <button
                            type="button"
                            disabled={actionId === category._id}
                            onClick={() => void toggleVisibilityFlag(category, "showOnHome")}
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold transition ${
                              category.showOnHome !== false
                                ? "bg-secondary/20 text-secondary"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {category.showOnHome !== false ? "Home Block" : "No Home"}
                          </button>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                          category.isActive
                            ? "bg-primary/10 text-primary"
                            : "bg-muted text-muted-foreground"
                        }`}>
                          {category.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(category)}
                            className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={actionId === category._id}
                            onClick={() => void toggleStatus(category)}
                            className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
                          >
                            {actionId === category._id
                              ? "Please wait..."
                              : category.isActive ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            type="button"
                            disabled={actionId === category._id}
                            onClick={() => void deleteCategory(category)}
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
              {filteredCategories.map((category) => (
                <div key={category._id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground">{category.name}</p>
                      <p className="mt-1 break-all text-xs text-muted-foreground">
                        {category.slug}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      category.isActive
                        ? "bg-primary/10 text-primary"
                        : "bg-muted text-muted-foreground"
                    }`}>
                      {category.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    Sort order: {category.sortOrder}
                  </p>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(category)}
                      className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={actionId === category._id}
                      onClick={() => void toggleStatus(category)}
                      className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground disabled:opacity-50"
                    >
                      {category.isActive ? "Deactivate" : "Activate"}
                    </button>
                    <button
                      type="button"
                      disabled={actionId === category._id}
                      onClick={() => void deleteCategory(category)}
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

        {!loading && filteredCategories.length > 0 && (
          <div className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
            Showing {filteredCategories.length} of {categories.length} categories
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
            aria-labelledby="category-modal-title"
            className="my-auto w-full max-w-xl rounded-2xl border border-border bg-card shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h2 id="category-modal-title" className="text-lg font-bold text-foreground">
                  {editing ? "Edit category" : "Create category"}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Add clear details to organize your products.
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                aria-label="Close dialog"
                className="rounded-lg px-3 py-2 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              {error && (
                <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="category-name" className="mb-1.5 block text-sm font-medium text-foreground">
                  Category name <span className="text-destructive">*</span>
                </label>
                <input
                  id="category-name"
                  required
                  minLength={2}
                  maxLength={100}
                  value={form.name}
                  onChange={(event) => {
                    const name = event.target.value;
                    updateField("name", name);
                    if (!slugTouched) updateField("slug", slugify(name));
                  }}
                  placeholder="e.g. Mobile Phones"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="category-slug" className="mb-1.5 block text-sm font-medium text-foreground">
                  URL slug <span className="text-destructive">*</span>
                </label>
                <input
                  id="category-slug"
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
                  placeholder="mobile-phones"
                  className={inputClass}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Lowercase English letters, numbers and hyphens only.
                </p>
              </div>

              <div>
                <label htmlFor="category-description" className="mb-1.5 block text-sm font-medium text-foreground">
                  Description
                </label>
                <textarea
                  id="category-description"
                  rows={3}
                  maxLength={1000}
                  value={form.description}
                  onChange={(event) => updateField("description", event.target.value)}
                  placeholder="Short description (optional)"
                  className={inputClass}
                />
              </div>

              <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="category-image" className="text-xs font-semibold text-foreground">
                    Square Category Thumbnail
                  </label>
                  {form.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setForm((c) => ({ ...c, imageUrl: "", imagePublicId: "" }))}
                      className="text-[11px] font-medium text-secondary hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>

                {form.imageUrl && (
                  <div className="h-16 w-16 overflow-hidden rounded-xl border border-border bg-muted">
                    <img src={form.imageUrl} alt="Thumbnail preview" className="h-full w-full object-cover" />
                  </div>
                )}

                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingField !== null}
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    void handleCategoryImageUpload("image", file);
                    event.currentTarget.value = "";
                  }}
                  className="block w-full text-xs text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-primary/15 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary hover:file:bg-primary/25"
                />

                <input
                  id="category-image"
                  type="url"
                  value={form.imageUrl}
                  onChange={(event) => setForm((c) => ({ ...c, imageUrl: event.target.value, imagePublicId: "" }))}
                  placeholder="Or paste HTTPS image URL (optional)"
                  className={inputClass}
                />
              </div>

              <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="category-banner" className="text-xs font-semibold text-foreground">
                    Category Section Banner (Top Hero)
                  </label>
                  {form.bannerUrl && (
                    <button
                      type="button"
                      onClick={() => setForm((c) => ({ ...c, bannerUrl: "", bannerPublicId: "" }))}
                      className="text-[11px] font-medium text-secondary hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>

                {form.bannerUrl && (
                  <div className="aspect-[16/5] w-full overflow-hidden rounded-xl border border-border bg-muted">
                    <img src={form.bannerUrl} alt="Banner preview" className="h-full w-full object-cover" />
                  </div>
                )}

                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingField !== null}
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    void handleCategoryImageUpload("banner", file);
                    event.currentTarget.value = "";
                  }}
                  className="block w-full text-xs text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-primary/15 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary hover:file:bg-primary/25"
                />

                <input
                  id="category-banner"
                  type="url"
                  value={form.bannerUrl}
                  onChange={(event) => setForm((c) => ({ ...c, bannerUrl: event.target.value, bannerPublicId: "" }))}
                  placeholder="Or paste HTTPS banner URL (optional)"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="category-parent" className="mb-1.5 block text-sm font-medium text-foreground">
                    Parent category
                  </label>
                  <select
                    id="category-parent"
                    value={form.parentId}
                    onChange={(event) => updateField("parentId", event.target.value)}
                    className={inputClass}
                  >
                    <option value="">No parent (Main category)</option>
                    {categories
                      .filter((category) => category._id !== editing?._id)
                      .map((category) => (
                        <option key={category._id} value={category._id}>
                          {category.name}{category.isActive ? "" : " (Inactive)"}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="category-sort" className="mb-1.5 block text-sm font-medium text-foreground">
                    Sort order
                  </label>
                  <input
                    id="category-sort"
                    type="number"
                    min="0"
                    step="1"
                    value={form.sortOrder}
                    onChange={(event) => updateField("sortOrder", event.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="category-size-type" className="mb-1.5 block text-sm font-medium text-foreground">
                    Product size system
                  </label>
                  <select
                    id="category-size-type"
                    value={form.sizeType}
                    onChange={(event) => {
                      const sizeType = event.target.value as CategoryForm["sizeType"];
                      updateField("sizeType", sizeType);
                      updateField(
                        "sizes",
                        sizeType === "CLOTHING"
                          ? "XS, S, M, L, XL, XXL, XXXL"
                          : sizeType === "FOOTWEAR"
                            ? "36, 37, 38, 39, 40, 41, 42, 43, 44, 45"
                            : "",
                      );
                    }}
                    className={inputClass}
                  >
                    <option value="NONE">No size variants</option>
                    <option value="CLOTHING">Clothing sizes</option>
                    <option value="FOOTWEAR">Footwear sizes</option>
                  </select>
                </div>

                {form.sizeType !== "NONE" && (
                  <div>
                    <label htmlFor="category-sizes" className="mb-1.5 block text-sm font-medium text-foreground">
                      Available sizes
                    </label>
                    <input
                      id="category-sizes"
                      type="text"
                      value={form.sizes}
                      onChange={(event) => updateField("sizes", event.target.value)}
                      placeholder="XS, S, M, L, XL"
                      className={inputClass}
                    />
                    <p className="mt-1 text-xs text-muted-foreground">
                      Separate sizes with commas. These options will be available when creating products in this category.
                    </p>
                  </div>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border p-3">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(event) => updateField("isActive", event.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  <span>
                    <span className="block text-xs font-semibold text-foreground">Active</span>
                    <span className="block text-[11px] text-muted-foreground">Visible in store</span>
                  </span>
                </label>

                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border p-3">
                  <input
                    type="checkbox"
                    checked={form.showInCollection}
                    onChange={(event) => updateField("showInCollection", event.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  <span>
                    <span className="block text-xs font-semibold text-foreground">Our Collection</span>
                    <span className="block text-[11px] text-muted-foreground">Show in collection grid</span>
                  </span>
                </label>

                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border p-3">
                  <input
                    type="checkbox"
                    checked={form.showOnHome}
                    onChange={(event) => updateField("showOnHome", event.target.checked)}
                    className="h-4 w-4 accent-secondary"
                  />
                  <span>
                    <span className="block text-xs font-semibold text-foreground">Home Section</span>
                    <span className="block text-[11px] text-muted-foreground">Show banner + row</span>
                  </span>
                </label>
              </div>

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
                  {saving ? "Saving..." : editing ? "Save changes" : "Create category"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}



