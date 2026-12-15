import "server-only";

import { ObjectId, type Document } from "mongodb";
import { getCollection } from "@/lib/database";
import { getCachedStorefrontData } from "@/lib/cache/storefront-cache.service";

type ProductDoc = Document & {
    _id: ObjectId;
    name: string;
    slug: string;
    description: string;
    shortDescription?: string | null;
    categoryId: ObjectId;
    basePriceMinor: number;
    comparePriceMinor?: number | null;
    currency: string;
    status: string;
};

type VariantDoc = Document & {
    _id: ObjectId;
    productId: ObjectId;
    variantName: string;
    attributes: Record<string, unknown>;
    priceMinor: number;
    comparePriceMinor?: number | null;
    isActive: boolean;
};

type InventoryDoc = Document & {
    productId: ObjectId;
    variantId: ObjectId | null;
    availableQty: number;
};

type ImageDoc = Document & {
    productId: ObjectId;
    variantId: ObjectId | null;
    imageUrl: string;
    altText?: string | null;
    isPrimary: boolean;
    sortOrder: number;
};

function safeQty(value: unknown): number {
    return Number.isSafeInteger(value) && Number(value) >= 0
        ? Number(value)
        : 0;
}

function safePrice(value: unknown): number | null {
    return Number.isSafeInteger(value) && Number(value) >= 0
        ? Number(value)
        : null;
}

async function loadStoreProductDetails(slug: string) {
    const products = await getCollection<ProductDoc>("products");

    const product = await products.findOne(
        {
            slug,
            status: "PUBLISHED",
            currency: "BDT" as const,
        },
        {
            projection: {
                _id: 1,
                name: 1,
                slug: 1,
                description: 1,
                shortDescription: 1,
                categoryId: 1,
                basePriceMinor: 1,
                comparePriceMinor: 1,
                currency: 1,
                status: 1,
            },
        },
    );

    if (!product) return null;

    const [categories, variantsCollection, inventoryCollection, imagesCollection] =
        await Promise.all([
            getCollection("categories"),
            getCollection<VariantDoc>("product_variants"),
            getCollection<InventoryDoc>("inventory"),
            getCollection<ImageDoc>("product_images"),
        ]);

    const category = await categories.findOne(
        { _id: product.categoryId, isActive: true },
        { projection: { name: 1, slug: 1 } },
    );

    if (!category) return null;

    const [variants, totalVariantCount, inventory, images] = await Promise.all([
        variantsCollection
            .find(
                { productId: product._id, isActive: true },
                {
                    projection: {
                        _id: 1,
                        productId: 1,
                        variantName: 1,
                        attributes: 1,
                        priceMinor: 1,
                        comparePriceMinor: 1,
                        isActive: 1,
                    },
                },
            )
            .sort({ priceMinor: 1, _id: 1 })
            .toArray(),

        variantsCollection.countDocuments({ productId: product._id }),

        inventoryCollection
            .find(
                { productId: product._id },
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
                { productId: product._id },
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

    const inventoryByVariant = new Map<string, InventoryDoc>();
    const productLevelInventory = inventory.find(
        (item) => item.variantId === null,
    );

    for (const item of inventory) {
        if (item.variantId) {
            inventoryByVariant.set(item.variantId.toString(), item);
        }
    }

    const imagesByVariant = new Map<string, ImageDoc[]>();

    for (const image of images) {
        if (!image.variantId) continue;

        const key = image.variantId.toString();
        const group = imagesByVariant.get(key);

        if (group) group.push(image);
        else imagesByVariant.set(key, [image]);
    }

    const toImageDetails = (items: ImageDoc[]) =>
        items
            .filter(
                (image) =>
                    typeof image.imageUrl === "string" &&
                    image.imageUrl.length > 0,
            )
            .map((image) => ({
                imageUrl: image.imageUrl,
                altText: image.altText ?? product.name,
            }));

    const productImages = toImageDetails(
        images.filter((image) => image.variantId === null),
    );

    const variantDetails = variants
        .map((variant) => {
            const stock = inventoryByVariant.get(variant._id.toString());
            const variantImages = imagesByVariant.get(variant._id.toString()) ?? [];

            return {
                id: variant._id.toString(),
                name: variant.variantName,
                attributes: variant.attributes,
                priceMinor: safePrice(variant.priceMinor),
                comparePriceMinor: safePrice(variant.comparePriceMinor),
                availableQty: safeQty(stock?.availableQty),
                images: toImageDetails(variantImages),
            };
        })
        .filter(
            (variant): variant is typeof variant & { priceMinor: number } =>
                variant.priceMinor !== null,
        );

    const hasVariants = totalVariantCount > 0;

    if (hasVariants && variantDetails.length === 0) return null;

    const basePrice = safePrice(product.basePriceMinor);
    const displayPrice = hasVariants
        ? Math.min(...variantDetails.map((variant) => variant.priceMinor!))
        : basePrice;

    if (displayPrice === null || !Number.isSafeInteger(displayPrice)) return null;

    const availableQty = hasVariants
        ? variantDetails.reduce(
            (total, variant) => total + variant.availableQty,
            0,
        )
        : safeQty(productLevelInventory?.availableQty);

    return {
        id: product._id.toString(),
        name: product.name,
        slug: product.slug,
        description: product.description,
        shortDescription: product.shortDescription ?? null,
        category: {
            id: category._id.toString(),
            name: category.name,
            slug: category.slug,
        },
        priceMinor: displayPrice,
        comparePriceMinor: hasVariants
            ? null
            : safePrice(product.comparePriceMinor),
        currency: "BDT" as const,
        availableQty,
        inStock: availableQty > 0,
        hasVariants,
        images: productImages,
        variants: variantDetails,
    };
}

export async function getStoreProductDetails(slug: string) {
    return getCachedStorefrontData(
        `kinzo:cache:storefront:product:${encodeURIComponent(slug)}`,
        20,
        () => loadStoreProductDetails(slug),
    );
}





