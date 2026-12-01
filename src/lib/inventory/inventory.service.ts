
import "server-only";

import { ObjectId, type Document } from "mongodb";
import {
    getCollection,
    runMongoTransaction,
} from "@/lib/database";

import type {
    InventoryAdjustmentInput,
} from "./inventory-validation.schema";

export class InventoryError extends Error {
    constructor(
        message: string,
        public statusCode = 400,
    ) {
        super(message);
        this.name = "InventoryError";
    }
}

type InventoryDocument = Document & {
    _id: ObjectId;
    productId: ObjectId;
    variantId: ObjectId | null;
    availableQty: number;
    reservedQty: number;
    lowStockAlertAt: number;
    updatedAt: Date;
};

function toObjectId(value: string): ObjectId {
    if (!ObjectId.isValid(value)) {
        throw new InventoryError("Invalid ID");
    }

    return new ObjectId(value);
}

export async function getInventoryList() {
    const inventory = await getCollection<InventoryDocument>("inventory");

    const records = await inventory
        .find({})
        .sort({ updatedAt: -1 })
        .limit(200)
        .toArray();

    const productIds = [
        ...new Map(records.map((record) => [
            record.productId.toString(),
            record.productId,
        ])).values(),
    ];

    const variantIds = [
        ...new Map(records.flatMap((record) =>
            record.variantId
                ? [[record.variantId.toString(), record.variantId] as const]
                : []
        )).values(),
    ];

    const products = await getCollection("products");
    const variants = await getCollection("product_variants");

    const [productRecords, variantRecords] = await Promise.all([
        productIds.length
            ? products.find({ _id: { $in: productIds } }).toArray()
            : Promise.resolve([]),
        variantIds.length
            ? variants.find({ _id: { $in: variantIds } }).toArray()
            : Promise.resolve([]),
    ]);

    const productMap = new Map(
        productRecords.map((product) => [product._id.toString(), product])
    );
    const variantMap = new Map(
        variantRecords.map((variant) => [variant._id.toString(), variant])
    );

    return records.map((record) => {
        const product = productMap.get(record.productId.toString());
        const variant = record.variantId
            ? variantMap.get(record.variantId.toString())
            : null;

        const validVariant =
            variant &&
            variant.productId.toString() === record.productId.toString()
                ? variant
                : null;

        return {
            inventoryId: record._id.toString(),
            productId: record.productId.toString(),
            productName: product?.name ?? "Unknown product",
            productSlug: product?.slug ?? null,
            variantId: record.variantId?.toString() ?? null,
            variantName: validVariant?.variantName ?? null,
            sku: validVariant?.sku ?? null,
            availableQty: record.availableQty,
            reservedQty: record.reservedQty,
            totalStock: record.availableQty + record.reservedQty,
            lowStockAlertAt: record.lowStockAlertAt,
            isLowStock: record.availableQty <= record.lowStockAlertAt,
            updatedAt: record.updatedAt,
        };
    });
}

export async function getInventoryByProduct(
    productId: string,
) {
    const productObjectId = toObjectId(productId);
    const products = await getCollection("products");

    const product = await products.findOne({ _id: productObjectId });

    if (!product) {
        throw new InventoryError("Product not found", 404);
    }

    const inventory = await getCollection<InventoryDocument>("inventory");
    const records = await inventory
        .find({ productId: productObjectId })
        .sort({ updatedAt: -1 })
        .toArray();

    const variantIds = [
        ...new Map(records.flatMap((record) =>
            record.variantId
                ? [[record.variantId.toString(), record.variantId] as const]
                : []
        )).values(),
    ];

    const variants = await getCollection("product_variants");
    const variantRecords = variantIds.length
        ? await variants.find({
            _id: { $in: variantIds },
            productId: productObjectId,
        }).toArray()
        : [];

    const variantMap = new Map(
        variantRecords.map((variant) => [variant._id.toString(), variant])
    );

    const result = records.map((record) => {
        const variant = record.variantId
            ? variantMap.get(record.variantId.toString())
            : null;

        return {
            inventoryId: record._id.toString(),
            productId: productObjectId.toString(),
            productName: product.name,
            variantId: record.variantId?.toString() ?? null,
            variantName: variant?.variantName ?? null,
            sku: variant?.sku ?? null,
            availableQty: record.availableQty,
            reservedQty: record.reservedQty,
            totalStock: record.availableQty + record.reservedQty,
            lowStockAlertAt: record.lowStockAlertAt,
            isLowStock: record.availableQty <= record.lowStockAlertAt,
            updatedAt: record.updatedAt,
        };
    });

    return {
        productId: productObjectId.toString(),
        productName: product.name,
        inventory: result,
    };
}

export async function adjustInventory(
    productId: string,
    adminId: string,
    input: InventoryAdjustmentInput,
) {
    const productObjectId = toObjectId(productId);
    const adminObjectId = toObjectId(adminId);

    return runMongoTransaction(async (session) => {
        const products = await getCollection("products");

        const product = await products.findOne(
            { _id: productObjectId },
            { session },
        );

        if (!product) {
            throw new InventoryError("Product not found", 404);
        }

        const variantId = input.variantId
            ? toObjectId(input.variantId)
            : null;

        if (variantId) {
            const variants = await getCollection("product_variants");

            const variant = await variants.findOne(
                {
                    _id: variantId,
                    productId: productObjectId,
                },
                { session },
            );

            if (!variant) {
                throw new InventoryError(
                    "Product variant not found",
                    404,
                );
            }
        } else {
            const variants = await getCollection("product_variants");

            const hasVariants = await variants.findOne(
                { productId: productObjectId },
                { session },
            );

            if (hasVariants) {
                throw new InventoryError(
                    "Variant ID is required for this product",
                    422,
                );
            }
        }

        const inventory =
            await getCollection<InventoryDocument>("inventory");

        const record = await inventory.findOne(
            {
                productId: productObjectId,
                variantId,
            },
            { session },
        );

        if (!record) {
            throw new InventoryError(
                "Inventory record not found",
                404,
            );
        }

        let newAvailableQty = record.availableQty;

        if (input.adjustmentType === "ADD") {
            newAvailableQty += input.quantity;
        }

        if (input.adjustmentType === "REMOVE") {
            if (record.availableQty < input.quantity) {
                throw new InventoryError(
                    "Insufficient available stock",
                    409,
                );
            }

            newAvailableQty -= input.quantity;
        }

        if (input.adjustmentType === "SET") {
            newAvailableQty = input.quantity;
        }

        if (
            !Number.isSafeInteger(newAvailableQty) ||
            newAvailableQty < 0 ||
            newAvailableQty > 2_147_483_647
        ) {
            throw new InventoryError(
                "Invalid resulting stock quantity",
            );
        }

        const movementQuantity =
            input.adjustmentType === "REMOVE"
                ? -input.quantity
                : input.adjustmentType === "ADD"
                    ? input.quantity
                    : newAvailableQty - record.availableQty;

        if (movementQuantity === 0) {
            throw new InventoryError(
                "Stock quantity is unchanged",
            );
        }

        const now = new Date();

        const updateResult = await inventory.updateOne(
            {
                _id: record._id,
                availableQty: record.availableQty,
                reservedQty: record.reservedQty,
            },
            {
                $set: {
                    availableQty: newAvailableQty,
                    updatedAt: now,
                },
            },
            { session },
        );

        if (updateResult.modifiedCount !== 1) {
            throw new InventoryError(
                "Inventory changed concurrently. Please retry",
                409,
            );
        }

        const movements = await getCollection("stock_movements");

        await movements.insertOne(
            {
                _id: new ObjectId(),
                productId: productObjectId,
                variantId,
                movementType: input.adjustmentType,
                quantity: movementQuantity,
                referenceId: null,
                note: input.note ?? null,
                createdBy: adminObjectId,
                createdAt: now,
            },
            { session },
        );

        return {
            productId: productObjectId.toString(),
            variantId: variantId?.toString() ?? null,
            adjustmentType: input.adjustmentType,
            previousAvailableQty: record.availableQty,
            availableQty: newAvailableQty,
            reservedQty: record.reservedQty,
            movementQuantity,
        };
    });
}



type StockMovementDocument = Document & {
    _id: ObjectId;
    productId: ObjectId;
    variantId: ObjectId | null;
    movementType: string;
    quantity: number;
    referenceId: ObjectId | null;
    note: string | null;
    createdBy: ObjectId;
    createdAt: Date;
};

export async function getStockMovementHistory(
    productId: string,
    page = 1,
    limit = 20,
) {
    const productObjectId = toObjectId(productId);

    if (
        !Number.isInteger(page) ||
        page < 1 ||
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > 100
    ) {
        throw new InventoryError("Invalid pagination parameters");
    }

    const products = await getCollection("products");

    const product = await products.findOne({
        _id: productObjectId,
    });

    if (!product) {
        throw new InventoryError("Product not found", 404);
    }

    const movements =
        await getCollection<StockMovementDocument>("stock_movements");

    const filter = {
        productId: productObjectId,
    };

    const total = await movements.countDocuments(filter);

    const records = await movements
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray();

    const users = await getCollection("users");
    const variants = await getCollection("product_variants");

    const userIds = [
        ...new Map(
            records.map((record) => [
                record.createdBy.toString(),
                record.createdBy,
            ])
        ).values(),
    ];

    const variantIds = [
        ...new Map(
            records.flatMap((record) =>
                record.variantId
                    ? [[record.variantId.toString(), record.variantId] as const]
                    : []
            )
        ).values(),
    ];

    const [adminRecords, variantRecords] = await Promise.all([
        userIds.length
            ? users.find(
                { _id: { $in: userIds } },
                {
                    projection: {
                        firstName: 1,
                        lastName: 1,
                        email: 1,
                    },
                },
            ).toArray()
            : Promise.resolve([]),

        variantIds.length
            ? variants.find({
                _id: { $in: variantIds },
                productId: productObjectId,
            }).toArray()
            : Promise.resolve([]),
    ]);

    const adminMap = new Map(
        adminRecords.map((admin) => [admin._id.toString(), admin])
    );

    const variantMap = new Map(
        variantRecords.map((variant) => [variant._id.toString(), variant])
    );

    const result = records.map((record) => {
        const admin = adminMap.get(record.createdBy.toString());
        const variant = record.variantId
            ? variantMap.get(record.variantId.toString())
            : null;

        return {
            movementId: record._id.toString(),
            productId: record.productId.toString(),
            productName: product.name,
            variantId: record.variantId?.toString() ?? null,
            variantName: variant?.variantName ?? null,
            sku: variant?.sku ?? null,
            movementType: record.movementType,
            quantity: record.quantity,
            referenceId: record.referenceId?.toString() ?? null,
            note: record.note ?? null,
            admin: admin
                ? {
                    id: admin._id.toString(),
                    firstName: admin.firstName,
                    lastName: admin.lastName ?? null,
                    email: admin.email,
                }
                : null,
            createdAt: record.createdAt,
        };
    });
    return {
        productId: productObjectId.toString(),
        productName: product.name,
        movements: result,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
}


export async function getLowStockInventory() {
    const inventory = await getCollection<InventoryDocument>("inventory");

    const records = await inventory
        .find({
            $expr: {
                $lte: ["$availableQty", "$lowStockAlertAt"],
            },
        })
        .sort({ availableQty: 1, updatedAt: -1 })
        .limit(200)
        .toArray();

    const productIds = [
        ...new Map(records.map((record) => [
            record.productId.toString(),
            record.productId,
        ])).values(),
    ];

    const variantIds = [
        ...new Map(records.flatMap((record) =>
            record.variantId
                ? [[record.variantId.toString(), record.variantId] as const]
                : []
        )).values(),
    ];

    const products = await getCollection("products");
    const variants = await getCollection("product_variants");

    const [productRecords, variantRecords] = await Promise.all([
        productIds.length
            ? products.find({ _id: { $in: productIds } }).toArray()
            : Promise.resolve([]),
        variantIds.length
            ? variants.find({ _id: { $in: variantIds } }).toArray()
            : Promise.resolve([]),
    ]);

    const productMap = new Map(
        productRecords.map((product) => [product._id.toString(), product])
    );
    const variantMap = new Map(
        variantRecords.map((variant) => [variant._id.toString(), variant])
    );

    const result = records.map((record) => {
        const product = productMap.get(record.productId.toString());
        const variant = record.variantId
            ? variantMap.get(record.variantId.toString())
            : null;

        const validVariant =
            variant &&
            variant.productId.toString() === record.productId.toString()
                ? variant
                : null;

        return {
            inventoryId: record._id.toString(),
            productId: record.productId.toString(),
            productName: product?.name ?? "Unknown product",
            productSlug: product?.slug ?? null,
            variantId: record.variantId?.toString() ?? null,
            variantName: validVariant?.variantName ?? null,
            sku: validVariant?.sku ?? null,
            availableQty: record.availableQty,
            reservedQty: record.reservedQty,
            totalStock: record.availableQty + record.reservedQty,
            lowStockAlertAt: record.lowStockAlertAt,
            updatedAt: record.updatedAt,
        };
    });

    return {
        count: result.length,
        data: result,
    };
}

export async function getInventoryDashboardSummary() {
    const inventory =
        await getCollection<InventoryDocument>("inventory");

    const products = await getCollection("products");

    const [
        totalProducts,
        publishedProducts,
        draftProducts,
        inventorySummary,
    ] = await Promise.all([
        products.countDocuments({}),
        products.countDocuments({ status: "PUBLISHED" }),
        products.countDocuments({ status: "DRAFT" }),

        inventory.aggregate<{
            totalInventoryItems: number;
            availableStock: number;
            reservedStock: number;
            totalStock: number;
            lowStockItems: number;
            outOfStockItems: number;
        }>([
            {
                $group: {
                    _id: null,

                    totalInventoryItems: {
                        $sum: 1,
                    },

                    availableStock: {
                        $sum: "$availableQty",
                    },

                    reservedStock: {
                        $sum: "$reservedQty",
                    },

                    totalStock: {
                        $sum: {
                            $add: [
                                "$availableQty",
                                "$reservedQty",
                            ],
                        },
                    },

                    lowStockItems: {
                        $sum: {
                            $cond: [
                                {
                                    $lte: [
                                        "$availableQty",
                                        "$lowStockAlertAt",
                                    ],
                                },
                                1,
                                0,
                            ],
                        },
                    },

                    outOfStockItems: {
                        $sum: {
                            $cond: [
                                {
                                    $eq: [
                                        "$availableQty",
                                        0,
                                    ],
                                },
                                1,
                                0,
                            ],
                        },
                    },
                },
            },
        ]).toArray(),
    ]);

    const summary = inventorySummary[0];

    return {
        products: {
            total: totalProducts,
            published: publishedProducts,
            draft: draftProducts,
        },

        inventory: {
            totalItems: summary?.totalInventoryItems ?? 0,
            availableStock: summary?.availableStock ?? 0,
            reservedStock: summary?.reservedStock ?? 0,
            totalStock: summary?.totalStock ?? 0,
            lowStockItems: summary?.lowStockItems ?? 0,
            outOfStockItems: summary?.outOfStockItems ?? 0,
        },
    };
}
