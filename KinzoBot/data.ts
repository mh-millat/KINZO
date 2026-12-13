import "server-only";

import { ObjectId, type Document } from "mongodb";
import { getCollection } from "@/lib/database";
import { getStorefrontProductListing } from "@/lib/store/storefront-listing.service";

export type KinzoProduct = {
    id: string;
    name: string;
    slug: string;
    priceMinor: number;
    comparePriceMinor: number | null;
    currency: "BDT";
    imageUrl: string | null;
    availableQty: number;
    inStock: boolean;
    categoryId: string | null;
    category: string | null;
    variants: { id: string; name: string; priceMinor: number; availableQty: number }[];
};

export type KinzoCategory = { id: string; slug: string; name: string; parentId: string | null };

export type KinzoCoupon = {
    code: string;
    description: string | null;
    scope: "GLOBAL" | "PRODUCT" | "CATEGORY";
    discountType: "PERCENTAGE" | "FIXED";
    discountValue: number;
    minimumOrderMinor: number;
    maximumDiscountMinor: number | null;
    startsAt: Date;
    expiresAt: Date;
    productIds: string[];
    categoryId: string | null;
    appliesTo: string;
};

type CouponDoc = Document & Omit<KinzoCoupon, "productIds" | "categoryId"> & {
    _id: ObjectId;
    isActive: boolean;
    usedCount: number;
    usageLimit?: number | null;
    productIds?: ObjectId[];
    categoryId?: ObjectId | null;
};

export async function getCustomerProducts(search?: string, categoryId?: string, page = 1): Promise<KinzoProduct[]> {
    const { products } = await getStorefrontProductListing({ search, categoryId, page, limit: 48 });
    if (!products.length) return [];
    const ids = products.map(({ id }) => new ObjectId(id));
    const productCollection = await getCollection<Document & { _id: ObjectId; categoryId: ObjectId }>("products");
    const rows = await productCollection
        .find({ _id: { $in: ids }, status: "PUBLISHED" }, { projection: { _id: 1, categoryId: 1 } }).toArray();
    const categoryIds = rows.map(({ categoryId }) => categoryId);
    const categories = categoryIds.length
        ? await (async () => {
            const collection = await getCollection<Document & { _id: ObjectId; name: string; isActive: boolean }>("categories");
            return collection.find({ _id: { $in: categoryIds }, isActive: true }, { projection: { _id: 1, name: 1 } }).toArray();
        })()
        : [];
    const names = new Map(categories.map(({ _id, name }) => [_id.toString(), name]));
    const productCategories = new Map(rows.map(({ _id, categoryId }) => [_id.toString(), categoryId.toString()]));
    const variantsCollection = await getCollection<Document & { _id: ObjectId; productId: ObjectId; variantName: string; priceMinor: number; isActive: boolean }>("product_variants");
    const variants = await variantsCollection.find({ productId: { $in: ids }, isActive: true }, { projection: { _id: 1, productId: 1, variantName: 1, priceMinor: 1, isActive: 1 } }).toArray();
    const variantIds = variants.map(({ _id }) => _id);
    const inventoryCollection = await getCollection<Document & { variantId: ObjectId; availableQty: number }>("inventory");
    const inventory = variantIds.length ? await inventoryCollection.find({ variantId: { $in: variantIds } }, { projection: { variantId: 1, availableQty: 1 } }).toArray() : [];
    const stock = new Map(inventory.map(({ variantId, availableQty }) => [variantId.toString(), availableQty]));
    const variantsByProduct = new Map<string, KinzoProduct["variants"]>();
    for (const variant of variants) {
        const key = variant.productId.toString();
        const group = variantsByProduct.get(key) ?? [];
        group.push({ id: variant._id.toString(), name: variant.variantName, priceMinor: variant.priceMinor, availableQty: stock.get(variant._id.toString()) ?? 0 });
        variantsByProduct.set(key, group);
    }
    return products.map((product) => {
        const categoryId = productCategories.get(product.id) ?? null;
        return { ...product, categoryId, category: categoryId ? names.get(categoryId) ?? null : null, variants: variantsByProduct.get(product.id) ?? [] };
    });
}

export async function getAllCustomerProducts(search?: string, categoryId?: string): Promise<KinzoProduct[]> {
    const first = await getStorefrontProductListing({ search, categoryId, page: 1, limit: 48 });
    const pages: number[] = [];
    for (let page = 2; page <= first.pagination.totalPages; page++) pages.push(page);
    const result = [...await getCustomerProducts(search, categoryId, 1)];
    for (let offset = 0; offset < pages.length; offset += 8) {
        const batch = await Promise.all(pages.slice(offset, offset + 8).map((page) => getCustomerProducts(search, categoryId, page)));
        result.push(...batch.flat());
    }
    return result;
}

export async function findCustomerCategory(searchTerm: string): Promise<KinzoCategory | null> {
    const term = searchTerm.trim().toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    if (!term) return null;
    const categories = await getCustomerCategories();
    const termTokens = new Set(term.split(/\s+/));
    const ranked = categories.map((category) => {
        const name = `${category.name} ${category.slug}`.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
        const tokens = new Set(name.split(/\s+/));
        const overlap = [...termTokens].filter((token) => tokens.has(token)).length;
        const score = name === term ? 100 : name.includes(term) || term.includes(name) ? 80 : overlap / Math.max(termTokens.size, tokens.size) * 70;
        return { category, score };
    }).sort((a, b) => b.score - a.score);
    return ranked[0]?.score >= 35 ? ranked[0].category : null;
}

export async function getCustomerCategories(): Promise<KinzoCategory[]> {
    const categories = await getCollection<Document & { _id: ObjectId; name: string; slug: string; isActive: boolean; parentId?: ObjectId | null }>("categories");
    const rows = await categories.find({ isActive: true }, { projection: { _id: 1, name: 1, slug: 1, parentId: 1 } }).sort({ name: 1 }).limit(300).toArray();
    return rows.map(({ _id, name, slug, parentId }) => ({ id: _id.toString(), name, slug, parentId: parentId?.toString() ?? null }));
}

export async function getCustomerSubcategories(parentId: string): Promise<KinzoCategory[]> {
    if (!ObjectId.isValid(parentId)) return [];
    const categories = await getCollection<Document & { _id: ObjectId; name: string; slug: string; isActive: boolean; parentId?: ObjectId | null }>("categories");
    const rows = await categories.find({ isActive: true, parentId: new ObjectId(parentId) }, { projection: { _id: 1, name: 1, slug: 1, parentId: 1 } }).sort({ name: 1 }).toArray();
    return rows.map(({ _id, name, slug, parentId: id }) => ({ id: _id.toString(), name, slug, parentId: id?.toString() ?? null }));
}

export async function getActiveCustomerCoupons(): Promise<KinzoCoupon[]> {
    const now = new Date();
    const coupons = await getCollection<CouponDoc>("coupons");
    const docs = await coupons.find({
        isActive: true,
        startsAt: { $lte: now },
        expiresAt: { $gt: now },
        $or: [{ usageLimit: null }, { $expr: { $lt: ["$usedCount", "$usageLimit"] } }],
    }, {
        projection: {
            _id: 0, code: 1, description: 1, scope: 1, discountType: 1,
            discountValue: 1, minimumOrderMinor: 1, maximumDiscountMinor: 1,
            startsAt: 1, expiresAt: 1, productIds: 1, categoryId: 1,
        },
    }).toArray();
    const productIds = [...new Set(docs.flatMap((coupon) => (coupon.productIds ?? []).map((id) => id.toString())))].map((id) => new ObjectId(id));
    const categoryIds = [...new Set(docs.flatMap((coupon) => coupon.categoryId ? [coupon.categoryId] : []))];
    const [productRows, categoryRows] = await Promise.all([
        productIds.length ? getCollection<Document & { _id: ObjectId; name: string }>("products").then((collection) => collection.find({ _id: { $in: productIds }, status: "PUBLISHED" }, { projection: { _id: 1, name: 1 } }).toArray()) : Promise.resolve([]),
        categoryIds.length ? getCollection<Document & { _id: ObjectId; name: string }>("categories").then((collection) => collection.find({ _id: { $in: categoryIds }, isActive: true }, { projection: { _id: 1, name: 1 } }).toArray()) : Promise.resolve([]),
    ]);
    const productNames = new Map(productRows.map(({ _id, name }) => [_id.toString(), name]));
    const categoryNames = new Map(categoryRows.map(({ _id, name }) => [_id.toString(), name]));
    return docs.map(({ code, description, scope, discountType, discountValue, minimumOrderMinor, maximumDiscountMinor, startsAt, expiresAt, productIds, categoryId }) => ({
        code, description: description ?? null, scope, discountType, discountValue,
        minimumOrderMinor, maximumDiscountMinor: maximumDiscountMinor ?? null,
        startsAt, expiresAt, productIds: (productIds ?? []).map(String), categoryId: categoryId?.toString() ?? null,
        appliesTo: scope === "GLOBAL" ? "All eligible products" : scope === "PRODUCT"
            ? (productIds ?? []).map((id) => productNames.get(id.toString())).filter(Boolean).join(", ") || "Eligible products"
            : categoryNames.get(categoryId?.toString() ?? "") ?? "Eligible category products",
    }));
}

export function matchProducts(products: KinzoProduct[], query: {
    minPriceMinor?: number;
    maxPriceMinor?: number;
    nameOrType?: string;
    category?: string;
}): KinzoProduct[] {
    if (query.minPriceMinor !== undefined && query.maxPriceMinor !== undefined && query.minPriceMinor > query.maxPriceMinor) return [];
    const term = query.nameOrType?.trim().toLocaleLowerCase();
    const category = query.category?.trim().toLocaleLowerCase();
    return products.filter((product) => product.inStock && product.availableQty > 0
        && (query.minPriceMinor === undefined || product.priceMinor >= query.minPriceMinor)
        && (query.maxPriceMinor === undefined || product.priceMinor <= query.maxPriceMinor)
        && (!term || `${product.name} ${product.slug}`.toLocaleLowerCase().includes(term))
        && (!category || product.category?.toLocaleLowerCase().includes(category)));
}

export function productAction(product: KinzoProduct) {
    return { type: "checkout" as const, productId: product.id, slug: product.slug, priceMinor: product.priceMinor, currency: product.currency };
}

export function eligibleCoupons(coupons: KinzoCoupon[], context?: { productId?: string; categoryId?: string; subtotalMinor?: number }) {
    if (!context) return [];
    return coupons.filter((coupon) => coupon.minimumOrderMinor <= (context.subtotalMinor ?? 0)
        && (coupon.scope === "GLOBAL"
            || (coupon.scope === "PRODUCT" && !!context.productId && coupon.productIds.includes(context.productId))
            || (coupon.scope === "CATEGORY" && !!context.categoryId && coupon.categoryId === context.categoryId)));
}
