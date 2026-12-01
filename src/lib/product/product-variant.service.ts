
import "server-only";

import { ObjectId, type Document } from "mongodb";
import { getCollection, runMongoTransaction } from "@/lib/database";
import { writeAdminAuditLog } from "@/lib/admin/admin-audit-log.service";
import { ProductError } from "./product.service";

import type {
    CreateProductVariantInput,
    UpdateProductVariantInput,
} from "./product-variant-validation.schema";

type VariantDocument = Document & {
    _id: ObjectId;
    productId: ObjectId;
    sku: string;
    variantName: string;
    attributes: Record<string, unknown>;
    priceMinor: number;
    comparePriceMinor: number | null;
    isActive: boolean;
};

function toObjectId(value: string): ObjectId {
    if (!ObjectId.isValid(value)) {
        throw new ProductError("Invalid ID", 400);
    }

    return new ObjectId(value);
}

function isDuplicateKeyError(error: unknown): boolean {
    return (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 11000
    );
}

export async function getProductVariants(
    productId: string,
    includeInactive = false,
) {
    const id = toObjectId(productId);

    const products = await getCollection("products");
    const product = await products.findOne(
        includeInactive
            ? { _id: id }
            : { _id: id, status: "PUBLISHED", currency: "BDT" },
    );

    if (!product) {
        throw new ProductError("Product not found", 404);
    }

    const variants = await getCollection<VariantDocument>(
        "product_variants",
    );

    const filter = includeInactive
        ? { productId: id }
        : { productId: id, isActive: true };

    return variants
        .find(filter)
        .sort({ createdAt: -1 })
        .toArray();
}

export async function createProductVariant(
    productId: string,
    adminId: string,
    input: CreateProductVariantInput,
    request: Request,
) {
    const productObjectId = toObjectId(productId);
    const adminObjectId = toObjectId(adminId);
    const normalizedSku = input.sku.trim().toUpperCase();

    const variantId = new ObjectId();
    const now = new Date();

    try {
        return await runMongoTransaction(async (session) => {
            const products = await getCollection("products");
            const variants = await getCollection<VariantDocument>(
                "product_variants",
            );
            const inventory = await getCollection("inventory");
            const movements = await getCollection("stock_movements");

            const product = await products.findOne(
                { _id: productObjectId },
                { session },
            );

            if (!product) {
                throw new ProductError("Product not found", 404);
            }

            // Serialize concurrent variant creation for this product.
            const productUpdate = await products.updateOne(
                { _id: productObjectId },
                { $set: { updatedAt: now } },
                { session },
            );

            if (productUpdate.matchedCount !== 1) {
                throw new ProductError("Product not found", 404);
            }

            const duplicateSku = await variants.findOne(
                { sku: normalizedSku },
                { session },
            );

            if (duplicateSku) {
                throw new ProductError("Variant SKU already exists", 409);
            }

            const existingVariants = await variants.countDocuments(
                { productId: productObjectId },
                { session },
            );

            const productInventory = await inventory.findOne(
                {
                    productId: productObjectId,
                    variantId: null,
                },
                { session },
            );

            let transferredQty = 0;

            if (existingVariants === 0 && productInventory) {
                if (productInventory.reservedQty > 0) {
                    throw new ProductError(
                        "Cannot create the first variant while product stock is reserved by pending orders",
                        409,
                    );
                }

                transferredQty = productInventory.availableQty ?? 0;

                await inventory.deleteOne(
                    {
                        _id: productInventory._id,
                        availableQty: transferredQty,
                        reservedQty: 0,
                    },
                    { session },
                );
            } else if (existingVariants > 0 && productInventory) {
                if (
                    (productInventory.availableQty ?? 0) > 0 ||
                    (productInventory.reservedQty ?? 0) > 0
                ) {
                    throw new ProductError(
                        "Unexpected product-level inventory exists for a variant-based product",
                        409,
                    );
                }

                await inventory.deleteOne(
                    { _id: productInventory._id },
                    { session },
                );
            }

            const variant = {
                _id: variantId,
                productId: productObjectId,
                sku: normalizedSku,
                variantName: input.variantName,
                attributes: input.attributes,
                priceMinor: input.priceMinor,
                comparePriceMinor: input.comparePriceMinor ?? null,
                isActive: input.isActive,
                createdAt: now,
                updatedAt: now,
            };

            await variants.insertOne(variant, { session });

            const initialQty = input.availableQty;
            const totalAvailableQty = transferredQty + initialQty;

            await inventory.insertOne(
                {
                    _id: new ObjectId(),
                    productId: productObjectId,
                    variantId,
                    availableQty: totalAvailableQty,
                    reservedQty: 0,
                    lowStockAlertAt: input.lowStockAlertAt,
                    updatedAt: now,
                },
                { session },
            );

            if (transferredQty > 0) {
                await movements.insertMany(
                    [
                        {
                            _id: new ObjectId(),
                            productId: productObjectId,
                            variantId: null,
                            movementType: "TRANSFER_OUT",
                            quantity: transferredQty,
                            referenceId: variantId,
                            note: "Stock transferred from product-level inventory",
                            createdBy: adminObjectId,
                            createdAt: now,
                        },
                        {
                            _id: new ObjectId(),
                            productId: productObjectId,
                            variantId,
                            movementType: "TRANSFER_IN",
                            quantity: transferredQty,
                            referenceId: variantId,
                            note: "Stock received from product-level inventory",
                            createdBy: adminObjectId,
                            createdAt: now,
                        },
                    ],
                    { session },
                );
            }

            await writeAdminAuditLog({ actorUserId: adminId, action: "PRODUCT_VARIANT_CREATED", resourceType: "PRODUCT_VARIANT", resourceId: variantId.toString(), description: "Product variant created", request, metadata: { productId }, session });

            if (initialQty > 0) {
                await movements.insertOne(
                    {
                        _id: new ObjectId(),
                        productId: productObjectId,
                        variantId,
                        movementType: "INITIAL",
                        quantity: initialQty,
                        referenceId: variantId,
                        note: "Initial variant stock",
                        createdBy: adminObjectId,
                        createdAt: now,
                    },
                    { session },
                );
            }

            return {
                ...variant,
                availableQty: totalAvailableQty,
                lowStockAlertAt: input.lowStockAlertAt,
                transferredQty,
                initialQty,
            };
        });
    } catch (error) {
        if (isDuplicateKeyError(error)) {
            throw new ProductError("Variant SKU already exists", 409);
        }

        throw error;
    }
}

export async function updateProductVariant(
    productId: string,
    variantId: string,
    input: UpdateProductVariantInput,
    adminId: string,
    request: Request,
) {
    const productObjectId = toObjectId(productId);
    const variantObjectId = toObjectId(variantId);

    try {
        return await runMongoTransaction(async (session) => {
            const products = await getCollection("products");
            const variants = await getCollection<VariantDocument>(
                "product_variants",
            );

            const product = await products.findOne(
                { _id: productObjectId },
                { session },
            );

            if (!product) {
                throw new ProductError("Product not found", 404);
            }

            const existing = await variants.findOne(
                {
                    _id: variantObjectId,
                    productId: productObjectId,
                },
                { session },
            );

            if (!existing) {
                throw new ProductError("Variant not found", 404);
            }

            const finalPrice = input.priceMinor ?? existing.priceMinor;

            const finalComparePrice =
                input.comparePriceMinor !== undefined
                    ? input.comparePriceMinor
                    : existing.comparePriceMinor;

            if (
                finalComparePrice !== null &&
                finalComparePrice !== undefined &&
                finalComparePrice <= finalPrice
            ) {
                throw new ProductError(
                    "Compare price must be greater than variant price",
                    422,
                );
            }

            if (input.sku) {
                const duplicateSku = await variants.findOne(
                    {
                        sku: input.sku,
                        _id: { $ne: variantObjectId },
                    },
                    { session },
                );

                if (duplicateSku) {
                    throw new ProductError("Variant SKU already exists", 409);
                }
            }

            const updateResult = await variants.updateOne(
                {
                    _id: variantObjectId,
                    productId: productObjectId,
                },
                {
                    $set: {
                        ...input,
                        updatedAt: new Date(),
                    },
                },
                { session },
            );

            if (updateResult.matchedCount !== 1) {
                throw new ProductError("Variant not found", 404);
            }
            await writeAdminAuditLog({ actorUserId: adminId, action: "PRODUCT_VARIANT_UPDATED", resourceType: "PRODUCT_VARIANT", resourceId: variantId, description: "Product variant updated", request, metadata: { productId }, session });

            return variants.findOne(
                {
                    _id: variantObjectId,
                    productId: productObjectId,
                },
                { session },
            );
        });
    } catch (error) {
        if (isDuplicateKeyError(error)) {
            throw new ProductError("Variant SKU already exists", 409);
        }

        throw error;
    }
}

export async function deleteProductVariant(
    productId: string,
    variantId: string,
    adminId: string,
    request: Request,
) {
    const productObjectId = toObjectId(productId);
    const variantObjectId = toObjectId(variantId);

    return runMongoTransaction(async (session) => {
        const products = await getCollection("products");
        const variants = await getCollection<VariantDocument>(
            "product_variants",
        );
        const inventory = await getCollection("inventory");
        const orderItems = await getCollection("order_items");
        const cartItems = await getCollection("cart_items");
        const movements = await getCollection("stock_movements");
        const images = await getCollection("product_images");

        const product = await products.findOne(
            { _id: productObjectId },
            { session },
        );

        if (!product) {
            throw new ProductError("Product not found", 404);
        }

        const variant = await variants.findOne(
            {
                _id: variantObjectId,
                productId: productObjectId,
            },
            { session },
        );

        if (!variant) {
            throw new ProductError("Variant not found", 404);
        }

        const orderReference = await orderItems.findOne(
            { variantId: variantObjectId },
            { session },
        );

        const cartReference = await cartItems.findOne(
            { variantId: variantObjectId },
            { session },
        );

        const stockMovement = await movements.findOne(
            { variantId: variantObjectId },
            { session },
        );

        const stock = await inventory.findOne(
            {
                productId: productObjectId,
                variantId: variantObjectId,
            },
            { session },
        );

        const hasStock =
            (stock?.availableQty ?? 0) > 0 ||
            (stock?.reservedQty ?? 0) > 0;

        if (orderReference || cartReference || stockMovement || hasStock) {
            await variants.updateOne(
                { _id: variantObjectId },
                {
                    $set: {
                        isActive: false,
                        updatedAt: new Date(),
                    },
                },
                { session },
            );
            await writeAdminAuditLog({ actorUserId: adminId, action: "PRODUCT_VARIANT_DEACTIVATED", resourceType: "PRODUCT_VARIANT", resourceId: variantId, description: "Product variant deactivated because it has existing references or stock", request, metadata: { productId }, session });

            return {
                deleted: false,
                deactivated: true,
                message:
                    "Variant has existing references or stock and was deactivated instead",
            };
        }

        await images.deleteMany(
            {
                productId: productObjectId,
                variantId: variantObjectId,
            },
            { session },
        );

        if (stock) {
            await inventory.deleteOne(
                { _id: stock._id },
                { session },
            );
        }

        await variants.deleteOne(
            {
                _id: variantObjectId,
                productId: productObjectId,
            },
            { session },
        );
        await writeAdminAuditLog({ actorUserId: adminId, action: "PRODUCT_VARIANT_DELETED", resourceType: "PRODUCT_VARIANT", resourceId: variantId, description: "Product variant deleted", request, metadata: { productId }, session });

        return {
            deleted: true,
            deactivated: false,
            message: "Variant deleted successfully",
        };
    });
}
