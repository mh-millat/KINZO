import "server-only";

import { createHash } from "node:crypto";
import { ObjectId, type Document } from "mongodb";
import { getCollection } from "@/lib/database";
import { getCachedStorefrontData } from "@/lib/cache/storefront-cache.service";

type StoreCategory = Document & {
    _id: ObjectId;
    name: string;
    slug: string;
    description?: string | null;
    imageUrl?: string | null;
    bannerUrl?: string | null;
    isActive: boolean;
    showInCollection?: boolean;
    showOnHome?: boolean;
    sortOrder: number;
};

type StoreProduct = Document & {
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

type StoreVariant = Document & {
    _id: ObjectId;
    productId: ObjectId;
    priceMinor: number;
    comparePriceMinor?: number | null;
    isActive: boolean;
};

type StoreInventory = Document & {
    productId: ObjectId;
    variantId: ObjectId | null;
    availableQty: number;
};

type StoreImage = Document & {
    productId: ObjectId;
    variantId: ObjectId | null;
    imageUrl: string;
    altText?: string | null;
    isPrimary: boolean;
    sortOrder: number;
};

const PRODUCTS_PER_CATEGORY = 8;
const MAX_PRODUCTS_PER_CATEGORY = 100;

function dailyRank(categoryId: string, productId: string): string {
    const day = new Date().toISOString().slice(0, 10);

    return createHash("sha256")
        .update(`${day}:${categoryId}:${productId}`)
        .digest("hex");
}

function validPrice(value: unknown): value is number {
    return Number.isSafeInteger(value) && Number(value) >= 0;
}

function validStock(value: unknown): number {
    return Number.isSafeInteger(value) && Number(value) >= 0
        ? Number(value)
        : 0;
}

async function loadStorefrontCategories() {
    const categoriesCollection =
        await getCollection<StoreCategory>("categories");

    const productsCollection =
        await getCollection<StoreProduct>("products");

    const variantsCollection =
        await getCollection<StoreVariant>("product_variants");

    const inventoryCollection =
        await getCollection<StoreInventory>("inventory");

    const imagesCollection =
        await getCollection<StoreImage>("product_images");

    const categories = await categoriesCollection
        .find(
            { isActive: true },
            {
                projection: {
                    _id: 1,
                    name: 1,
                    slug: 1,
                    description: 1,
                    imageUrl: 1,
                    bannerUrl: 1,
                    showInCollection: 1,
                    showOnHome: 1,
                    sortOrder: 1,
                },
            },
        )
        .sort({ sortOrder: 1, name: 1 })
        .toArray();

    return Promise.all(
        categories.map(async (category) => {
            const products = await productsCollection
                .find(
                    {
                        categoryId: category._id,
                        status: "PUBLISHED",
                        currency: "BDT",
                    },
                    {
                        projection: {
                            _id: 1,
                            name: 1,
                            slug: 1,
                            shortDescription: 1,
                            categoryId: 1,
                            basePriceMinor: 1,
                            comparePriceMinor: 1,
                            currency: 1,
                            publishedAt: 1,
                        },
                    },
                )
                .sort({ publishedAt: -1, _id: -1 })
                .limit(MAX_PRODUCTS_PER_CATEGORY)
                .toArray();

            if (products.length === 0) {
                return {
                    id: category._id.toString(),
                    name: category.name,
                    slug: category.slug,
                    description: category.description ?? null,
                    imageUrl: category.imageUrl ?? null,
                    bannerUrl: category.bannerUrl ?? null,
                    showInCollection: category.showInCollection !== false,
                    showOnHome: category.showOnHome !== false,
                    products: [],
                };
            }

            const productIds = products.map((product) => product._id);

            const [variants, inventory, images] = await Promise.all([
                variantsCollection
                    .find(
                        {
                            productId: { $in: productIds },
                        },
                        {
                            projection: {
                                _id: 1,
                                productId: 1,
                                priceMinor: 1,
                                comparePriceMinor: 1,
                                isActive: 1,
                            },
                        },
                    )
                    .sort({ priceMinor: 1, _id: 1 })
                    .toArray(),

                inventoryCollection
                    .find(
                        { productId: { $in: productIds } },
                        {
                            projection: {
                                productId: 1,
                                variantId: 1,
                                availableQty: 1,
                            },
                        },
                    )
                    .toArray(),

                imagesCollection
                    .find(
                        { productId: { $in: productIds } },
                        {
                            projection: {
                                productId: 1,
                                variantId: 1,
                                imageUrl: 1,
                                altText: 1,
                                isPrimary: 1,
                                sortOrder: 1,
                            },
                        },
                    )
                    .sort({ isPrimary: -1, sortOrder: 1 })
                    .toArray(),
            ]);

            const productVariants = new Map<string, StoreVariant[]>();
            const productInventory = new Map<string, StoreInventory[]>();
            const productImages = new Map<string, StoreImage[]>();

            for (const variant of variants) {
                const key = variant.productId.toString();
                const list = productVariants.get(key) ?? [];
                list.push(variant);
                productVariants.set(key, list);
            }

            for (const stock of inventory) {
                const key = stock.productId.toString();
                const list = productInventory.get(key) ?? [];
                list.push(stock);
                productInventory.set(key, list);
            }

            for (const image of images) {
                const key = image.productId.toString();
                const list = productImages.get(key) ?? [];
                list.push(image);
                productImages.set(key, list);
            }

            const displayedProducts = products.map((product) => {
                const id = product._id.toString();
                const allVariants = productVariants.get(id) ?? [];
                const activeVariants = allVariants.filter(
                    (variant) => variant.isActive,
                );
                const stocks = productInventory.get(id) ?? [];
                const productImageList = productImages.get(id) ?? [];

                const lowestVariant = activeVariants.find(
                    (variant) => validPrice(variant.priceMinor),
                );

                const hasVariants = allVariants.length > 0;

                const priceMinor = hasVariants
                    ? lowestVariant?.priceMinor ?? null
                    : validPrice(product.basePriceMinor)
                        ? product.basePriceMinor
                        : null;

                const comparePriceMinor = hasVariants
                    ? lowestVariant?.comparePriceMinor ?? null
                    : product.comparePriceMinor ?? null;

                const availableQty = hasVariants
                    ? stocks
                        .filter((stock) =>
                            stock.variantId !== null &&
                            activeVariants.some((variant) =>
                                variant._id.equals(stock.variantId!),
                            ),
                        )
                        .reduce(
                            (total, stock) =>
                                total + validStock(stock.availableQty),
                            0,
                        )
                    : stocks
                        .filter((stock) => stock.variantId === null)
                        .reduce(
                            (total, stock) =>
                                total + validStock(stock.availableQty),
                            0,
                        );

                const variantImage = lowestVariant
                    ? productImageList.find(
                        (image) =>
                            image.variantId?.equals(lowestVariant._id) &&
                            image.isPrimary &&
                            typeof image.imageUrl === "string",
                    )
                    : undefined;

                const primaryImage = productImageList.find(
                    (image) =>
                        image.variantId === null &&
                        image.isPrimary &&
                        typeof image.imageUrl === "string",
                );

                const image = variantImage ?? primaryImage;

                return {
                    id,
                    name: product.name,
                    slug: product.slug,
                    shortDescription: product.shortDescription ?? null,
                    priceMinor,
                    comparePriceMinor: validPrice(comparePriceMinor)
                        ? comparePriceMinor
                        : null,
                    currency: "BDT",
                    imageUrl: image?.imageUrl ?? null,
                    imageAlt: image?.altText ?? product.name,
                    availableQty,
                    inStock: availableQty > 0,
                    hasVariants,
                };
            }).filter((product) => product.priceMinor !== null);

            displayedProducts.sort((a, b) =>
                dailyRank(category._id.toString(), a.id).localeCompare(
                    dailyRank(category._id.toString(), b.id),
                ),
            );

            return {
                id: category._id.toString(),
                name: category.name,
                slug: category.slug,
                description: category.description ?? null,
                imageUrl: category.imageUrl ?? null,
                bannerUrl: category.bannerUrl ?? null,
                showInCollection: category.showInCollection !== false,
                showOnHome: category.showOnHome !== false,
                products: displayedProducts.slice(
                    0,
                    PRODUCTS_PER_CATEGORY,
                ),
            };
        }),
    );
}

export async function getStorefrontCategories() {
    return getCachedStorefrontData(
        "kinzo:cache:storefront:home-categories",
        20,
        loadStorefrontCategories,
    );
}

async function loadStoreCategoryProducts(
    slug: string,
    requestedPage = 1,
) {
    const pageSize = 12;
    const page =
        Number.isSafeInteger(requestedPage) && requestedPage > 0
            ? Math.min(requestedPage, 100000)
            : 1;

    const [
        categoriesCollection,
        productsCollection,
        variantsCollection,
        inventoryCollection,
        imagesCollection,
    ] = await Promise.all([
        getCollection<StoreCategory>("categories"),
        getCollection<StoreProduct>("products"),
        getCollection<StoreVariant>("product_variants"),
        getCollection<StoreInventory>("inventory"),
        getCollection<StoreImage>("product_images"),
    ]);

    const category = await categoriesCollection.findOne(
        { slug, isActive: true },
        {
            projection: {
                _id: 1,
                name: 1,
                slug: 1,
                imageUrl: 1,
                bannerUrl: 1,
            },
        },
    );

    if (!category) return null;

    const filter = {
        categoryId: category._id,
        status: "PUBLISHED",
        currency: "BDT",
    };

    const [totalProducts, products] = await Promise.all([
        productsCollection.countDocuments(filter),
        productsCollection
            .find(filter, {
                projection: {
                    _id: 1,
                    name: 1,
                    slug: 1,
                    shortDescription: 1,
                    categoryId: 1,
                    basePriceMinor: 1,
                    comparePriceMinor: 1,
                    currency: 1,
                    publishedAt: 1,
                },
            })
            .sort({ publishedAt: -1, _id: -1 })
            .skip((page - 1) * pageSize)
            .limit(pageSize)
            .toArray(),
    ]);

    const productIds = products.map((product) => product._id);

    const [variants, inventory, images] = productIds.length
        ? await Promise.all([
            variantsCollection
                .find(
                    { productId: { $in: productIds } },
                    {
                        projection: {
                            _id: 1,
                            productId: 1,
                            priceMinor: 1,
                            comparePriceMinor: 1,
                            isActive: 1,
                        },
                    },
                )
                .sort({ priceMinor: 1, _id: 1 })
                .toArray(),

            inventoryCollection
                .find(
                    { productId: { $in: productIds } },
                    {
                        projection: {
                            productId: 1,
                            variantId: 1,
                            availableQty: 1,
                        },
                    },
                )
                .toArray(),

            imagesCollection
                .find(
                    { productId: { $in: productIds } },
                    {
                        projection: {
                            productId: 1,
                            variantId: 1,
                            imageUrl: 1,
                            altText: 1,
                            isPrimary: 1,
                            sortOrder: 1,
                        },
                    },
                )
                .sort({ isPrimary: -1, sortOrder: 1 })
                .toArray(),
        ])
        : [[], [], []];

    const displayedProducts = products.flatMap((product) => {
        const id = product._id.toString();

        const allVariants = variants.filter(
            (variant) => variant.productId.equals(product._id),
        );

        const activeVariants = allVariants.filter(
            (variant) => variant.isActive,
        );

        const stocks = inventory.filter(
            (stock) => stock.productId.equals(product._id),
        );

        const productImages = images.filter(
            (image) => image.productId.equals(product._id),
        );

        const hasVariants = allVariants.length > 0;

        const lowestVariant = activeVariants.find(
            (variant) => validPrice(variant.priceMinor),
        );

        const priceMinor = hasVariants
            ? lowestVariant && validPrice(lowestVariant.priceMinor)
                ? lowestVariant.priceMinor
                : null
            : validPrice(product.basePriceMinor)
                ? product.basePriceMinor
                : null;

        if (priceMinor === null) return [];

        const activeVariantIds = activeVariants.map(
            (variant) => variant._id,
        );

        const availableQty = hasVariants
            ? stocks
                .filter(
                    (stock) =>
                        stock.variantId !== null &&
                        activeVariantIds.some((variantId) =>
                            variantId.equals(stock.variantId!),
                        ),
                )
                .reduce(
                    (total, stock) =>
                        total + validStock(stock.availableQty),
                    0,
                )
            : stocks
                .filter((stock) => stock.variantId === null)
                .reduce(
                    (total, stock) =>
                        total + validStock(stock.availableQty),
                    0,
                );

        const variantImage = lowestVariant
            ? productImages.find(
                (image) =>
                    image.variantId?.equals(lowestVariant._id) &&
                    image.isPrimary &&
                    typeof image.imageUrl === "string" &&
                    image.imageUrl.length > 0,
            )
            : undefined;

        const primaryImage = productImages.find(
            (image) =>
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
            id,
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
        category: {
            id: category._id.toString(),
            name: category.name,
            slug: category.slug,
            imageUrl: category.imageUrl ?? null,
            bannerUrl: typeof category.bannerUrl === "string" ? category.bannerUrl : null,
        },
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

export async function getStoreCategoryProducts(slug: string, requestedPage = 1) {
    const normalizedPage = Number.isSafeInteger(requestedPage) && requestedPage > 0
        ? Math.min(requestedPage, 100000)
        : 1;
    const key = `kinzo:cache:storefront:category-products:${encodeURIComponent(slug)}:${normalizedPage}`;
    return getCachedStorefrontData(key, 20, () => loadStoreCategoryProducts(slug, normalizedPage));
}


type TopSellingSettings = Document & {
    _id: "top-selling";
    productIds: ObjectId[];
};

async function loadTopSellingProducts() {
    const [settingsCollection, productsCollection, variantsCollection, inventoryCollection, imagesCollection] =
        await Promise.all([
            getCollection<TopSellingSettings>("storefront_settings"),
            getCollection<StoreProduct>("products"),
            getCollection<StoreVariant>("product_variants"),
            getCollection<StoreInventory>("inventory"),
            getCollection<StoreImage>("product_images"),
        ]);

    const settings = await settingsCollection.findOne(
        { _id: "top-selling" },
        { projection: { productIds: 1 } },
    );

    const selectedIds = settings?.productIds ?? [];
    if (selectedIds.length === 0) return [];

    const products = await productsCollection.find(
        {
            _id: { $in: selectedIds },
            status: "PUBLISHED",
            currency: "BDT",
        },
        {
            projection: {
                _id: 1,
                name: 1,
                slug: 1,
                shortDescription: 1,
                categoryId: 1,
                basePriceMinor: 1,
                comparePriceMinor: 1,
                currency: 1,
            },
        },
    ).toArray();

    const productMap = new Map(products.map((product) => [product._id.toString(), product]));
    const orderedProducts = selectedIds.flatMap((id) => {
        const product = productMap.get(id.toString());
        return product ? [product] : [];
    });

    if (orderedProducts.length === 0) return [];

    const productIds = orderedProducts.map((product) => product._id);
    const [variants, inventory, images] = await Promise.all([
        variantsCollection.find(
            { productId: { $in: productIds } },
            { projection: { _id: 1, productId: 1, variantName: 1, priceMinor: 1, comparePriceMinor: 1, isActive: 1 } },
        ).sort({ priceMinor: 1, _id: 1 }).toArray(),
        inventoryCollection.find(
            { productId: { $in: productIds } },
            { projection: { productId: 1, variantId: 1, availableQty: 1 } },
        ).toArray(),
        imagesCollection.find(
            { productId: { $in: productIds } },
            { projection: { productId: 1, variantId: 1, imageUrl: 1, altText: 1, isPrimary: 1, sortOrder: 1 } },
        ).sort({ isPrimary: -1, sortOrder: 1 }).toArray(),
    ]);

    return orderedProducts.flatMap((product) => {
        const allVariants = variants.filter((variant) => variant.productId.equals(product._id));
        const activeVariants = allVariants.filter((variant) => variant.isActive);
        const stocks = inventory.filter((stock) => stock.productId.equals(product._id));
        const productImages = images.filter((image) => image.productId.equals(product._id));
        const hasVariants = allVariants.length > 0;
        const lowestVariant = activeVariants.find((variant) => validPrice(variant.priceMinor));

        const priceMinor = hasVariants
            ? lowestVariant?.priceMinor ?? null
            : validPrice(product.basePriceMinor) ? product.basePriceMinor : null;

        if (priceMinor === null) return [];

        const availableQty = hasVariants
            ? stocks.filter((stock) =>
                stock.variantId !== null &&
                activeVariants.some((variant) => variant._id.equals(stock.variantId!)),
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
            comparePriceMinor: validPrice(comparePriceMinor) ? comparePriceMinor : null,
            currency: "BDT" as const,
            imageUrl: image?.imageUrl ?? null,
            imageAlt: image?.altText ?? product.name,
            availableQty,
            inStock: availableQty > 0,
            hasVariants,
        }];
    });
}

export async function getTopSellingProducts() {
    return getCachedStorefrontData(
        "kinzo:cache:storefront:top-selling",
        20,
        loadTopSellingProducts,
    );
}
