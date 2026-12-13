import "server-only";

import { ObjectId } from "mongodb";
import { getCollection } from "@/lib/database";
import { getCachedStorefrontData } from "@/lib/cache/storefront-cache.service";
import { normalizeProductSearchName } from "@/lib/product/product-search";

const PAGE_SIZE = 12;

type ListingProduct = {
    _id: ObjectId;
    name: string;
    slug: string;
    shortDescription?: string | null;
    categoryId: ObjectId;
    brandId?: ObjectId | null;
    basePriceMinor: number;
    comparePriceMinor?: number | null;
    currency: string;
    status: string;
    publishedAt?: Date | null;
};

type ListingVariant = {
    _id: ObjectId;
    productId: ObjectId;
    priceMinor: number;
    comparePriceMinor?: number | null;
    isActive: boolean;
};

type ListingInventory = {
    productId: ObjectId;
    variantId: ObjectId | null;
    availableQty: number;
};

type ListingImage = {
    productId: ObjectId;
    variantId: ObjectId | null;
    imageUrl: string;
    altText?: string | null;
    isPrimary: boolean;
    sortOrder: number;
};

function validPrice(value: unknown): value is number {
    return Number.isSafeInteger(value) && Number(value) >= 0;
}

function validStock(value: unknown): number {
    return Number.isSafeInteger(value) && Number(value) >= 0
        ? Number(value)
        : 0;
}

function normalizePage(value: number): number {
    return Number.isSafeInteger(value) && value > 0
        ? Math.min(value, 100000)
        : 1;
}

export type StorefrontListingProduct = {
    id: string;
    name: string;
    slug: string;
    shortDescription: string | null;
    priceMinor: number;
    comparePriceMinor: number | null;
    currency: "BDT";
    imageUrl: string | null;
    imageAlt: string;
    availableQty: number;
    inStock: boolean;
    hasVariants: boolean;
};

export type StorefrontListingResult = {
    products: StorefrontListingProduct[];
    pagination: {
        page: number;
        pageSize: number;
        totalProducts: number;
        totalPages: number;
        hasPrevious: boolean;
        hasNext: boolean;
    };
};

async function loadStorefrontProductListing(options?: {
    page?: number;
    brandId?: string;
    categoryId?: string;
    search?: string;
    sort?: "newest";
    flashSale?: boolean;
    limit?: number;
}): Promise<StorefrontListingResult> {
    const page = normalizePage(options?.page ?? 1);
    const pageSize =
        options?.limit && Number.isSafeInteger(options.limit) && options.limit > 0
            ? Math.min(options.limit, 48)
            : PAGE_SIZE;
    const rawSearch = options?.search?.trim().slice(0, 100) ?? "";
    const search = normalizeProductSearchName(rawSearch);

    const filter: Record<string, unknown> = {
        status: "PUBLISHED",
        currency: "BDT",
    };

    if (options?.brandId) {
        if (!ObjectId.isValid(options.brandId)) {
            return {
                products: [],
                pagination: {
                    page,
                    pageSize,
                    totalProducts: 0,
                    totalPages: 0,
                    hasPrevious: false,
                    hasNext: false,
                },
            };
        }

        filter.brandId = new ObjectId(options.brandId);
    }

    if (options?.categoryId) {
        if (!ObjectId.isValid(options.categoryId)) {
            return {
                products: [],
                pagination: {
                    page,
                    pageSize,
                    totalProducts: 0,
                    totalPages: 0,
                    hasPrevious: false,
                    hasNext: false,
                },
            };
        }

        filter.categoryId = new ObjectId(options.categoryId);
    }

    if (options?.flashSale) {
        filter.isFlashSale = true;
    }

    if (search) {
        const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        filter.nameSearch = { $regex: "^" + escaped };
    }

    const productsCollection = await getCollection<ListingProduct>("products");
    const [totalProducts, products] = await Promise.all([
        productsCollection.countDocuments(filter),
        productsCollection.find(filter, {
            projection: {
                _id: 1,
                name: 1,
                slug: 1,
                shortDescription: 1,
                categoryId: 1,
                brandId: 1,
                basePriceMinor: 1,
                comparePriceMinor: 1,
                currency: 1,
                publishedAt: 1,
            },
        })
            .sort(search && options?.sort !== "newest" ? { nameSearch: 1, _id: 1 } : { publishedAt: -1, _id: -1 })
            .skip((page - 1) * pageSize)
            .limit(pageSize)
            .toArray(),
    ]);

    const productIds = products.map((product) => product._id);

    const [variants, inventory, images] = productIds.length
        ? await Promise.all([
            getCollection<ListingVariant>("product_variants").then((collection) =>
                collection.find(
                    { productId: { $in: productIds } },
                    { projection: { _id: 1, productId: 1, priceMinor: 1, comparePriceMinor: 1, isActive: 1 } },
                )
                    .sort({ priceMinor: 1, _id: 1 })
                    .toArray(),
            ),
            getCollection<ListingInventory>("inventory").then((collection) =>
                collection.find(
                    { productId: { $in: productIds } },
                    { projection: { productId: 1, variantId: 1, availableQty: 1 } },
                ).toArray(),
            ),
            getCollection<ListingImage>("product_images").then((collection) =>
                collection.find(
                    { productId: { $in: productIds } },
                    { projection: { productId: 1, variantId: 1, imageUrl: 1, altText: 1, isPrimary: 1, sortOrder: 1 } },
                )
                    .sort({ isPrimary: -1, sortOrder: 1 })
                    .toArray(),
            ),
        ])
        : [[], [], []];

    const groupByProduct = <T extends { productId: ObjectId }>(items: T[]) => {
        const grouped = new Map<string, T[]>();

        for (const item of items) {
            const key = item.productId.toString();
            const group = grouped.get(key);

            if (group) {
                group.push(item);
            } else {
                grouped.set(key, [item]);
            }
        }

        return grouped;
    };

    const variantsByProduct = groupByProduct(variants);
    const inventoryByProduct = groupByProduct(inventory);
    const imagesByProduct = groupByProduct(images);

    const displayedProducts = products.flatMap((product) => {
        const productKey = product._id.toString();
        const allVariants = variantsByProduct.get(productKey) ?? [];
        const activeVariants = allVariants.filter((variant) => variant.isActive);
        const stocks = inventoryByProduct.get(productKey) ?? [];
        const productImages = imagesByProduct.get(productKey) ?? [];

        const hasVariants = allVariants.length > 0;
        const lowestVariant = activeVariants.find((variant) =>
            validPrice(variant.priceMinor),
        );

        const priceMinor = hasVariants
            ? lowestVariant?.priceMinor ?? null
            : validPrice(product.basePriceMinor)
                ? product.basePriceMinor
                : null;

        if (priceMinor === null) return [];

        const activeVariantIds = new Set(
            activeVariants.map((variant) => variant._id.toString()),
        );

        const availableQty = hasVariants
            ? stocks.filter((stock) =>
                stock.variantId !== null &&
                activeVariantIds.has(stock.variantId.toString()),
            ).reduce((total, stock) => total + validStock(stock.availableQty), 0)
            : stocks.filter((stock) => stock.variantId === null)
                .reduce((total, stock) => total + validStock(stock.availableQty), 0);

        const variantImage = lowestVariant
            ? productImages.find((image) =>
                image.variantId?.equals(lowestVariant._id) &&
                image.isPrimary &&
                typeof image.imageUrl === "string" &&
                image.imageUrl.length > 0,
            )
            : undefined;

        const primaryImage = productImages.find((image) =>
            image.variantId === null &&
            image.isPrimary &&
            typeof image.imageUrl === "string" &&
            image.imageUrl.length > 0,
        );

        const image = variantImage ?? primaryImage;
        const comparePriceMinor = hasVariants
            ? lowestVariant?.comparePriceMinor ?? null
            : product.comparePriceMinor ?? null;

        return [{
            id: product._id.toString(),
            name: product.name,
            slug: product.slug,
            shortDescription: product.shortDescription ?? null,
            priceMinor,
            comparePriceMinor: validPrice(comparePriceMinor)
                ? comparePriceMinor
                : null,
            currency: "BDT" as const,
            imageUrl: image?.imageUrl ?? null,
            imageAlt: image?.altText ?? product.name,
            availableQty,
            inStock: availableQty > 0,
            hasVariants,
        }];
    });

    const totalPages = Math.ceil(totalProducts / pageSize);

    return {
        products: displayedProducts,
        pagination: {
            page,
            pageSize,
            totalProducts,
            totalPages,
            hasPrevious: page > 1,
            hasNext: page < totalPages,
        },
    };
}

export async function getStorefrontProductListing(options?: {
    page?: number;
    brandId?: string;
    categoryId?: string;
    search?: string;
    sort?: "newest";
    flashSale?: boolean;
    limit?: number;
}): Promise<StorefrontListingResult> {
    const normalized = {
        page: options?.page ?? 1,
        brandId: options?.brandId ?? "",
        categoryId: options?.categoryId ?? "",
        search: options?.search?.trim().slice(0, 100) ?? "",
        sort: options?.sort ?? "",
        flashSale: options?.flashSale === true,
        limit: options?.limit ?? PAGE_SIZE,
    };
    const key = `kinzo:cache:storefront:listing:${encodeURIComponent(JSON.stringify(normalized))}`;
    return getCachedStorefrontData(key, 20, () => loadStorefrontProductListing(options));
}

export async function getAllStorefrontProductListings(options?: Omit<NonNullable<Parameters<typeof getStorefrontProductListing>[0]>, "page">) {
    const first = await getStorefrontProductListing({ ...options, page: 1, limit: 48 });
    const remainingPages: number[] = [];
    for (let page = 2; page <= first.pagination.totalPages; page += 1) remainingPages.push(page);

    const products = [...first.products];
    for (let offset = 0; offset < remainingPages.length; offset += 8) {
        const batch = await Promise.all(remainingPages.slice(offset, offset + 8).map((page) =>
            getStorefrontProductListing({ ...options, page, limit: 48 }),
        ));
        products.push(...batch.flatMap((listing) => listing.products));
    }
    return products;
}
