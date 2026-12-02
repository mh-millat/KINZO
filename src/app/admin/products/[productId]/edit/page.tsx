"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Save, Upload, Trash2, Star, ArrowUp, ArrowDown } from "lucide-react";
import { showConfirm, showError, showSuccess } from "@/lib/sweetalert";

type Category = { _id: string; name: string };
type Brand = { _id: string; name: string };

type ProductImage = {
  _id: string;
  imageUrl: string;
  publicId?: string | null;
  uploadedBy?: string | null;
  altText?: string | null;
  isPrimary: boolean;
  sortOrder: number;
  variantId: string | null;
};

type EditableProductImage = {
  key: string;
  id?: string;
  imageUrl: string;
  publicId?: string | null;
  altText: string | null;
  isPrimary: boolean;
  sortOrder: number;
  source: "existing" | "url" | "file";
  file?: File;
};

type ProductDetails = {
  _id: string;
  name: string;
  slug: string;
  description: string;
  shortDescription: string | null;
  categoryId: string;
  brandId: string | null;
  basePriceMinor: number;
  comparePriceMinor: number | null;
  currency: string;
  status: "DRAFT" | "PUBLISHED";
  isFeatured: boolean;
  isTopSelling: boolean;
  isNewArrival: boolean;
  isFlashSale?: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  images: ProductImage[];
  variants: unknown[];
  inventory: unknown[];
};

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary";

const textareaClass =
  "mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary";

export default function EditProductPage() {
  const params = useParams<{ productId: string }>();
  const productId = params.productId;
  const router = useRouter();

  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [product, setProduct] = useState<ProductDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [images, setImages] = useState<EditableProductImage[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [imageError, setImageError] = useState("");
  const [uploadingImages, setUploadingImages] = useState(false);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [description, setDescription] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [brandId, setBrandId] = useState("");
  const [price, setPrice] = useState("");
  const [comparePrice, setComparePrice] = useState("");
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED">("DRAFT");
  const [isFeatured, setIsFeatured] = useState(false);
  const [isTopSelling, setIsTopSelling] = useState(false);
  const [isNewArrival, setIsNewArrival] = useState(false);
  const [isFlashSale, setIsFlashSale] = useState(false);
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");

  const generatedSlug = useMemo(
    () =>
      name
        .normalize("NFKD")
        .toLowerCase()
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 220),
    [name],
  );

  useEffect(() => {
    if (!slugEdited) setSlug(generatedSlug);
  }, [generatedSlug, slugEdited]);

  useEffect(() => {
    let active = true;

    async function loadProduct() {
      setLoading(true);
      setError("");

      try {
        const [productResponse, categoryResponse, brandResponse] =
          await Promise.all([
            fetch(`/api/admin/products/${encodeURIComponent(productId)}`, { cache: "no-store" }),
            fetch("/api/admin/categories", { cache: "no-store" }),
            fetch("/api/admin/brands", { cache: "no-store" }),
          ]);

        const [productResult, categoryResult, brandResult] = await Promise.all([
          productResponse.json().catch(() => null) as Promise<ApiResponse<ProductDetails> | null>,
          categoryResponse.json().catch(() => null) as Promise<ApiResponse<Category[]> | null>,
          brandResponse.json().catch(() => null) as Promise<ApiResponse<Brand[]> | null>,
        ]);

        if (!productResponse.ok || !productResult?.success || !productResult.data) {
          throw new Error(productResult?.message || "Unable to load this product.");
        }
        if (!categoryResponse.ok || !categoryResult?.success) {
          throw new Error("Unable to load categories.");
        }
        if (!brandResponse.ok || !brandResult?.success) {
          throw new Error("Unable to load brands.");
        }

        if (!active) return;

        const item = productResult.data;
        setProduct(item);
        setImages(
          (item.images ?? [])
            .filter((image) => image.variantId === null)
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((image) => ({
              key: image._id,
              id: image._id,
              imageUrl: image.imageUrl,
              publicId: image.publicId ?? null,
              altText: image.altText ?? null,
              isPrimary: image.isPrimary,
              sortOrder: image.sortOrder,
              source: "existing" as const,
            })),
        );
        setCategories(Array.isArray(categoryResult.data) ? categoryResult.data : []);
        setBrands(Array.isArray(brandResult.data) ? brandResult.data : []);
        setName(item.name ?? "");
        setSlug(item.slug ?? "");
        setDescription(item.description ?? "");
        setShortDescription(item.shortDescription ?? "");
        setCategoryId(item.categoryId ?? "");
        setBrandId(item.brandId ?? "");
        setPrice((item.basePriceMinor / 100).toFixed(2));
        setComparePrice(
          item.comparePriceMinor == null ? "" : (item.comparePriceMinor / 100).toFixed(2),
        );
        setStatus(item.status);
        setIsFeatured(Boolean(item.isFeatured));
        setIsTopSelling(Boolean(item.isTopSelling));
        setIsNewArrival(Boolean(item.isNewArrival));
        setIsFlashSale(Boolean(item.isFlashSale));
        setSeoTitle(item.seoTitle ?? "");
        setSeoDescription(item.seoDescription ?? "");
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error ? loadError.message : "Unable to load product.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    if (productId) void loadProduct();

    return () => {
      active = false;
    };
  }, [productId]);

  function toMinorUnits(value: string): number | null {
    if (!/^\d+(?:\.\d{1,2})?$/.test(value.trim())) return null;
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount < 0) return null;
    const minor = Math.round(amount * 100);
    return Number.isSafeInteger(minor) && minor <= 2_147_483_647 ? minor : null;
  }

  function addImageUrl() {
    const value = imageUrlInput.trim();

    try {
      const url = new URL(value);
      if (
        url.protocol !== "https:" ||
        !["i.ibb.co", "i.ibb.co.com"].includes(url.hostname) ||
        url.username ||
        url.password ||
        url.port ||
        url.hash ||
        !/\\.(?:jpe?g|png|webp)$/i.test(url.pathname)
      ) {
        throw new Error();
      }
    } catch {
      setImageError("Enter a valid HTTPS ImgBB direct image URL (i.ibb.co).");
      return;
    }

    if (images.length >= 20) {
      setImageError("A product can have a maximum of 20 images.");
      return;
    }
    if (images.some((image) => image.imageUrl === value)) {
      setImageError("This image has already been added.");
      return;
    }

    setImages((current) => [
      ...current,
      {
        key: crypto.randomUUID(),
        imageUrl: value,
        altText: null,
        isPrimary: current.length === 0,
        sortOrder: current.length,
        source: "url",
      },
    ]);
    setImageUrlInput("");
    setImageError("");
  }

  function addImageFiles(files: FileList | null) {
    if (!files?.length) return;

    const selected = Array.from(files);
    const currentFileCount = images.filter((image) => image.source === "file").length;

    if (images.length + selected.length > 20) {
      setImageError("A product can have a maximum of 20 images.");
      return;
    }
    if (currentFileCount + selected.length > 10) {
      setImageError("You can upload up to 10 Cloudinary images per save.");
      return;
    }
    if (selected.some((file) =>
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    )) {
      setImageError("Use JPG, PNG or WebP images up to 5 MB each.");
      return;
    }

    setImages((current) => [
      ...current,
      ...selected.map((file) => ({
        key: crypto.randomUUID(),
        imageUrl: URL.createObjectURL(file),
        altText: file.name,
        isPrimary: current.length === 0,
        sortOrder: current.length,
        source: "file" as const,
        file,
      })),
    ]);
    setImageError("");
  }

  async function removeImage(key: string) {
    const image = images.find((item) => item.key === key);
    if (!image) return;

    const confirmed = await showConfirm({
      title: "Remove this image?",
      text: "The image will be removed from this product when you save changes.",
      confirmButtonText: "Remove image",
      cancelButtonText: "Keep image",
      icon: "warning",
    });
    if (!confirmed) return;

    setImages((current) => {
      const next = current.filter((item) => item.key !== key);
      if (image.source === "file") URL.revokeObjectURL(image.imageUrl);
      if (image.isPrimary && next.length > 0) {
        next[0] = { ...next[0], isPrimary: true };
      }
      return next.map((item, index) => ({ ...item, sortOrder: index }));
    });
  }

  function setPrimaryImage(key: string) {
    setImages((current) =>
      current.map((image) => ({
        ...image,
        isPrimary: image.key === key,
      })),
    );
  }

  function moveImage(key: string, direction: -1 | 1) {
    setImages((current) => {
      const from = current.findIndex((image) => image.key === key);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= current.length) return current;

      const next = [...current];
      [next[from], next[to]] = [next[to], next[from]];
      return next.map((image, index) => ({ ...image, sortOrder: index }));
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!product) return;
    if (!categoryId) {
      setError("Please select a category.");
      return;
    }

    const basePriceMinor = toMinorUnits(price);
    const comparePriceMinor = comparePrice.trim() ? toMinorUnits(comparePrice) : null;

    if (basePriceMinor === null) {
      setError("Enter a valid product price.");
      return;
    }
    if (comparePrice.trim() && comparePriceMinor === null) {
      setError("Enter a valid compare price.");
      return;
    }
    if (comparePriceMinor !== null && comparePriceMinor <= basePriceMinor) {
      setError("Compare price must be greater than the selling price.");
      return;
    }
    if (images.length > 0 && images.filter((image) => image.isPrimary).length !== 1) {
      setImageError("Please select exactly one primary image.");
      return;
    }

    const uploadedImages: { publicId: string }[] = [];
    let patchAttempted = false;
    let patchResponseReceived = false;
    let patchConfirmedFailure = false;

    async function cleanupUploadedImages() {
      for (const image of uploadedImages) {
        try {
          await fetch("/api/admin/uploads/images", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ publicId: image.publicId }),
          });
        } catch {
          // Best-effort cleanup; server verifies ownership.
        }
      }
    }

    setSaving(true);
    setUploadingImages(images.some((image) => image.source === "file"));
    try {
      const imagePayload = [];

      for (let index = 0; index < images.length; index += 1) {
        const image = images[index];

        if (image.source === "existing" && image.id) {
          imagePayload.push({
            id: image.id,
            altText: image.altText,
            sortOrder: index,
            isPrimary: image.isPrimary,
          });
          continue;
        }

        if (image.source === "url") {
          imagePayload.push({
            imageUrl: image.imageUrl,
            altText: image.altText,
            sortOrder: index,
            isPrimary: image.isPrimary,
          });
          continue;
        }

        if (!image.file) throw new Error("Selected image file is missing.");

        const formData = new FormData();
        formData.append("file", image.file);
        const uploadResponse = await fetch("/api/admin/uploads/images", {
          method: "POST",
          body: formData,
        });
        const uploadResult = await uploadResponse.json().catch(() => null);

        if (
          !uploadResponse.ok ||
          !uploadResult?.success ||
          !uploadResult?.data?.imageUrl ||
          !uploadResult?.data?.publicId
        ) {
          throw new Error(uploadResult?.message || "An image could not be uploaded.");
        }

        uploadedImages.push({ publicId: uploadResult.data.publicId });
        imagePayload.push({
          imageUrl: uploadResult.data.imageUrl,
          publicId: uploadResult.data.publicId,
          altText: image.altText,
          sortOrder: index,
          isPrimary: image.isPrimary,
        });
      }

      setUploadingImages(false);
      patchAttempted = true;

      const response = await fetch(`/api/admin/products/${encodeURIComponent(productId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim(),
          description: description.trim(),
          shortDescription: shortDescription.trim() || null,
          categoryId,
          brandId: brandId || null,
          basePriceMinor,
          comparePriceMinor,
          status,
          isFeatured,
          isTopSelling,
          isNewArrival,
          isFlashSale,
          seoTitle: seoTitle.trim() || null,
          seoDescription: seoDescription.trim() || null,
          images: imagePayload,
        }),
      });

      patchResponseReceived = true;
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        patchConfirmedFailure = true;
        throw new Error(result?.message || "Unable to update product.");
      }

      await showSuccess({ title: "Product updated!", text: "Your product has been updated successfully." });
      router.push("/admin/products");
    } catch (saveError) {
      if (!patchAttempted || (patchResponseReceived && patchConfirmedFailure)) {
        await cleanupUploadedImages();
      }
      const message = saveError instanceof Error ? saveError.message : "Unable to update product.";
      setError(message);
      await showError({ title: "Product could not be updated", text: message });
    } finally {
      setSaving(false);
      setUploadingImages(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-56 rounded-lg bg-muted" />
          <div className="h-48 rounded-2xl bg-muted" />
          <div className="h-48 rounded-2xl bg-muted" />
        </div>
      </div>
    );
  }

  if (error && !product) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <Link href="/admin/products" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to products
        </Link>
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6">
          <p className="font-medium text-destructive">{error}</p>
          <button type="button" onClick={() => router.refresh()} className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!product) return null;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/admin/products" className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back to products
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">Edit product</h1>
          <p className="mt-1 text-sm text-muted-foreground">Update product information and storefront visibility.</p>
        </div>
        <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
          ID: {product._id}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}
        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Basic information</h2>
          <p className="mt-1 text-sm text-muted-foreground">Product name and descriptions shown to customers.</p>

          <div className="mt-5 grid gap-5">
            <label className="block text-sm font-medium">
              Product name *
              <input required minLength={2} maxLength={200} value={name} onChange={(event) => setName(event.target.value)} className={inputClass} placeholder="Enter product name" />
            </label>

            <label className="block text-sm font-medium">
              URL slug *
              <input required minLength={2} maxLength={220} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={slug} onChange={(event) => { setSlugEdited(true); setSlug(event.target.value); }} className={inputClass} placeholder="product-url-slug" />
              <span className="mt-1 block text-xs font-normal text-muted-foreground">Used in the product URL. Only lowercase letters, numbers and hyphens.</span>
            </label>

            <label className="block text-sm font-medium">
              Short description
              <textarea maxLength={500} rows={2} value={shortDescription} onChange={(event) => setShortDescription(event.target.value)} className={textareaClass} placeholder="A brief summary of the product" />
            </label>

            <label className="block text-sm font-medium">
              Full description *
              <textarea required minLength={1} maxLength={10000} rows={6} value={description} onChange={(event) => setDescription(event.target.value)} className={textareaClass} placeholder="Describe the product in detail" />
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Category and brand</h2>
          <p className="mt-1 text-sm text-muted-foreground">Organize this product in your store.</p>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <label className="block text-sm font-medium">
              Category *
              <select required value={categoryId} onChange={(event) => setCategoryId(event.target.value)} className={inputClass}>
                <option value="">Select category</option>
                {categories.map((category) => (
                  <option key={category._id} value={category._id}>{category.name}</option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-medium">
              Brand
              <select value={brandId} onChange={(event) => setBrandId(event.target.value)} className={inputClass}>
                <option value="">No brand</option>
                {brands.map((brand) => (
                  <option key={brand._id} value={brand._id}>{brand.name}</option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Pricing</h2>
          <p className="mt-1 text-sm text-muted-foreground">Update the selling price and optional compare price.</p>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <label className="block text-sm font-medium">
              Selling price (BDT) *
              <input required type="number" min="0" max="21474836.47" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} className={inputClass} placeholder="0.00" />
            </label>

            <label className="block text-sm font-medium">
              Compare price (BDT)
              <input type="number" min="0" max="21474836.47" step="0.01" value={comparePrice} onChange={(event) => setComparePrice(event.target.value)} className={inputClass} placeholder="Optional" />
              <span className="mt-1 block text-xs font-normal text-muted-foreground">Must be higher than the selling price.</span>
            </label>
          </div>
          <p className="mt-4 rounded-xl bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
            Stock quantities are managed separately in Inventory Management to protect order reservations and stock history.
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Product images</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Add ImgBB direct links or upload images to Cloudinary. Up to 20 images per product.
              </p>
            </div>
            <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
              {images.length}/20 images
            </span>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto]">
            <input
              type="url"
              value={imageUrlInput}
              onChange={(event) => setImageUrlInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addImageUrl();
                }
              }}
              placeholder="https://i.ibb.co/.../image.jpg"
              className={inputClass}
              aria-label="ImgBB direct image URL"
            />
            <button
              type="button"
              onClick={addImageUrl}
              disabled={saving || !imageUrlInput.trim() || images.length >= 20}
              className="h-11 rounded-xl border border-border px-4 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-50"
            >
              Add URL
            </button>
          </div>

          <div className="mt-3">
            <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-border px-4 text-sm font-medium transition-colors hover:bg-muted has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
              <Upload className="h-4 w-4" />
              {uploadingImages ? "Uploading images..." : "Choose image files"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={saving || images.length >= 20 || images.filter((image) => image.source === "file").length >= 10}
                onChange={(event) => {
                  addImageFiles(event.target.files);
                  event.currentTarget.value = "";
                }}
                className="sr-only"
              />
            </label>
            <p className="mt-2 text-xs text-muted-foreground">
              JPG, PNG or WebP ? Max 5 MB each ? Up to 10 Cloudinary uploads per save (rate limit applies).
              ImgBB links do not use Cloudinary upload quota.
            </p>
          </div>

          {imageError && (
            <p role="alert" className="mt-3 rounded-lg bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {imageError}
            </p>
          )}

          {images.length > 0 ? (
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {images.map((image, index) => (
                <div key={image.key} className="overflow-hidden rounded-xl border border-border">
                  <div className="aspect-square bg-muted">
                    <img
                      src={image.imageUrl}
                      alt={image.altText || product.name}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  </div>
                  <div className="space-y-2 p-2">
                    <div className="flex min-h-7 items-center justify-between gap-1">
                      <span className="truncate text-xs text-muted-foreground">
                        {image.source === "existing" ? "Saved image" : image.source === "url" ? "ImgBB link" : "New upload"}
                      </span>
                      {image.isPrimary && (
                        <span className="shrink-0 rounded-full bg-primary/10 px-2 py-1 text-[10px] font-medium text-primary">
                          Primary
                        </span>
                      )}
                    </div>
                    {!image.isPrimary && (
                      <button
                        type="button"
                        onClick={() => setPrimaryImage(image.key)}
                        disabled={saving}
                        className="flex h-9 w-full items-center justify-center gap-1 rounded-lg border border-border text-xs font-medium hover:bg-muted disabled:opacity-50"
                      >
                        <Star className="h-3.5 w-3.5" /> Set primary
                      </button>
                    )}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveImage(image.key, -1)}
                        disabled={saving || index === 0}
                        aria-label="Move image up"
                        className="flex h-9 flex-1 items-center justify-center rounded-lg border border-border hover:bg-muted disabled:opacity-40"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveImage(image.key, 1)}
                        disabled={saving || index === images.length - 1}
                        aria-label="Move image down"
                        className="flex h-9 flex-1 items-center justify-center rounded-lg border border-border hover:bg-muted disabled:opacity-40"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeImage(image.key)}
                        disabled={saving}
                        aria-label="Remove image"
                        className="flex h-9 flex-1 items-center justify-center rounded-lg border border-destructive/30 text-destructive hover:bg-destructive/5 disabled:opacity-40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-5 rounded-xl bg-muted/50 px-4 py-6 text-center text-sm text-muted-foreground">
              No product images. You can save the product without images.
            </p>
          )}
        </section>
        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Store visibility</h2>
          <p className="mt-1 text-sm text-muted-foreground">Control how this product appears in your storefront.</p>

          <div className="mt-5">
            <label className="block text-sm font-medium">
              Product status
              <select value={status} onChange={(event) => setStatus(event.target.value as "DRAFT" | "PUBLISHED")} className={inputClass}>
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Published</option>
              </select>
            </label>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-3">
              <input type="checkbox" checked={isFeatured} onChange={(event) => setIsFeatured(event.target.checked)} className="mt-1 h-4 w-4 accent-primary" />
              <span><span className="block text-sm font-medium">Featured</span><span className="text-xs text-muted-foreground">Highlight this product</span></span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-3">
              <input type="checkbox" checked={isTopSelling} onChange={(event) => setIsTopSelling(event.target.checked)} className="mt-1 h-4 w-4 accent-primary" />
              <span><span className="block text-sm font-medium">Top Selling</span><span className="text-xs text-muted-foreground">Show as a top seller</span></span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-3">
              <input type="checkbox" checked={isNewArrival} onChange={(event) => setIsNewArrival(event.target.checked)} className="mt-1 h-4 w-4 accent-primary" />
              <span><span className="block text-sm font-medium">New Arrival</span><span className="text-xs text-muted-foreground">Mark as newly added</span></span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-secondary/30 bg-secondary/5 p-3">
              <input type="checkbox" checked={isFlashSale} onChange={(event) => setIsFlashSale(event.target.checked)} className="mt-1 h-4 w-4 accent-secondary" />
              <span><span className="block text-sm font-medium text-secondary">Flash Sale</span><span className="text-xs text-muted-foreground">Include in Flash Sale</span></span>
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <h2 className="text-lg font-semibold">SEO settings</h2>
          <p className="mt-1 text-sm text-muted-foreground">Optional metadata to help search engines understand this product.</p>

          <div className="mt-5 grid gap-5">
            <label className="block text-sm font-medium">
              SEO title
              <input maxLength={200} value={seoTitle} onChange={(event) => setSeoTitle(event.target.value)} className={inputClass} placeholder="Search engine title" />
            </label>

            <label className="block text-sm font-medium">
              SEO description
              <textarea maxLength={500} rows={3} value={seoDescription} onChange={(event) => setSeoDescription(event.target.value)} className={textareaClass} placeholder="Short description for search engines" />
            </label>
          </div>
        </section>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60">
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}









