
import "server-only";

import { ObjectId, type Document } from "mongodb";
import {
    getCollection,
    runMongoTransaction,
} from "@/lib/database";
import type {
    CreateProductInput,
    UpdateProductInput,
} from "./product-validation.schema";

type ProductDocument = Document & {
    _id: ObjectId;
    name: string;
    slug: string;
    categoryId: ObjectId;
    brandId?: ObjectId | null;
    basePriceMinor: number;
    status: string;
};

export class ProductError extends Error {
    constructor(
        message: string,
        public statusCode: number = 400
    ) {
        super(message);
        this.name = "ProductError";
    }
}

function isDuplicateKeyError(error: unknown) {
    return (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 11000
    );
}

function serializeProduct(product: Document) {
    return {
        ...product,
        _id: product._id.toString(),
        categoryId: product.categoryId?.toString() ?? null,
        brandId: product.brandId?.toString() ?? null,
    };
}

async function assertCategoryExists(categoryId: string) {
    if (!ObjectId.isValid(categoryId)) {
        throw new ProductError("Invalid category ID");
    }

    const categories = await getCollection("categories");

    const category = await categories.findOne({
        _id: new ObjectId(categoryId),
        isActive: true,
    });

    if (!category) {
        throw new ProductError("Category is unavailable", 404);
    }
}

async function assertBrandExists(brandId: string) {
    if (!ObjectId.isValid(brandId)) {
        throw new ProductError("Invalid brand ID");
    }

    const brands = await getCollection("brands");

    const brand = await brands.findOne({
        _id: new ObjectId(brandId),
        isActive: true,
    });

    if (!brand) {
        throw new ProductError("Brand is unavailable", 404);
    }
}


export async function createProduct(input: CreateProductInput) {
    await assertCategoryExists(input.categoryId);

    if (input.brandId) {
        await assertBrandExists(input.brandId);
    }

    const now = new Date();
    const productId = new ObjectId();

    const product: ProductDocument = {
        _id: productId,
        name: input.name,
        slug: input.slug,
        description: input.description,
        shortDescription: input.shortDescription ?? null,
        categoryId: new ObjectId(input.categoryId),
        brandId: input.brandId
            ? new ObjectId(input.brandId)
            : null,
        basePriceMinor: input.basePriceMinor,
        comparePriceMinor: input.comparePriceMinor ?? null,
        currency: "BDT",
        status: input.status,
        isFeatured: input.isFeatured,
        isTopSelling: input.isTopSelling,
        isNewArrival: input.isNewArrival,
        seoTitle: input.seoTitle ?? null,
        seoDescription: input.seoDescription ?? null,
        publishedAt:
            input.status === "PUBLISHED" ? now : null,
        createdAt: now,
        updatedAt: now,
    };

    const variantDocuments = input.variants.map((variant) => ({
        _id: new ObjectId(),
        productId,
        sku: variant.sku,
        variantName: variant.variantName,
        attributes: variant.attributes,
        priceMinor: variant.priceMinor,
        comparePriceMinor: variant.comparePriceMinor ?? null,
        isActive: variant.isActive,
        createdAt: now,
        updatedAt: now,
    }));

    const imageDocuments = input.images.map((image) => ({
        _id: new ObjectId(),
        productId,
        variantId: null,
        imageUrl: image.imageUrl,
        altText: image.altText ?? null,
        sortOrder: image.sortOrder,
        isPrimary: image.isPrimary,
        createdAt: now,
        updatedAt: now,
    }));

    const inventoryDocuments = [
        {
            _id: new ObjectId(),
            productId,
            variantId: null,
            availableQty: input.variants.length > 0
                ? 0
                : input.availableQty,
            reservedQty: 0,
            lowStockAlertAt: input.lowStockAlertAt,
            updatedAt: now,
        },
        ...variantDocuments.map((variant, index) => ({
            _id: new ObjectId(),
            productId,
            variantId: variant._id,
            availableQty: input.variants[index].availableQty,
            reservedQty: 0,
            lowStockAlertAt: input.lowStockAlertAt,
            updatedAt: now,
        })),
    ];

    try {
        await runMongoTransaction(async (session) => {
            const products = await getCollection<ProductDocument>("products");
            const images = await getCollection("product_images");
            const variants = await getCollection("product_variants");
            const inventory = await getCollection("inventory");

            await products.insertOne(product, { session });

            if (imageDocuments.length > 0) {
                await images.insertMany(imageDocuments, { session });
            }

            if (variantDocuments.length > 0) {
                await variants.insertMany(variantDocuments, { session });
            }

            await inventory.insertMany(inventoryDocuments, { session });
        });
    } catch (error) {
        if (isDuplicateKeyError(error)) {
            throw new ProductError(
                "Product slug or variant SKU already exists",
                409
            );
        }

        throw error;
    }

    return {
        ...serializeProduct(product),
        images: imageDocuments,
        variants: variantDocuments,
        inventory: inventoryDocuments,
    };
}


export async function getProducts() {
    const products = await getCollection<ProductDocument>("products");

    const results = await products
        .find({})
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray();

    return results.map(serializeProduct);
}

export async function getPublishedProducts() {
    const products = await getCollection<ProductDocument>("products");

    const results = await products
        .find({ status: "PUBLISHED" })
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray();

    return results.map(serializeProduct);
}

export async function getProductById(productId: string) {
    if (!ObjectId.isValid(productId)) {
        throw new ProductError("Invalid product ID");
    }

    const products = await getCollection<ProductDocument>("products");

    const product = await products.findOne({
        _id: new ObjectId(productId),
    });

    if (!product) {
        throw new ProductError("Product not found", 404);
    }

    return serializeProduct(product);
}

export async function getProductBySlug(slug: string) {
    const products = await getCollection<ProductDocument>("products");

    const product = await products.findOne({
        slug,
        status: "PUBLISHED",
    });

    if (!product) {
        throw new ProductError("Product not found", 404);
    }

    return serializeProduct(product);
}

export async function updateProduct(
    productId: string,
    input: UpdateProductInput
) {
    if (!ObjectId.isValid(productId)) {
        throw new ProductError("Invalid product ID");
    }

    const products = await getCollection<ProductDocument>("products");
    const productObjectId = new ObjectId(productId);

    const existing = await products.findOne({
        _id: productObjectId,
    });

    if (!existing) {
        throw new ProductError("Product not found", 404);
    }

    if (input.categoryId) {
        await assertCategoryExists(input.categoryId);
    }

    if (input.brandId) {
        await assertBrandExists(input.brandId);
    }

    const updateData: Document = {
        updatedAt: new Date(),
    };

    for (const [key, value] of Object.entries(input)) {
        if (key === "categoryId" && typeof value === "string") {
            updateData.categoryId = new ObjectId(value);
        } else if (key === "brandId") {
            updateData.brandId = value
                ? new ObjectId(value as string)
                : null;
        } else {
            updateData[key] = value;
        }
    }

    if (
        input.status === "PUBLISHED" &&
        existing.status !== "PUBLISHED"
    ) {
        updateData.publishedAt = new Date();
    }

    try {
        await products.updateOne(
            { _id: productObjectId },
            { $set: updateData }
        );
    } catch (error) {
        if (isDuplicateKeyError(error)) {
            throw new ProductError("Product slug already exists", 409);
        }

        throw error;
    }

    return getProductById(productId);
}

export async function deleteProduct(productId: string) {
    if (!ObjectId.isValid(productId)) {
        throw new ProductError("Invalid product ID");
    }

    const productObjectId = new ObjectId(productId);

    const products = await getCollection<ProductDocument>("products");
    const existing = await products.findOne({
        _id: productObjectId,
    });

    if (!existing) {
        throw new ProductError("Product not found", 404);
    }

    const orderItems = await getCollection("order_items");

    const hasOrders = await orderItems.findOne({
        productId: productObjectId,
    });

    if (hasOrders) {
        throw new ProductError(
            "This product has order history. Deactivate it instead.",
            409
        );
    }

    await Promise.all([
        products.deleteOne({ _id: productObjectId }),
        (await getCollection("product_images")).deleteMany({
            productId: productObjectId,
        }),
        (await getCollection("product_variants")).deleteMany({
            productId: productObjectId,
        }),
        (await getCollection("inventory")).deleteMany({
            productId: productObjectId,
        }),
    ]);

    return {
        productId,
        message: "Product deleted successfully",
    };
}
