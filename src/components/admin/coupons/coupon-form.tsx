"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { showError, showSuccess } from "@/lib/sweetalert";
import ArrivalCards from "@/components/shared/arrival-cards";

type Scope = "GLOBAL" | "CATEGORY" | "PRODUCT";
type DiscountType = "PERCENTAGE" | "FIXED";

type Category = {
  _id: string;
  name: string;
  isActive: boolean;
};

type Product = {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  basePriceMinor: number;
  currency: string;
  imageUrl: string | null;
};

type Coupon = {
  _id: string;
  code: string;
  description?: string | null;
  scope: Scope;
  categoryId?: string | null;
  productIds?: string[];
  discountType: DiscountType;
  discountValue: number;
  minimumOrderMinor: number;
  maximumDiscountMinor?: number | null;
  usageLimit?: number | null;
  usedCount: number;
  perUserLimit: number;
  startsAt: string;
  expiresAt: string;
  isActive: boolean;
};

type FormState = {
  code: string;
  description: string;
  scope: Scope;
  categoryId: string;
  productIds: string[];
  discountType: DiscountType;
  discountValue: string;
  minimumOrder: string;
  maximumDiscount: string;
  usageLimit: string;
  perUserLimit: string;
  startsAt: string;
  expiresAt: string;
  isActive: boolean;
};

const inputClass =
  "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15";

const buttonClass =
  "inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";

const emptyForm: FormState = {
  code: "",
  description: "",
  scope: "GLOBAL",
  categoryId: "",
  productIds: [],
  discountType: "PERCENTAGE",
  discountValue: "10",
  minimumOrder: "0",
  maximumDiscount: "",
  usageLimit: "",
  perUserLimit: "1",
  startsAt: "",
  expiresAt: "",
  isActive: true,
};

function toLocalDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function parseMoney(value: string): number | null {
  const normalized = value.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;

  const [whole, fraction = ""] = normalized.split(".");
  const minor = Number(whole) * 100 + Number((fraction + "00").slice(0, 2));

  return Number.isSafeInteger(minor) ? minor : null;
}

function moneyInput(minor: number | null | undefined) {
  if (minor == null) return "";
  return (minor / 100).toFixed(2);
}

function toPositiveInteger(value: string, label: string): number | null {
  if (!/^[1-9]\d*$/.test(value)) {
    throw new Error(`${label} must be a positive whole number.`);
  }
  const number = Number(value);
  if (!Number.isSafeInteger(number)) {
    throw new Error(`${label} is too large.`);
  }
  return number;
}

function formatMoney(minor: number) {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 2,
  }).format(minor / 100);
}

function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="block min-w-0 space-y-1.5">
      <span className="block text-sm font-medium text-foreground">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

export default function CouponForm({
  couponId,
}: {
  couponId?: string;
}) {
  const router = useRouter();
  const editing = Boolean(couponId);

  const [form, setForm] = useState<FormState>(emptyForm);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProducts, setSelectedProducts] = useState<Product[]>([]);
  const [productSearch, setProductSearch] = useState("");
  const [productCategory, setProductCategory] = useState("");
  const [productPage, setProductPage] = useState(1);
  const [productTotalPages, setProductTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [productsLoading, setProductsLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [productError, setProductError] = useState("");

  const setValue = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const loadProducts = useCallback(async () => {
    setProductsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(productPage),
        limit: "20",
      });
      if (productSearch.trim()) params.set("search", productSearch.trim());
      if (productCategory) params.set("categoryId", productCategory);

      const response = await fetch(
        `/api/admin/coupons/products?${params.toString()}`,
        { cache: "no-store" }
      );
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load products.");
      }

      setProducts(result.data ?? []);
      setProductTotalPages(result.pagination?.totalPages ?? 0);
    } catch (error) {
      setProductError(error instanceof Error ? error.message : "Unable to load products.");
    } finally {
      setProductsLoading(false);
    }
  }, [productPage, productSearch, productCategory]);

  useEffect(() => {
    let cancelled = false;

    async function loadInitialData() {
      setLoading(true);
      setLoadError("");

      try {
        const requests: Promise<Response>[] = [
          fetch("/api/admin/categories?includeInactive=true", { cache: "no-store" }),
        ];

        if (couponId) {
          requests.push(
            fetch(`/api/admin/coupons/${encodeURIComponent(couponId)}`, {
              cache: "no-store",
            })
          );
        }

        const responses = await Promise.all(requests);
        const categoryResult = await responses[0].json();

        if (!responses[0].ok || !categoryResult.success) {
          throw new Error(categoryResult.message || "Unable to load categories.");
        }

        if (cancelled) return;
        setCategories(categoryResult.data ?? []);

        if (couponId) {
          const couponResponse = responses[1];
          const couponResult = await couponResponse.json();

          if (!couponResponse.ok || !couponResult.success) {
            throw new Error(couponResult.message || "Unable to load coupon.");
          }

          const coupon: Coupon = couponResult.data;
          if (cancelled) return;

          setForm({
            code: coupon.code ?? "",
            description: coupon.description ?? "",
            scope: coupon.scope,
            categoryId: coupon.categoryId ?? "",
            productIds: coupon.productIds ?? [],
            discountType: coupon.discountType,
            discountValue: String(coupon.discountValue),
            minimumOrder: moneyInput(coupon.minimumOrderMinor),
            maximumDiscount: moneyInput(coupon.maximumDiscountMinor),
            usageLimit: coupon.usageLimit == null ? "" : String(coupon.usageLimit),
            perUserLimit: String(coupon.perUserLimit),
            startsAt: toLocalDateTime(coupon.startsAt),
            expiresAt: toLocalDateTime(coupon.expiresAt),
            isActive: coupon.isActive,
          });
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : "Unable to load form data.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadInitialData();
    return () => {
      cancelled = true;
    };
  }, [couponId]);

  useEffect(() => {
    if (!loading && form.scope === "PRODUCT") {
      void loadProducts();
    }
  }, [loading, form.scope, loadProducts]);

  const selectedProductIds = useMemo(
    () => new Set(form.productIds),
    [form.productIds]
  );

  function toggleProduct(product: Product) {
    const exists = form.productIds.includes(product.id);
    if (!exists && form.productIds.length >= 500) {
      void showError({ title: "Selection limit", text: "You can select up to 500 products." });
      return;
    }

    setForm((current) => {
      if (current.productIds.includes(product.id)) {
        return {
          ...current,
          productIds: current.productIds.filter((id) => id !== product.id),
        };
      }
      return { ...current, productIds: [...current.productIds, product.id] };
    });

    setSelectedProducts((current) => {
      if (current.some((item) => item.id === product.id)) {
        return current.filter((item) => item.id !== product.id);
      }
      return [...current, product];
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    try {
      if (!form.code.trim()) throw new Error("Coupon code is required.");
      if (form.code.trim().length < 3 || form.code.trim().length > 50) {
        throw new Error("Coupon code must be between 3 and 50 characters.");
      }

      const discountValue = toPositiveInteger(form.discountValue, "Discount value");
      if (discountValue == null) throw new Error("Enter a valid discount value.");
      if (form.discountType === "PERCENTAGE" && discountValue > 100) {
        throw new Error("Percentage discount must be between 1 and 100.");
      }

      const minimumOrderMinor = parseMoney(form.minimumOrder);
      if (minimumOrderMinor == null) {
        throw new Error("Enter a valid minimum order amount (up to 2 decimal places).");
      }

      let maximumDiscountMinor: number | null = null;
      if (form.discountType === "PERCENTAGE" && form.maximumDiscount.trim()) {
        maximumDiscountMinor = parseMoney(form.maximumDiscount);
        if (maximumDiscountMinor == null || maximumDiscountMinor <= 0) {
          throw new Error("Maximum discount must be a valid amount greater than zero.");
        }
      }

      const usageLimit = form.usageLimit.trim()
        ? toPositiveInteger(form.usageLimit, "Total usage limit")
        : null;
      const perUserLimit = toPositiveInteger(form.perUserLimit, "Per-customer usage limit");

      if (form.scope === "CATEGORY" && !form.categoryId) {
        throw new Error("Please select a category.");
      }
      if (form.scope === "PRODUCT" && form.productIds.length === 0) {
        throw new Error("Please select at least one product.");
      }

      const startsAt = new Date(form.startsAt);
      const expiresAt = new Date(form.expiresAt);
      if (!form.startsAt || !form.expiresAt ||
          Number.isNaN(startsAt.getTime()) || Number.isNaN(expiresAt.getTime())) {
        throw new Error("Please provide valid start and expiry dates.");
      }
      if (expiresAt <= startsAt) {
        throw new Error("Expiry date must be after the start date.");
      }

      const payload = {
        code: form.code.trim().toUpperCase(),
        description: form.description.trim() || null,
        scope: form.scope,
        categoryId: form.scope === "CATEGORY" ? form.categoryId : null,
        productIds: form.scope === "PRODUCT" ? form.productIds : [],
        discountType: form.discountType,
        discountValue,
        minimumOrderMinor,
        maximumDiscountMinor,
        usageLimit,
        perUserLimit,
        startsAt: startsAt.toISOString(),
        expiresAt: expiresAt.toISOString(),
        isActive: form.isActive,
      };

      setSaving(true);
      const response = await fetch(
        editing
          ? `/api/admin/coupons/${encodeURIComponent(couponId!)}`
          : "/api/admin/coupons",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const result = await response.json();
      if (!response.ok || !result.success) {
        const validationMessage = result.errors?.fieldErrors
          ? Object.values(result.errors.fieldErrors).flat().find(Boolean)
          : null;
        throw new Error(
          validationMessage || result.message || "Unable to save coupon."
        );
      }

      await showSuccess({
        title: editing ? "Coupon updated" : "Coupon created",
        text: editing
          ? "Your coupon changes have been saved."
          : "Your new coupon is ready.",
      });
      router.push("/admin/coupons");
      router.refresh();
    } catch (error) {
      await showError({
        title: "Unable to save coupon",
        text: error instanceof Error ? error.message : "Please review the form and try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">

      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-2xl border border-destructive/30 bg-card p-6">
        <p className="text-sm text-destructive">{loadError}</p>
        <button
          type="button"
          onClick={() => router.refresh()}
          className={`${buttonClass} mt-4 bg-primary text-primary-foreground`}
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="mb-5">
          <h2 className="text-base font-semibold text-foreground">Basic information</h2>
          <p className="mt-1 text-sm text-muted-foreground">Set the coupon code and its availability.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Coupon code">
            <input
              className={inputClass}
              value={form.code}
              onChange={(event) => setValue("code", event.target.value.toUpperCase())}
              maxLength={50}
              minLength={3}
              required
              autoComplete="off"
              placeholder="e.g. SAVE20"
            />
          </Field>

          <Field label="Status">
            <select
              className={inputClass}
              value={form.isActive ? "active" : "inactive"}
              onChange={(event) => setValue("isActive", event.target.value === "active")}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </Field>

          <div className="sm:col-span-2">
            <Field label="Description" hint="Optional. Maximum 500 characters.">
              <textarea
                className={inputClass}
                rows={3}
                maxLength={500}
                value={form.description}
                onChange={(event) => setValue("description", event.target.value)}
                placeholder="Describe this offer for your team..."
              />
            </Field>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="mb-5">
          <h2 className="text-base font-semibold text-foreground">Coupon applicability</h2>
          <p className="mt-1 text-sm text-muted-foreground">Choose where customers can apply this coupon.</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {([
            ["GLOBAL", "All products", "Applies to the eligible cart total."],
            ["CATEGORY", "Specific category", "Only products in one category."],
            ["PRODUCT", "Selected products", "Only products you select."],
          ] as const).map(([value, title, description]) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setValue("scope", value);
                if (value !== "CATEGORY") setValue("categoryId", "");
                if (value !== "PRODUCT") setValue("productIds", []);
              }}
              className={`rounded-xl border p-4 text-left transition ${
                form.scope === value
                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                  : "border-border hover:border-primary/50"
              }`}
            >
              <span className="block text-sm font-semibold text-foreground">{title}</span>
              <span className="mt-1 block text-xs leading-5 text-muted-foreground">{description}</span>
            </button>
          ))}
        </div>

        {form.scope === "CATEGORY" && (
          <div className="mt-5 max-w-xl">
            <Field label="Category">
              <select
                className={inputClass}
                value={form.categoryId}
                onChange={(event) => setValue("categoryId", event.target.value)}
                required
              >
                <option value="">Select a category</option>
                {categories.filter((category) => category.isActive || category._id === form.categoryId).map((category) => (
                  <option key={category._id} value={category._id}>{category.name}</option>
                ))}
              </select>
            </Field>
          </div>
        )}

        {form.scope === "PRODUCT" && (
          <div className="mt-5 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Search products">
                <input
                  className={inputClass}
                  value={productSearch}
                  onChange={(event) => {
                    setProductSearch(event.target.value);
                    setProductPage(1);
                  }}
                  placeholder="Search by product name..."
                />
              </Field>
              <Field label="Filter by category">
                <select
                  className={inputClass}
                  value={productCategory}
                  onChange={(event) => {
                    setProductCategory(event.target.value);
                    setProductPage(1);
                  }}
                >
                  <option value="">All categories</option>
                  {categories.filter((category) => category.isActive).map((category) => (
                    <option key={category._id} value={category._id}>{category.name}</option>
                  ))}
                </select>
              </Field>
            </div>

            <div className="rounded-xl border border-border">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <span className="text-sm font-medium text-foreground">Published products</span>
                <span className="text-xs text-muted-foreground">{form.productIds.length} selected</span>
              </div>

              {productsLoading && products.length === 0 ? (
                <ArrivalCards layout="compact-rows" count={3} className="p-3" />
              ) : products.length === 0 ? (
                <p className="p-5 text-center text-sm text-muted-foreground">No matching products found.</p>
              ) : (
                <div className="max-h-80 divide-y divide-border overflow-y-auto">
                  {products.map((product) => {
                    const selected = selectedProductIds.has(product.id);
                    return (
                      <label key={product.id} className="flex cursor-pointer items-center gap-3 p-3 hover:bg-muted/40">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleProduct(product)}
                          className="h-4 w-4 shrink-0 accent-primary"
                        />
                        {product.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={product.imageUrl} alt="" className="h-11 w-11 rounded-lg border border-border object-cover" />
                        ) : (
                          <span className="h-11 w-11 rounded-lg bg-muted" />
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-foreground">{product.name}</span>
                          <span className="block text-xs text-muted-foreground">{formatMoney(product.basePriceMinor)}</span>
                        </span>
                        {selected ? <span className="text-xs font-medium text-primary">Selected</span> : null}
                      </label>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between border-t border-border px-4 py-3">
                <button
                  type="button"
                  disabled={productPage <= 1 || productsLoading}
                  onClick={() => setProductPage((page) => page - 1)}
                  className={`${buttonClass} border border-border text-foreground`}
                >
                  Previous
                </button>
                <span className="text-xs text-muted-foreground">
                  Page {productPage} of {Math.max(productTotalPages, 1)}
                </span>
                <button
                  type="button"
                  disabled={productPage >= productTotalPages || productsLoading}
                  onClick={() => setProductPage((page) => page + 1)}
                  className={`${buttonClass} border border-border text-foreground`}
                >
                  Next
                </button>
              </div>
            </div>

            {form.productIds.length > 0 && (
              <div className="rounded-xl bg-muted/40 p-3">
                <p className="mb-2 text-xs font-semibold text-foreground">Selected product IDs</p>
                <div className="flex flex-wrap gap-2">
                  {form.productIds.map((id) => {
                    const product = selectedProducts.find((item) => item.id === id);
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setValue("productIds", form.productIds.filter((item) => item !== id));
                          setSelectedProducts((current) => current.filter((item) => item.id !== id));
                        }}
                        className="max-w-full truncate rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground"
                        title="Remove selected product"
                      >
                        {product?.name ?? `Selected product · ${id.slice(-8)}`} ×
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="mb-5">
          <h2 className="text-base font-semibold text-foreground">Discount settings</h2>
          <p className="mt-1 text-sm text-muted-foreground">Amounts are entered in Bangladeshi Taka.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Discount type">
            <select
              className={inputClass}
              value={form.discountType}
              onChange={(event) => {
                const value = event.target.value as DiscountType;
                setValue("discountType", value);
                if (value === "FIXED") setValue("maximumDiscount", "");
              }}
            >
              <option value="PERCENTAGE">Percentage (%)</option>
              <option value="FIXED">Fixed amount (৳)</option>
            </select>
          </Field>

          <Field label={form.discountType === "PERCENTAGE" ? "Discount percentage" : "Discount amount (৳)"}>
            <input
              className={inputClass}
              type="number"
              min="1"
              max={form.discountType === "PERCENTAGE" ? "100" : undefined}
              step="1"
              inputMode="numeric"
              value={form.discountValue}
              onChange={(event) => setValue("discountValue", event.target.value)}
              required
            />
          </Field>

          <Field label="Minimum order amount (৳)" hint="Enter 0 if there is no minimum order requirement.">
            <input
              className={inputClass}
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={form.minimumOrder}
              onChange={(event) => setValue("minimumOrder", event.target.value)}
              required
            />
          </Field>

          {form.discountType === "PERCENTAGE" && (
            <Field label="Maximum discount (৳)" hint="Optional cap for percentage discounts.">
              <input
                className={inputClass}
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                value={form.maximumDiscount}
                onChange={(event) => setValue("maximumDiscount", event.target.value)}
                placeholder="No maximum"
              />
            </Field>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="mb-5">
          <h2 className="text-base font-semibold text-foreground">Usage limits & schedule</h2>
          <p className="mt-1 text-sm text-muted-foreground">Control total and per-customer usage and set the validity period.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Total usage limit" hint="Leave blank for unlimited total uses.">
            <input
              className={inputClass}
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              value={form.usageLimit}
              onChange={(event) => setValue("usageLimit", event.target.value)}
              placeholder="Unlimited"
            />
          </Field>

          <Field label="Per-customer usage limit">
            <input
              className={inputClass}
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              value={form.perUserLimit}
              onChange={(event) => setValue("perUserLimit", event.target.value)}
              required
            />
          </Field>

          <Field label="Start date & time">
            <input
              className={inputClass}
              type="datetime-local"
              value={form.startsAt}
              onChange={(event) => setValue("startsAt", event.target.value)}
              required
            />
          </Field>

          <Field label="Expiry date & time">
            <input
              className={inputClass}
              type="datetime-local"
              value={form.expiresAt}
              onChange={(event) => setValue("expiresAt", event.target.value)}
              required
            />
          </Field>
        </div>

        {editing && (
          <p className="mt-4 rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
            Existing usage count is preserved. Usage limits cannot be reduced below the coupon&apos;s current usage.
          </p>
        )}
      </section>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={() => router.push("/admin/coupons")}
          disabled={saving}
          className={`${buttonClass} border border-border text-foreground hover:bg-muted`}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className={`${buttonClass} bg-primary text-primary-foreground hover:opacity-90 sm:min-w-40`}
        >
          {editing ? "Save changes" : "Create coupon"}
        </button>
      </div>
    </form>
  );
}




