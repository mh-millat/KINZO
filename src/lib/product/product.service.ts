
import "server-only";

import { ObjectId, type Document } from "mongodb";
import {
    getCollection,
    runMongoTransaction,
} from "@/lib/database";
import { writeAdminAuditLog } from "@/lib/admin/admin-audit-log.service";

import { normalizeProductSearchName } from "./product-search";
import type {
    CreateProductInput,
    UpdateProductInput,
} from "./product-validation.schema";

export class ProductError extends Error {
    constructor(
        message: string,
        public statusCode: number = 400,
    ) {
        super(message);
        this.name = "ProductError";
    }
}

type ProductDocument = Document & {
    _id: ObjectId;
    name: string;
    slug: string;
    categoryId: ObjectId;
    brandId?: ObjectId | null;
    basePriceMinor: number;
    currency: string;
    status: string;
};

function toObjectId(value: string): ObjectId {
    if (!ObjectId.isValid(value)) {
        throw new ProductError("Invalid ID", 400);
    }

    return new ObjectId(value);
}

async function validateCategory(categoryId: string) {
    const categories = await getCollection("categories");
    const category = await categories.findOne({
        _id: toObjectId(categoryId),
        isActive: true,
    });

    if (!category) {
        throw new ProductError("Active category not found", 404);
    }

    return category;
}

function validateCategoryVariants(
    category: Document,
    variants: CreateProductInput["variants"],
) {
    const sizeType = category.sizeType ?? "NONE";

    if (sizeType === "NONE") return;

    const configuredSizes = Array.isArray(category.sizes)
        ? category.sizes
            .filter((size): size is string => typeof size === "string")
            .map((size) => size.trim().toUpperCase())
        : [];

    if (configuredSizes.length === 0 || new Set(configuredSizes).size !== configuredSizes.length) {
        throw new ProductError("Category size configuration is invalid");
    }

    if (variants.length === 0) {
        throw new ProductError("Add at least one size variant for this category");
    }

    const selectedSizes = new Set<string>();

    for (const variant of variants) {
        const rawSize = variant.attributes.size;

        if (typeof rawSize !== "string" || !rawSize.trim()) {
            throw new ProductError("Every product variant must have a size");
        }

        const size = rawSize.trim().toUpperCase();

        if (!configuredSizes.includes(size)) {
            throw new ProductError(`Size ${size} is not configured for this category`);
        }

        if (selectedSizes.has(size)) {
            throw new ProductError(`Duplicate product size: ${size}`);
        }

        selectedSizes.add(size);
    }


}

async function validateBrand(brandId?: string | null) {
    if (!brandId) return;

    const brands = await getCollection("brands");

    const brand = await brands.findOne({
        _id: toObjectId(brandId),
        isActive: true,
    });

    if (!brand) {
        throw new ProductError("Active brand not found", 404);
    }
}

export async function createProduct(input: CreateProductInput, userId: string, request: Request) {
    const category = await validateCategory(input.categoryId);
    validateCategoryVariants(category, input.variants);
    await validateBrand(input.brandId);

    const products = await getCollection("products");

    const existingProduct = await products.findOne({
        slug: input.slug,
    });

    if (existingProduct) {
        throw new ProductError("Product slug already exists", 409);
    }

    const now = new Date();
    const productId = new ObjectId();

    const variantDocuments = input.variants.map((variant) => ({
        _id: new ObjectId(),
        productId,
        sku: variant.sku.trim().toUpperCase(),
        variantName: variant.variantName,
        attributes: typeof variant.attributes.size === "string"
            ? { ...variant.attributes, size: variant.attributes.size.trim().toUpperCase() }
            : variant.attributes,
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
        publicId: image.publicId ?? null,
        uploadedBy: image.publicId ? userId : null,
        altText: image.altText ?? null,
        sortOrder: image.sortOrder,
        isPrimary: image.isPrimary,
        createdAt: now,
        updatedAt: now,
    }));

    const inventoryDocuments =
        variantDocuments.length > 0
            ? variantDocuments.map((variant, index) => ({
                _id: new ObjectId(),
                productId,
                variantId: variant._id,
                availableQty: input.variants[index].availableQty,
                reservedQty: 0,
                lowStockAlertAt: input.lowStockAlertAt,
                updatedAt: now,
            }))
            : [
                {
                    _id: new ObjectId(),
                    productId,
                    variantId: null,
                    availableQty: input.availableQty,
                    reservedQty: 0,
                    lowStockAlertAt: input.lowStockAlertAt,
                    updatedAt: now,
                },
            ];

    const productDocument = {
        _id: productId,
        name: input.name,
        nameSearch: normalizeProductSearchName(input.name),
        slug: input.slug,
        description: input.description,
        shortDescription: input.shortDescription ?? null,
        categoryId: toObjectId(input.categoryId),
        brandId: input.brandId ? toObjectId(input.brandId) : null,
        basePriceMinor: input.basePriceMinor,
        comparePriceMinor: input.comparePriceMinor ?? null,
        currency: "BDT",
        status: input.status,
        isFeatured: input.isFeatured,
        isTopSelling: input.isTopSelling,
        isNewArrival: input.isNewArrival,
        isFlashSale: input.isFlashSale,
        seoTitle: input.seoTitle ?? null,
        seoDescription: input.seoDescription ?? null,
        publishedAt: input.status === "PUBLISHED" ? now : null,
        createdAt: now,
        updatedAt: now,
        orderLockVersion: 0,
    };

    try {
        await runMongoTransaction(async (session) => {
            const categories = await getCollection("categories");
            const categoryLock = await categories.updateOne(
                {
                    _id: productDocument.categoryId,
                    isActive: true,
                },
                { $inc: { productCreateLockVersion: 1 } },
                { session },
            );

            if (categoryLock.matchedCount !== 1) {
                throw new ProductError("Active category not found", 404);
            }

            const category = await categories.findOne(
                {
                    _id: productDocument.categoryId,
                    isActive: true,
                },
                { session },
            );

            if (!category) {
                throw new ProductError("Active category not found", 404);
            }

if (productDocument.brandId) {
                const brands = await getCollection("brands");
                const brand = await brands.findOne(
                    {
                        _id: productDocument.brandId,
                        isActive: true,
                    },
                    { session },
                );

                if (!brand) {
                    throw new ProductError("Active brand not found", 404);
                }
            }

            await products.insertOne(productDocument, { session });

            if (variantDocuments.length > 0) {
                const variants = await getCollection("product_variants");
                await variants.insertMany(variantDocuments, { session });
            }

            if (imageDocuments.length > 0) {
                const images = await getCollection("product_images");
                await images.insertMany(imageDocuments, { session });
            }

            const inventory = await getCollection("inventory");
            await inventory.insertMany(inventoryDocuments, { session });
            await writeAdminAuditLog({ actorUserId: userId, action: "PRODUCT_CREATED", resourceType: "PRODUCT", resourceId: productId.toString(), description: "Product created", request, session });
        });

        return {
            ...productDocument,
            _id: productId.toString(),
        };
    } catch (error) {
        if (error instanceof ProductError) {
            throw error;
        }

        if (
            error instanceof Error &&
            "code" in error &&
            error.code === 11000
        ) {
            throw new ProductError(
                "Product slug or SKU already exists",
                409,
            );
        }

        throw error;
    }
}

export async function getProducts() {
    const products = await getCollection("products");

    return products
        .find({})
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray();
}

export async function getPublishedProducts() {
    const products = await getCollection("products");

    return products
        .find({ status: "PUBLISHED", currency: "BDT" })
        .sort({ createdAt: -1 })
        .toArray();
}

export async function getProductById(productId: string) {
    const products = await getCollection("products");

    const product = await products.findOne({
        _id: toObjectId(productId),
    });

    if (!product) {
        throw new ProductError("Product not found", 404);
    }

    return product;
}

export async function getAdminProductDetails(productId: string) {
    const product = await getProductById(productId);
    const id = product._id;

    const [imagesCollection, variantsCollection, inventoryCollection] =
        await Promise.all([
            getCollection("product_images"),
            getCollection("product_variants"),
            getCollection("inventory"),
        ]);

    const [images, variants, inventory] = await Promise.all([
        imagesCollection.find({ productId: id }).sort({ sortOrder: 1 }).toArray(),
        variantsCollection.find({ productId: id }).sort({ createdAt: -1 }).toArray(),
        inventoryCollection.find({ productId: id }).toArray(),
    ]);

    return {
        ...product,
        _id: id.toString(),
        categoryId: product.categoryId.toString(),
        brandId: product.brandId?.toString() ?? null,
        images: images.map((image) => ({
            ...image,
            _id: image._id.toString(),
            productId: image.productId.toString(),
            variantId: image.variantId?.toString() ?? null,
        })),
        variants: variants.map((variant) => ({
            ...variant,
            _id: variant._id.toString(),
            productId: variant.productId.toString(),
        })),
        inventory: inventory.map((stock) => ({
            ...stock,
            _id: stock._id.toString(),
            productId: stock.productId.toString(),
            variantId: stock.variantId?.toString() ?? null,
        })),
    };
}
export async function getProductBySlug(slug: string) {
    const products = await getCollection("products");

    const product = await products.findOne({
        slug,
        status: "PUBLISHED",
    });

    if (!product) {
        throw new ProductError("Product not found", 404);
    }

    return product;
}

export async function updateProduct(
    productId: string,
    input: UpdateProductInput,
    userId: string,
    request: Request,
) {
    const products = await getCollection("products");
    const productImages = await getCollection("product_images");
    const _id = toObjectId(productId);

    const existing = await products.findOne({ _id });

    if (!existing) {
        throw new ProductError("Product not found", 404);
    }

    const { images: requestedImages, applyPriceToActiveVariants, ...productFields } = input;

    const finalBasePrice = input.basePriceMinor ?? existing.basePriceMinor;
    const finalComparePrice =
        input.comparePriceMinor !== undefined
            ? input.comparePriceMinor
            : existing.comparePriceMinor;

    if (
        finalComparePrice !== null &&
        finalComparePrice !== undefined &&
        finalComparePrice <= finalBasePrice
    ) {
        throw new ProductError(
            "Compare price must be greater than base price",
            422,
        );
    }

    if (input.categoryId) {
        await validateCategory(input.categoryId);
    }

    if (input.brandId !== undefined) {
        await validateBrand(input.brandId);
    }

    if (input.slug && input.slug !== existing.slug) {
        const duplicate = await products.findOne({
            slug: input.slug,
            _id: { $ne: _id },
        });

        if (duplicate) {
            throw new ProductError("Product slug already exists", 409);
        }
    }

    const updateData: Document = {
        ...productFields,
        updatedAt: new Date(),
    };

    if (input.name !== undefined) {
        updateData.nameSearch = normalizeProductSearchName(input.name);
    }

    if (input.categoryId) {
        updateData.categoryId = toObjectId(input.categoryId);
    }

    if (input.brandId !== undefined) {
        updateData.brandId = input.brandId
            ? toObjectId(input.brandId)
            : null;
    }

    try {
        return await runMongoTransaction(async (session) => {
            const categories = await getCollection("categories");
            const oldCategoryId = existing.categoryId as ObjectId;
            const newCategoryId = (updateData.categoryId ?? existing.categoryId) as ObjectId;
            
            if (oldCategoryId.equals(newCategoryId)) {
                const categoryLock = await categories.updateOne(
                    {
                        _id: newCategoryId,
                        ...(input.categoryId !== undefined ? { isActive: true } : {}),
                    },
                    { $inc: { productCreateLockVersion: 1 } },
                    { session },
                );
            
                if (categoryLock.matchedCount !== 1) {
                    throw new ProductError("Category not found or inactive", 404);
                }
            } else {
                const oldCategoryLock = await categories.updateOne(
                    { _id: oldCategoryId },
                    { $inc: { productCreateLockVersion: 1 } },
                    { session },
                );
            
                if (oldCategoryLock.matchedCount !== 1) {
                    throw new ProductError("Existing category not found", 409);
                }
            
                const newCategoryLock = await categories.updateOne(
                    { _id: newCategoryId, isActive: true },
                    { $inc: { productCreateLockVersion: 1 } },
                    { session },
                );
            
                if (newCategoryLock.matchedCount !== 1) {
                    throw new ProductError("Active category not found", 404);
                }
            }
            const removedImages: Document[] = [];

            await products.updateOne(
                { _id },
                { $set: updateData },
                { session },
            );

            if (
                applyPriceToActiveVariants &&
                (input.basePriceMinor !== undefined || input.comparePriceMinor !== undefined)
            ) {
                const productVariants = await getCollection("product_variants");
                await productVariants.updateMany(
                    { productId: _id, isActive: true },
                    {
                        $set: {
                            priceMinor: finalBasePrice,
                            comparePriceMinor: finalComparePrice ?? null,
                            updatedAt: new Date(),
                        },
                    },
                    { session },
                );
            }

            if (requestedImages !== undefined) {
                const currentImages = await productImages.find(
                    { productId: _id, variantId: null },
                    { session },
                ).toArray();

                const currentById = new Map(
                    currentImages.map((image) => [
                        image._id.toString(),
                        image,
                    ]),
                );

                const retainedIds = requestedImages
                    .filter((image) => "id" in image)
                    .map((image) => image.id);

                for (const id of retainedIds) {
                    if (!currentById.has(id)) {
                        throw new ProductError(
                            "An image does not belong to this product",
                            422,
                        );
                    }
                }

                for (const image of requestedImages) {
                    if ("id" in image) {
                        await productImages.updateOne(
                            {
                                _id: new ObjectId(image.id),
                                productId: _id,
                                variantId: null,
                            },
                            {
                                $set: {
                                    altText: image.altText ?? null,
                                    sortOrder: image.sortOrder,
                                    isPrimary: image.isPrimary,
                                    updatedAt: new Date(),
                                },
                            },
                            { session },
                        );
                    } else {
                        await productImages.insertOne(
                            {
                                _id: new ObjectId(),
                                productId: _id,
                                variantId: null,
                                imageUrl: image.imageUrl,
                                publicId: image.publicId ?? null,
                                uploadedBy: image.publicId ? userId : null,
                                altText: image.altText ?? null,
                                sortOrder: image.sortOrder,
                                isPrimary: image.isPrimary,
                                createdAt: new Date(),
                                updatedAt: new Date(),
                            },
                            { session },
                        );
                    }
                }

                const retainedObjectIds = retainedIds.map(
                    (id) => new ObjectId(id),
                );

                const removed = currentImages.filter(
                    (image) =>
                        !retainedObjectIds.some((id) =>
                            id.equals(image._id),
                        ),
                );

                if (removed.length > 0) {
                    removedImages.push(...removed);

                    await productImages.deleteMany(
                        {
                            _id: { $in: removed.map((image) => image._id) },
                            productId: _id,
                            variantId: null,
                        },
                        { session },
                    );
                }
            }

            const product = await products.findOne({ _id }, { session });
            await writeAdminAuditLog({ actorUserId: userId, action: "PRODUCT_UPDATED", resourceType: "PRODUCT", resourceId: productId, description: "Product updated", request, session });

            return { product, removedImages };
        });
    } catch (error) {
        if (
            error instanceof Error &&
            "code" in error &&
            error.code === 11000
        ) {
            throw new ProductError("Product slug already exists", 409);
        }

        throw error;
    }
}
export async function deleteProduct(productId: string, userId: string, request: Request) {
    const _id = toObjectId(productId);

    await runMongoTransaction(async (session) => {
        const products = await getCollection("products");

        const lockResult = await products.updateOne(
            { _id },
            { $inc: { orderLockVersion: 1 } },
            { session },
        );

        if (lockResult.matchedCount !== 1) {
            throw new ProductError("Product not found", 404);
        }

        const orderItems = await getCollection("order_items");
        const hasOrders = await orderItems.findOne(
            { productId: _id },
            { session },
        );

        if (hasOrders) {
            throw new ProductError(
                "This product has order history and cannot be deleted",
                409,
            );
        }

        const deleteResult = await products.deleteOne({ _id }, { session });

        if (deleteResult.deletedCount !== 1) {
            throw new ProductError("Product could not be deleted", 409);
        }

        const variants = await getCollection("product_variants");
        await variants.deleteMany({ productId: _id }, { session });

        const images = await getCollection("product_images");
        await images.deleteMany({ productId: _id }, { session });

        const inventory = await getCollection("inventory");
        await inventory.deleteMany({ productId: _id }, { session });
        await writeAdminAuditLog({ actorUserId: userId, action: "PRODUCT_DELETED", resourceType: "PRODUCT", resourceId: productId, description: "Product deleted", request, session });
    });

    return { deleted: true };
}
export async function searchPublishedProductsForCoupon(input: {
    search?: string;
    categoryId?: string;
    page: number;
    limit: number;
}) {
    if (
        !Number.isSafeInteger(input.page) ||
        input.page < 1 ||
        !Number.isSafeInteger(input.limit) ||
        input.limit < 1 ||
        input.limit > 50
    ) {
        throw new ProductError("Invalid pagination parameters");
    }

    const query: Document = {
        status: "PUBLISHED",
        currency: "BDT",
    };

    if (input.categoryId) {
        if (!ObjectId.isValid(input.categoryId)) {
            throw new ProductError("Invalid category ID");
        }

        query.categoryId = new ObjectId(input.categoryId);
    }

    const search = input.search?.trim();

    if (search) {
        if (search.length > 100) {
            throw new ProductError("Search query is too long");
        }

        const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        query.$or = [
            { name: { $regex: escaped, $options: "i" } },
            { slug: { $regex: escaped, $options: "i" } },
        ];
    }

    const products = await getCollection<ProductDocument>("products");
    const skip = (input.page - 1) * input.limit;

    const [total, documents] = await Promise.all([
        products.countDocuments(query),
        products.find(query)
            .project({
                name: 1,
                slug: 1,
                categoryId: 1,
                basePriceMinor: 1,
                currency: 1,
            })
            .sort({ name: 1, _id: 1 })
            .skip(skip)
            .limit(input.limit)
            .toArray(),
    ]);

    const productIds = documents.map((product) => product._id);
    const images = productIds.length
        ? await (await getCollection("product_images"))
            .find({
                productId: { $in: productIds },
                isPrimary: true,
            })
            .project({ productId: 1, imageUrl: 1, sortOrder: 1 })
            .sort({ sortOrder: 1 })
            .toArray()
        : [];

    const imageMap = new Map<string, string>();

    for (const image of images) {
        const key = image.productId.toString();

        if (!imageMap.has(key) && typeof image.imageUrl === "string") {
            imageMap.set(key, image.imageUrl);
        }
    }

    return {
        data: documents.map((product) => ({
            id: product._id.toString(),
            name: product.name,
            slug: product.slug,
            categoryId: product.categoryId.toString(),
            basePriceMinor: product.basePriceMinor,
            currency: product.currency,
            imageUrl: imageMap.get(product._id.toString()) ?? null,
        })),
        pagination: {
            page: input.page,
            limit: input.limit,
            total,
            totalPages: Math.ceil(total / input.limit),
        },
    };
}




export async function bulkUpdateProductFlashSale(
    productIds: string[],
    isFlashSale: boolean,
    userId: string,
    request: Request,
) {
    if (productIds.length === 0 || productIds.length > 100) {
        throw new ProductError("Select between 1 and 100 products", 400);
    }

    const objectIds = productIds.map(toObjectId);
    const products = await getCollection("products");

    const result = await products.updateMany(
        { _id: { $in: objectIds } },
        {
            $set: {
                isFlashSale,
                updatedAt: new Date(),
            },
        },
    );

    await writeAdminAuditLog({
        actorUserId: userId,
        action: "PRODUCT_FLASH_SALE_UPDATED",
        resourceType: "PRODUCT",
        resourceId: productIds.join(",").slice(0, 120),
        description: `${isFlashSale ? "Added" : "Removed"} ${result.modifiedCount} product(s) ${isFlashSale ? "to" : "from"} Flash Sale`,
        request,
    });

    return {
        matchedCount: result.matchedCount,
        modifiedCount: result.modifiedCount,
        isFlashSale,
    };
}
