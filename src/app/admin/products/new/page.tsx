"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ImagePlus, Save, X } from "lucide-react";
import { showError, showSuccess } from "@/lib/sweetalert";

type Category = {
  _id: string;
  name: string;
  sizeType?: "NONE" | "CLOTHING" | "FOOTWEAR";
  sizes?: string[];
};

type Brand = {
  _id: string;
  name: string;
};

type SelectedImage = {
  file?: File;
  previewUrl: string;
  imageUrl?: string;
  publicId?: string;
  source: "file" | "url";
  isPrimary: boolean;
};

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export default function NewProductPage() {
  const router = useRouter();

  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [description, setDescription] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [sizeStocks, setSizeStocks] = useState<Record<string, string>>({});
  const [brandId, setBrandId] = useState("");
  const [price, setPrice] = useState("");
  const [comparePrice, setComparePrice] = useState("");
  const [availableQty, setAvailableQty] = useState("0");
  const [lowStockAlertAt, setLowStockAlertAt] = useState("5");
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED">("DRAFT");
  const [isFeatured, setIsFeatured] = useState(false);
  const [isTopSelling, setIsTopSelling] = useState(false);
  const [isNewArrival, setIsNewArrival] = useState(false);
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [images, setImages] = useState<SelectedImage[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const imagesRef = useRef<SelectedImage[]>([]);
  const selectedCategory = categories.find((category) => category._id === categoryId);
  const hasSizeVariants = Boolean(
    selectedCategory && selectedCategory.sizeType && selectedCategory.sizeType !== "NONE",
  );

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  useEffect(() => {
    return () => {
      imagesRef.current.forEach((image) => {
        if (image.previewUrl.startsWith("blob:")) URL.revokeObjectURL(image.previewUrl);
      });
    };
  }, []);
  const [uploadingImages, setUploadingImages] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadOptions() {
      setLoadingOptions(true);
      setError("");

      try {
        const [categoryResponse, brandResponse] = await Promise.all([
          fetch("/api/admin/categories", { cache: "no-store" }),
          fetch("/api/admin/brands", { cache: "no-store" }),
        ]);

        const categoryResult =
          (await categoryResponse.json()) as ApiResponse<Category[]>;
        const brandResult =
          (await brandResponse.json()) as ApiResponse<Brand[]>;

        if (!categoryResponse.ok || !categoryResult?.success) {
          throw new Error("Unable to load categories. Please try again.");
        }

        if (!brandResponse.ok || !brandResult?.success) {
          throw new Error("Unable to load brands. Please try again.");
        }

        if (active) {
          setCategories(Array.isArray(categoryResult.data) ? categoryResult.data : []);
          setBrands(brandResult.data);
        }
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load product options."
          );
        }
      } finally {
        if (active) setLoadingOptions(false);
      }
    }

    void loadOptions();

    return () => {
      active = false;
    };
  }, []);

  const generatedSlug = useMemo(
    () =>
      name
        .normalize("NFKD")
        .toLowerCase()
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 220),
    [name]
  );

  useEffect(() => {
    if (!slugEdited) setSlug(generatedSlug);
  }, [generatedSlug, slugEdited]);

  function handleImageSelection(event: React.ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.target.files ?? []);
    event.target.value = "";

    if (selectedFiles.length === 0) return;

    setError("");

    setImages((current) => {
      const remainingSlots = 20 - current.length;
      const remainingUploads = 10 - current.filter((image) => image.source === "file").length;

      if (remainingSlots <= 0) {
        setError("A product can have a maximum of 20 images.");
        return current;
      }

      const accepted: SelectedImage[] = [];
      const rejected: string[] = [];

      for (const file of selectedFiles) {
        if (accepted.length >= remainingSlots || accepted.length >= remainingUploads) {
          rejected.push("Only 10 file uploads are allowed per 10-minute period. Use an ImgBB URL for additional images.");
          break;
        }

        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
          rejected.push(`${file.name}: only JPEG, PNG, and WebP are allowed.`);
          continue;
        }

        if (file.size === 0 || file.size > 5 * 1024 * 1024) {
          rejected.push(`${file.name}: image must be no larger than 5 MB.`);
          continue;
        }

        accepted.push({
          file,
          previewUrl: URL.createObjectURL(file),
          source: "file",
          isPrimary: current.length === 0 && accepted.length === 0,
        });
      }

      if (rejected.length > 0) {
        setError(rejected.join(" "));
      }

      return [...current, ...accepted];
    });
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
        !/\.(jpe?g|png|webp)$/i.test(url.pathname)
      ) {
        throw new Error("Use a direct HTTPS image URL from i.ibb.co (JPG, PNG or WebP).");
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Invalid ImgBB image URL.");
      return;
    }

    setImages((current) => {
      if (current.length >= 20) {
        setError("A product can have a maximum of 20 images.");
        return current;
      }

      return [...current, {
        previewUrl: value,
        imageUrl: value,
        source: "url",
        isPrimary: current.length === 0,
      }];
    });
    setImageUrlInput("");
    setError("");
  }
  function removeImage(index: number) {
    setImages((current) => {
      const removed = current[index];
      if (removed?.previewUrl.startsWith("blob:")) URL.revokeObjectURL(removed.previewUrl);

      const next = current.filter((_, imageIndex) => imageIndex !== index);

      if (removed?.isPrimary && next.length > 0) {
        next[0] = { ...next[0], isPrimary: true };
      }

      return next;
    });
  }

  function setPrimaryImage(index: number) {
    setImages((current) =>
      current.map((image, imageIndex) => ({
        ...image,
        isPrimary: imageIndex === index,
      }))
    );
  }
  function toMinorUnits(value: string): number | null {
    if (!/^\d+(?:\.\d{1,2})?$/.test(value.trim())) return null;

    const amount = Number(value);

    if (!Number.isFinite(amount) || amount < 0) return null;

    const minor = Math.round(amount * 100);

    return Number.isSafeInteger(minor) && minor <= 2_147_483_647
      ? minor
      : null;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!categoryId) {
      setError("Please select a category.");
      return;
    }

    if (images.filter((image) => image.source === "file").length > 10) {
      setError(
        "For security, you can upload up to 10 files per 10-minute period. Use ImgBB URLs for additional images."
      );
      return;
    }

    const basePriceMinor = toMinorUnits(price);
    const comparePriceMinor = comparePrice
      ? toMinorUnits(comparePrice)
      : null;

    if (basePriceMinor === null) {
      setError("Enter a valid product price.");
      return;
    }

    if (comparePrice && comparePriceMinor === null) {
      setError("Enter a valid compare price.");
      return;
    }

    if (
      comparePriceMinor !== null &&
      comparePriceMinor <= basePriceMinor
    ) {
      setError("Compare price must be greater than the selling price.");
      return;
    }

    const stock = Number(availableQty);
    const lowStock = Number(lowStockAlertAt);
    const selectedSizes = Object.entries(sizeStocks).filter(([size]) =>
      (selectedCategory?.sizes ?? []).some((configuredSize) => configuredSize.toUpperCase() === size),
    );

    if (
      (!hasSizeVariants && (!Number.isSafeInteger(stock) || stock < 0)) ||
      !Number.isSafeInteger(lowStock) ||
      lowStock < 0
    ) {
      setError("Enter valid stock quantities.");
      return;
    }

    if (hasSizeVariants) {
      if (selectedSizes.length === 0) {
        setError("Select at least one product size.");
        return;
      }
      if (selectedSizes.some(([, quantity]) =>
        !Number.isSafeInteger(Number(quantity)) || Number(quantity) < 0
      )) {
        setError("Enter a valid stock quantity for every selected size.");
        return;
      }
    }

    const variantsPayload = hasSizeVariants
      ? selectedSizes.map(([size, quantity]) => {
          const skuBase = (slug || name).trim().toUpperCase()
            .replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "");
          return {
            sku: `${skuBase}-${size}`,
            variantName: size,
            attributes: { size },
            priceMinor: basePriceMinor,
            comparePriceMinor,
            isActive: true,
            availableQty: Number(quantity),
          };
        })
      : [];
const uploadedImages: {
      imageUrl: string;
      publicId: string;
    }[] = [];

    let productRequestSent = false;
    let productResponseReceived = false;
    let productConfirmedFailure = false;

    async function cleanupUploadedImages() {
      for (const uploadedImage of uploadedImages) {
        try {
          await fetch("/api/admin/uploads/images", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              publicId: uploadedImage.publicId,
            }),
          });
        } catch {
          // Cleanup is best-effort; ownership is verified by the server.
        }
      }
    }

    setSaving(true);
    setUploadingImages(images.some((image) => image.source === "file"));

    try {
      const productImages = [];

      for (let index = 0; index < images.length; index += 1) {
        const selectedImage = images[index];
        if (selectedImage.source === "url") {
          productImages.push({ imageUrl: selectedImage.imageUrl, altText: null, sortOrder: index, isPrimary: selectedImage.isPrimary });
          continue;
        }
        if (!selectedImage.file) throw new Error("Selected image file is missing.");
        const formData = new FormData();
        formData.append("file", selectedImage.file);

        const uploadResponse = await fetch("/api/admin/uploads/images", {
          method: "POST",
          body: formData,
        });

        const uploadResult = (await uploadResponse.json()) as ApiResponse<{
          imageUrl: string;
          publicId: string;
        }>;

        if (
          !uploadResponse.ok ||
          !uploadResult?.success ||
          !uploadResult?.data?.imageUrl ||
          !uploadResult?.data?.publicId
        ) {
          throw new Error(
            uploadResult?.message || "An image could not be uploaded. Please try again."
          );
        }

        uploadedImages.push({
          imageUrl: uploadResult.data.imageUrl,
          publicId: uploadResult.data.publicId,
        });

        productImages.push({
          imageUrl: uploadResult.data.imageUrl,
          publicId: uploadResult.data.publicId,
          altText: selectedImage.file.name,
          sortOrder: index,
          isPrimary: selectedImage.isPrimary,
        });
      }

      setUploadingImages(false);
      productRequestSent = true;
      const response = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          slug,
          description,
          shortDescription: shortDescription || null,
          categoryId,
          brandId: brandId || null,
          basePriceMinor,
          comparePriceMinor,
          currency: "BDT",
          status,
          isFeatured,
          isTopSelling,
          isNewArrival,
          seoTitle: seoTitle || null,
          seoDescription: seoDescription || null,
          images: productImages,
          variants: variantsPayload,
          availableQty: hasSizeVariants ? 0 : stock,
          lowStockAlertAt: lowStock,
        }),
      });

      productResponseReceived = true;
      productConfirmedFailure = !response.ok;

      const result = (await response.json()) as ApiResponse<unknown>;

      if (!response.ok || !result?.success) {
        productConfirmedFailure = true;
        throw new Error(result?.message || "Unable to create product. Please try again.");
      }

      await showSuccess({ title: "Product created!", text: "Your product has been added successfully." });
      router.push("/admin/products");
      router.refresh();
    } catch (submitError) {
      if (
        uploadedImages.length > 0 &&
        (!productRequestSent ||
          (productResponseReceived && productConfirmedFailure))
      ) {
        await cleanupUploadedImages();
      }

      await showError({
        title: "Product could not be created",
        text: submitError instanceof Error && submitError.message.length <= 250 ? submitError.message : "Something went wrong. Please try again.",
      });
    } finally {
      setSaving(false);
      setUploadingImages(false);
    }
  }
  const inputClass =
    "mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary";

  const textareaClass =
    "mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary";

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft size={16} />
            Back to products
          </Link>
          <h1 className="mt-3 text-2xl font-bold tracking-tight">
            Add new product
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Add product details to your KINZO store.
          </p>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-600">
          {error}
        </div>
      )}

      {loadingOptions ? (
        <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Loading categories and brands...
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 className="font-semibold">Basic information</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Product name and descriptions.
            </p>

            <div className="mt-5 grid gap-5">
              <label className="block text-sm font-medium">
                Product name *
                <input
                  className={inputClass}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  minLength={2}
                  maxLength={200}
                  required
                  placeholder="e.g. Premium Cotton T-Shirt"
                />
              </label>

              <label className="block text-sm font-medium">
                Product slug *
                <input
                  className={inputClass}
                  value={slug}
                  onChange={(event) => {
                    setSlugEdited(true);
                    setSlug(event.target.value.toLowerCase());
                  }}
                  minLength={2}
                  maxLength={220}
                  pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                  required
                  placeholder="premium-cotton-t-shirt"
                />
                <span className="mt-1 block text-xs font-normal text-muted-foreground">
                  Generated from the product name. You can edit it.
                </span>
              </label>

              <label className="block text-sm font-medium">
                Short description
                <textarea
                  className={textareaClass}
                  value={shortDescription}
                  onChange={(event) => setShortDescription(event.target.value)}
                  maxLength={500}
                  rows={2}
                  placeholder="A brief product summary..."
                />
              </label>

              <label className="block text-sm font-medium">
                Full description *
                <textarea
                  className={textareaClass}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  minLength={1}
                  maxLength={10000}
                  rows={6}
                  required
                  placeholder="Describe the product, its features and details..."
                />
              </label>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 className="font-semibold">Category and brand</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose an active category and, optionally, a brand.
            </p>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <label className="block text-sm font-medium">
                Category *
                <select
                  className={inputClass}
                  value={categoryId}
                  onChange={(event) => {
                    setCategoryId(event.target.value);
                    setSizeStocks({});
                  }}
                  required
                >
                  <option value="">Select category</option>
                  {categories.map((category) => (
                    <option key={category._id} value={category._id}>
                      {category.name}
                    </option>
                  ))}
                </select>
                {categories.length === 0 && (
                  <span className="mt-1 block text-xs font-normal text-muted-foreground">
                    Create an active category before adding products.
                  </span>
                )}
              </label>

              <label className="block text-sm font-medium">
                Brand
                <select
                  className={inputClass}
                  value={brandId}
                  onChange={(event) => setBrandId(event.target.value)}
                >
                  <option value="">No brand</option>
                  {brands.map((brand) => (
                    <option key={brand._id} value={brand._id}>
                      {brand.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 className="font-semibold">Pricing and inventory</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              All prices are in Bangladeshi Taka (BDT).
            </p>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <label className="block text-sm font-medium">
                Selling price (Ã Â§Â³) *
                <input
                  className={inputClass}
                  type="number"
                  min="0"
                  max="21474836.47"
                  step="0.01"
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                  required
                  placeholder="0.00"
                />
              </label>

              <label className="block text-sm font-medium">
                Compare price (Ã Â§Â³)
                <input
                  className={inputClass}
                  type="number"
                  min="0"
                  max="21474836.47"
                  step="0.01"
                  value={comparePrice}
                  onChange={(event) => setComparePrice(event.target.value)}
                  placeholder="Optional"
                />
                <span className="mt-1 block text-xs font-normal text-muted-foreground">
                  Must be higher than the selling price.
                </span>
              </label>

              {hasSizeVariants ? (
                <div className="sm:col-span-2">
                  <h3 className="text-sm font-medium">Size variants and stock *</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Select the sizes sold for this product. Each selected size gets its own SKU and stock.
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {(selectedCategory?.sizes ?? []).map((rawSize) => {
                      const size = rawSize.toUpperCase();
                      const selected = Object.prototype.hasOwnProperty.call(sizeStocks, size);
                      return (
                        <div key={size} className="rounded-xl border border-border p-3">
                          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={(event) => {
                                setSizeStocks((current) => {
                                  const next = { ...current };
                                  if (event.target.checked) next[size] = "0";
                                  else delete next[size];
                                  return next;
                                });
                              }}
                              className="h-4 w-4 accent-primary"
                            />
                            Size {size}
                          </label>
                          {selected && (
                            <>
                              <p className="mt-2 break-all text-xs text-muted-foreground">
                                SKU: {(slug || name).trim().toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "")}-{size}
                              </p>
                              <label className="mt-2 block text-xs font-medium">
                                Available stock
                                <input
                                  className={`${inputClass} mt-1`}
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={sizeStocks[size]}
                                  onChange={(event) => setSizeStocks((current) => ({
                                    ...current,
                                    [size]: event.target.value,
                                  }))}
                                  required
                                />
                              </label>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <label className="block text-sm font-medium">
                  Available stock *
                  <input
                    className={inputClass}
                    type="number"
                    min="0"
                    step="1"
                    value={availableQty}
                    onChange={(event) => setAvailableQty(event.target.value)}
                    required
                  />
                </label>
              )}

              <label className="block text-sm font-medium">
                Low stock alert at
                <input
                  className={inputClass}
                  type="number"
                  min="0"
                  step="1"
                  value={lowStockAlertAt}
                  onChange={(event) => setLowStockAlertAt(event.target.value)}
                  required
                />
              </label>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold">Product images</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Up to 20 images total. File uploads: 10 per 10 minutes, max 5 MB each. You can also add ImgBB direct links.
                </p>
              </div>
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                disabled={images.length >= 20 || saving}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ImagePlus size={16} />
                Choose images
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <input value={imageUrlInput} onChange={(event) => setImageUrlInput(event.target.value)} placeholder="Paste ImgBB direct image URL (https://i.ibb.co/...)" className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary" disabled={saving || images.length >= 20} />
              <button type="button" onClick={addImageUrl} disabled={saving || !imageUrlInput.trim() || images.length >= 20} className="h-10 rounded-xl border border-border px-4 text-sm font-semibold hover:bg-muted disabled:opacity-50">Add URL</button>
            </div>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handleImageSelection}
              className="hidden"
              aria-label="Choose product images"
            />

            <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
              <span>{images.length} of 20 images selected</span>
              <span>First image is primary by default</span>
            </div>

            {images.length > 0 ? (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {images.map((image, index) => (
                  <div key={image.previewUrl} className="overflow-hidden rounded-xl border border-border bg-background">
                    <div className="relative aspect-square bg-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={image.previewUrl} alt={`Product image ${index + 1}`} className="h-full w-full object-cover" />
                      {image.isPrimary && (
                        <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-1 text-xs font-semibold text-primary-foreground">
                          Primary
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeImage(index)}
                        disabled={saving}
                        aria-label={`Remove image ${index + 1}`}
                        className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background/95 text-foreground shadow-sm transition-colors hover:bg-muted disabled:opacity-50"
                      >
                        <X size={15} />
                      </button>
                    </div>
                    <div className="p-2">
                      <button
                        type="button"
                        onClick={() => setPrimaryImage(index)}
                        disabled={image.isPrimary || saving}
                        className="w-full rounded-lg border border-border px-2 py-2 text-xs font-medium transition-colors hover:bg-muted disabled:cursor-default disabled:opacity-60"
                      >
                        {image.isPrimary ? "Primary image" : "Set as primary"}
                      </button>
                      <p className="mt-1 truncate text-center text-xs text-muted-foreground">{image.source === "url" ? "ImgBB image" : image.file?.name ?? "Uploaded image"}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="mt-4 flex min-h-36 w-full flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background px-4 py-6 text-center transition-colors hover:bg-muted"
              >
                <ImagePlus size={26} className="text-muted-foreground" />
                <span className="mt-2 text-sm font-medium">Select product images</span>
                <span className="mt-1 text-xs text-muted-foreground">JPEG, PNG or WebP Ã‚Â· Up to 5 MB each</span>
              </button>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 className="font-semibold">Store visibility</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Control where this product appears in your store.
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="flex items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(event) => setIsFeatured(event.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                Featured product
              </label>

              <label className="flex items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={isTopSelling}
                  onChange={(event) => setIsTopSelling(event.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                Top selling
              </label>

              <label className="flex items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={isNewArrival}
                  onChange={(event) => setIsNewArrival(event.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                New arrival
              </label>
            </div>

            <div className="mt-5 border-t border-border pt-5">
              <label className="block text-sm font-medium">
                Product status
                <select
                  className={inputClass}
                  value={status}
                  onChange={(event) =>
                    setStatus(event.target.value as "DRAFT" | "PUBLISHED")
                  }
                >
                  <option value="DRAFT">Save as draft</option>
                  <option value="PUBLISHED">Publish product</option>
                </select>
              </label>
              <p className="mt-2 text-xs text-muted-foreground">
                Draft products stay unpublished until you choose to publish them.
              </p>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 className="font-semibold">Search engine optimization</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Optional metadata for search engines.
            </p>

            <div className="mt-5 grid gap-5">
              <label className="block text-sm font-medium">
                SEO title
                <input
                  className={inputClass}
                  value={seoTitle}
                  onChange={(event) => setSeoTitle(event.target.value)}
                  maxLength={200}
                  placeholder="Search result title"
                />
              </label>

              <label className="block text-sm font-medium">
                SEO description
                <textarea
                  className={textareaClass}
                  value={seoDescription}
                  onChange={(event) => setSeoDescription(event.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder="Short description for search engines"
                />
              </label>
            </div>
          </section>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              href="/admin/products"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-border px-5 text-sm font-semibold transition-colors hover:bg-muted"
            >
              Cancel
            </Link>

            <button
              type="submit"
              disabled={saving || loadingOptions || categories.length === 0}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save size={16} />
              {saving ? (uploadingImages ? "Uploading images..." : "Creating product...") : "Create product"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}











