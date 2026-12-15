
import "server-only";

import {
    ObjectId,
    type Document,
    type ClientSession,
} from "mongodb";
import { getCollection, runMongoTransaction } from "@/lib/database";
import { writeAdminAuditLog } from "@/lib/admin/admin-audit-log.service";
import {
    createCouponSchema,
    updateCouponSchema,
    type CreateCouponInput,
    type UpdateCouponInput,
} from "./coupon-validation.schema";

type CouponDocument = Document & {
    _id: ObjectId;
    code: string;
    description?: string | null;
    scope: "CATEGORY" | "GLOBAL" | "PRODUCT";
    categoryId?: ObjectId | null;
    productIds?: ObjectId[];
    discountType: "PERCENTAGE" | "FIXED";
    discountValue: number;
    minimumOrderMinor: number;
    maximumDiscountMinor?: number | null;
    usageLimit?: number | null;
    usedCount: number;
    perUserLimit: number;
    startsAt: Date;
    expiresAt: Date;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
};

type CategoryDocument = Document & {
    _id: ObjectId;
    isActive: boolean;
};

type ProductDocument = Document & {
    _id: ObjectId;
    status: string;
};

export class CouponError extends Error {
    constructor(
        message: string,
        public statusCode: number = 400
    ) {
        super(message);
        this.name = "CouponError";
    }
}

function isDuplicateKeyError(error: unknown): boolean {
    return (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 11000
    );
}

function validateObjectId(value: string): ObjectId {
    if (!ObjectId.isValid(value)) {
        throw new CouponError("Invalid coupon ID");
    }

    return new ObjectId(value);
}

async function validateCategory(
    scope: "CATEGORY" | "GLOBAL" | "PRODUCT",
    categoryId?: string | null,
    session?: ClientSession
): Promise<ObjectId | null> {
    if (scope !== "CATEGORY") {
        if (categoryId != null) {
            throw new CouponError("Only category coupons can have a category");
        }
        return null;
    }

    if (!categoryId || !ObjectId.isValid(categoryId)) {
        throw new CouponError("A valid category is required for category coupon");
    }

    const categories = await getCollection<CategoryDocument>("categories");
    const categoryObjectId = new ObjectId(categoryId);
    const category = await categories.findOne(
        { _id: categoryObjectId, isActive: true },
        session ? { session } : {}
    );

    if (!category) {
        throw new CouponError("Category not found or inactive", 404);
    }

    return categoryObjectId;
}

async function validateProducts(
    scope: "CATEGORY" | "GLOBAL" | "PRODUCT",
    productIds: string[] | ObjectId[] | undefined,
    session?: ClientSession
): Promise<ObjectId[]> {
    if (scope !== "PRODUCT") {
        if (productIds?.length) {
            throw new CouponError("Only product coupons can have product selections");
        }
        return [];
    }

    if (!productIds?.length || productIds.length > 500) {
        throw new CouponError("Select between 1 and 500 products for this coupon");
    }

    const ids = productIds.map((value) => new ObjectId(value.toString()));
    const uniqueIds = [...new Map(ids.map((id) => [id.toString(), id])).values()];

    if (uniqueIds.length !== ids.length) {
        throw new CouponError("Duplicate products are not allowed");
    }

    const products = await getCollection<ProductDocument>("products");
    const published = await products.find(
        { _id: { $in: uniqueIds }, status: "PUBLISHED" },
        session ? { session, projection: { _id: 1 } } : { projection: { _id: 1 } }
    ).toArray();

    if (published.length !== uniqueIds.length) {
        throw new CouponError("One or more selected products are missing or unpublished", 400);
    }

    return uniqueIds;
}
function validateFinalCouponRules(
    data: {
        scope: "CATEGORY" | "GLOBAL" | "PRODUCT";
        categoryId: ObjectId | null;
        productIds: ObjectId[];
        discountType: "PERCENTAGE" | "FIXED";
        discountValue: number;
        maximumDiscountMinor?: number | null;
        startsAt: Date;
        expiresAt: Date;
    }
) {
    if (
        data.scope === "CATEGORY" &&
        !data.categoryId
    ) {
        throw new CouponError(
            "Category coupon requires a category"
        );
    }

    if (data.scope !== "CATEGORY" && data.categoryId !== null) {
        throw new CouponError("Only category coupons can have a category");
    }

    if (data.scope === "PRODUCT" && data.productIds.length === 0) {
        throw new CouponError("Product coupon requires at least one product");
    }

    if (data.scope !== "PRODUCT" && data.productIds.length > 0) {
        throw new CouponError("Only product coupons can have product selections");
    }

    if (
        data.discountType === "PERCENTAGE" &&
        (data.discountValue < 1 || data.discountValue > 100)
    ) {
        throw new CouponError(
            "Percentage discount must be between 1 and 100"
        );
    }

    if (
        data.discountType === "FIXED" &&
        data.maximumDiscountMinor != null
    ) {
        throw new CouponError(
            "Maximum discount is only supported for percentage coupons"
        );
    }

    if (
        !(data.startsAt instanceof Date) ||
        !(data.expiresAt instanceof Date) ||
        Number.isNaN(data.startsAt.getTime()) ||
        Number.isNaN(data.expiresAt.getTime()) ||
        data.expiresAt <= data.startsAt
    ) {
        throw new CouponError(
            "Expiry date must be after start date"
        );
    }
}


export async function createCoupon(input: CreateCouponInput, audit: { actorUserId: string; request: Request }) {
    const parsed = createCouponSchema.safeParse(input);

    if (!parsed.success) {
        throw new CouponError(
            parsed.error.issues[0]?.message ?? "Invalid coupon data",
            400
        );
    }

    const data = parsed.data;

    try {
        const coupon = await runMongoTransaction(
            async (session) => {
                // Validate category inside the transaction.
                const categoryId = await validateCategory(
                    data.scope,
                    data.categoryId,
                    session
                );

                const productIds = await validateProducts(data.scope, data.productIds, session);

                validateFinalCouponRules({
                    scope: data.scope,
                    categoryId,
                    productIds,
                    discountType: data.discountType,
                    discountValue: data.discountValue,
                    maximumDiscountMinor: data.maximumDiscountMinor,
                    startsAt: data.startsAt,
                    expiresAt: data.expiresAt,
                });

                const coupons =
                    await getCollection<CouponDocument>("coupons");

                const now = new Date();

                const newCoupon: CouponDocument = {
                    _id: new ObjectId(),
                    code: data.code,
                    description: data.description ?? null,
                    scope: data.scope,
                    categoryId,
                    productIds,
                    discountType: data.discountType,
                    discountValue: data.discountValue,
                    minimumOrderMinor: data.minimumOrderMinor,
                    maximumDiscountMinor:
                        data.maximumDiscountMinor ?? null,
                    usageLimit: data.usageLimit ?? null,
                    usedCount: 0,
                    perUserLimit: data.perUserLimit,
                    startsAt: data.startsAt,
                    expiresAt: data.expiresAt,
                    isActive: data.isActive,
                    createdAt: now,
                    updatedAt: now,
                };

                await coupons.insertOne(newCoupon, { session });

                await writeAdminAuditLog({
                    actorUserId: audit.actorUserId,
                    action: "COUPON_CREATED",
                    resourceType: "COUPON",
                    resourceId: newCoupon._id.toString(),
                    description: "Coupon created",
                    request: audit.request,
                    session,
                });

                return newCoupon;
            }
        );

        return {
            ...coupon,
            _id: coupon._id.toString(),
            categoryId: coupon.categoryId?.toString() ?? null,
            productIds: (coupon.productIds ?? []).map((id) => id.toString()),
        };
    } catch (error) {
        if (isDuplicateKeyError(error)) {
            throw new CouponError(
                "Coupon code already exists",
                409
            );
        }

        throw error;
    }
}

export async function getCoupons(
    page = 1,
    limit = 20,
    filters: { search?: string; status?: string } = {}
) {
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
        throw new CouponError("Invalid pagination parameters", 400);
    }

    const skip = (page - 1) * limit;
    if (!Number.isSafeInteger(skip)) {
        throw new CouponError("Invalid pagination page", 400);
    }

    const filter: Document = {};
    const search = filters.search?.trim();

    if (search) {
        if (search.length > 100) {
            throw new CouponError("Search query is too long", 400);
        }
        const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regex = new RegExp(escaped, "i");
        filter.$or = [{ code: regex }, { description: regex }];
    }

    const now = new Date();
    const activePeriod = {
        isActive: true,
        startsAt: { $lte: now },
        expiresAt: { $gt: now },
    };

    switch (filters.status ?? "ALL") {
        case "ALL":
            break;
        case "INACTIVE":
            filter.isActive = false;
            break;
        case "SCHEDULED":
            filter.isActive = true;
            filter.startsAt = { $gt: now };
            break;
        case "EXPIRED":
            filter.isActive = true;
            filter.expiresAt = { $lte: now };
            break;
        case "LIMIT_REACHED":
            Object.assign(filter, activePeriod);
            filter.$and = [
                { usageLimit: { $ne: null } },
                { $expr: { $gte: ["$usedCount", "$usageLimit"] } },
            ];
            break;
        case "ACTIVE":
            Object.assign(filter, activePeriod);
            filter.$and = [
                {
                    $or: [
                        { usageLimit: null },
                        { $expr: { $lt: ["$usedCount", "$usageLimit"] } },
                    ],
                },
            ];
            break;
        default:
            throw new CouponError("Invalid coupon status filter", 400);
    }

    const coupons = await getCollection<CouponDocument>("coupons");

    const [results, total] = await Promise.all([
        coupons.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).toArray(),
        coupons.countDocuments(filter),
    ]);

    return {
        data: results.map((coupon) => ({
            ...coupon,
            _id: coupon._id.toString(),
            categoryId: coupon.categoryId?.toString() ?? null,
            productIds: (coupon.productIds ?? []).map((id) => id.toString()),
        })),
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
}

export async function getCouponById(couponId: string) {
    const id = validateObjectId(couponId);

    const coupons =
        await getCollection<CouponDocument>("coupons");

    const coupon = await coupons.findOne({
        _id: id,
    });

    if (!coupon) {
        throw new CouponError("Coupon not found", 404);
    }

    return {
        ...coupon,
        _id: coupon._id.toString(),
        categoryId: coupon.categoryId?.toString() ?? null,
            productIds: (coupon.productIds ?? []).map((id) => id.toString()),
    };
}



export async function updateCoupon(couponId: string, input: UpdateCouponInput, audit: { actorUserId: string; request: Request }) {
    const parsed = updateCouponSchema.safeParse(input);

    if (!parsed.success) {
        throw new CouponError(
            parsed.error.issues[0]?.message ?? "Invalid coupon data"
        );
    }

    const data = parsed.data;
    const id = validateObjectId(couponId);

    const coupons =
        await getCollection<CouponDocument>("coupons");

    const usages =
        await getCollection("coupon_usages");

    try {
        await runMongoTransaction(async (session) => {
            const existing = await coupons.findOne(
                { _id: id },
                { session }
            );

            if (!existing) {
                throw new CouponError("Coupon not found", 404);
            }

            const finalScope = data.scope ?? existing.scope;

            const scopeChanged = data.scope !== undefined && data.scope !== existing.scope;

            const finalCategoryIdInput =
                data.categoryId !== undefined
                    ? data.categoryId
                    : scopeChanged
                        ? null
                        : existing.categoryId?.toString() ?? null;

            const finalCategoryId = await validateCategory(
                finalScope,
                finalCategoryIdInput,
                session
            );

            const finalProductIdsInput =
                data.productIds !== undefined
                    ? data.productIds
                    : finalScope === "PRODUCT" && existing.scope === "PRODUCT"
                        ? existing.productIds ?? []
                        : undefined;

            const finalProductIds = await validateProducts(
                finalScope,
                finalProductIdsInput,
                session
            );
            const finalDiscountType =
                data.discountType ?? existing.discountType;

            const finalDiscountValue =
                data.discountValue ?? existing.discountValue;

            const finalMaximumDiscount =
                data.maximumDiscountMinor === undefined
                    ? existing.maximumDiscountMinor ?? null
                    : data.maximumDiscountMinor;

            const finalStartsAt = data.startsAt ?? existing.startsAt;
            const finalExpiresAt = data.expiresAt ?? existing.expiresAt;

            const finalUsageLimit =
                data.usageLimit === undefined
                    ? existing.usageLimit ?? null
                    : data.usageLimit;

            const finalPerUserLimit =
                data.perUserLimit ?? existing.perUserLimit;

            const finalMinimumOrderMinor =
                data.minimumOrderMinor ?? existing.minimumOrderMinor;

            validateFinalCouponRules({
                scope: finalScope,
                categoryId: finalCategoryId,
                productIds: finalProductIds,
                discountType: finalDiscountType,
                discountValue: finalDiscountValue,
                maximumDiscountMinor: finalMaximumDiscount,
                startsAt: finalStartsAt,
                expiresAt: finalExpiresAt,
            });

            if (
                !Number.isSafeInteger(existing.usedCount) ||
                existing.usedCount < 0
            ) {
                throw new CouponError(
                    "Invalid existing coupon usage counter",
                    500
                );
            }

            if (
                !Number.isSafeInteger(finalDiscountValue) ||
                finalDiscountValue <= 0
            ) {
                throw new CouponError(
                    "Invalid coupon discount configuration",
                    500
                );
            }

            if (
                !Number.isSafeInteger(finalMinimumOrderMinor) ||
                finalMinimumOrderMinor < 0
            ) {
                throw new CouponError(
                    "Invalid coupon minimum order configuration",
                    500
                );
            }

            if (
                finalMaximumDiscount !== null &&
                finalMaximumDiscount !== undefined &&
                (
                    !Number.isSafeInteger(finalMaximumDiscount) ||
                    finalMaximumDiscount <= 0
                )
            ) {
                throw new CouponError(
                    "Invalid maximum coupon discount configuration",
                    500
                );
            }

            if (
                finalUsageLimit !== null &&
                finalUsageLimit !== undefined &&
                (
                    !Number.isSafeInteger(finalUsageLimit) ||
                    finalUsageLimit <= 0 ||
                    finalUsageLimit < existing.usedCount
                )
            ) {
                throw new CouponError(
                    "Usage limit cannot be lower than current usage count"
                );
            }

            if (
                !Number.isSafeInteger(finalPerUserLimit) ||
                finalPerUserLimit <= 0
            ) {
                throw new CouponError(
                    "Invalid per-user usage limit"
                );
            }

            // Check whether any existing user has exceeded
            // the proposed per-user limit.
            const exceededUsers = await usages.aggregate(
                [
                    {
                        $match: {
                            couponId: id,
                        },
                    },
                    {
                        $group: {
                            _id: "$userId",
                            usageCount: { $sum: 1 },
                        },
                    },
                    {
                        $match: {
                            usageCount: { $gt: finalPerUserLimit },
                        },
                    },
                    {
                        $limit: 1,
                    },
                ],
                { session }
            ).toArray();

            if (exceededUsers.length > 0) {
                throw new CouponError(
                    "Per-user limit cannot be lower than an existing user's usage count"
                );
            }

            const updateData: Partial<CouponDocument> = {
                ...data,
                minimumOrderMinor: finalMinimumOrderMinor,
                scope: finalScope,
                categoryId: finalCategoryId,
                productIds: finalProductIds,
                discountType: finalDiscountType,
                discountValue: finalDiscountValue,
                maximumDiscountMinor: finalMaximumDiscount,
                startsAt: finalStartsAt,
                expiresAt: finalExpiresAt,
                usageLimit: finalUsageLimit,
                perUserLimit: finalPerUserLimit,
                updatedAt: new Date(),
            };

            const result = await coupons.updateOne(
                {
                    _id: id,
                    usedCount: existing.usedCount,
                },
                {
                    $set: updateData,
                },
                { session }
            );

            if (result.matchedCount !== 1) {
                throw new CouponError(
                    "Coupon changed concurrently. Please retry.",
                    409
                );
            }

            await writeAdminAuditLog({
                actorUserId: audit.actorUserId,
                action: "COUPON_UPDATED",
                resourceType: "COUPON",
                resourceId: couponId,
                description: "Coupon updated",
                request: audit.request,
                session,
            });
        });

    } catch (error) {
        if (error instanceof CouponError) {
            throw error;
        }

        if (isDuplicateKeyError(error)) {
            throw new CouponError(
                "Coupon code already exists",
                409
            );
        }

        throw error;
    }

    return getCouponById(couponId);
}



export async function deactivateCoupon(couponId: string, audit: { actorUserId: string; request: Request }) {
    const id = validateObjectId(couponId);

    const coupons =
        await getCollection<CouponDocument>("coupons");

    await runMongoTransaction(async (session) => {
        const existing = await coupons.findOne(
            { _id: id },
            { session }
        );

        if (!existing) {
            throw new CouponError("Coupon not found", 404);
        }

        // Already deactivated: keep the operation idempotent.
        if (!existing.isActive) {
            await writeAdminAuditLog({
                actorUserId: audit.actorUserId,
                action: "COUPON_DEACTIVATED",
                resourceType: "COUPON",
                resourceId: couponId,
                description: "Coupon deactivated",
                request: audit.request,
                session,
            });
            return;
        }

        const result = await coupons.updateOne(
            {
                _id: id,
                isActive: true,
            },
            {
                $set: {
                    isActive: false,
                    updatedAt: new Date(),
                },
            },
            { session }
        );

        if (result.matchedCount !== 1) {
            throw new CouponError(
                "Coupon changed concurrently. Please retry.",
                409
            );
        }

        await writeAdminAuditLog({
            actorUserId: audit.actorUserId,
            action: "COUPON_DEACTIVATED",
            resourceType: "COUPON",
            resourceId: couponId,
            description: "Coupon deactivated",
            request: audit.request,
            session,
        });
    });

    return getCouponById(couponId);
}








export async function getCouponUsageReport(
    couponId: string,
    page = 1,
    limit = 20
) {
    const id = validateObjectId(couponId);

    if (
        !Number.isSafeInteger(page) ||
        page < 1 ||
        !Number.isSafeInteger(limit) ||
        limit < 1 ||
        limit > 50 ||
        !Number.isSafeInteger((page - 1) * limit)
    ) {
        throw new CouponError("Invalid pagination parameters");
    }

    const coupons = await getCollection<CouponDocument>("coupons");
    const usages = await getCollection<Document>("coupon_usages");
    const orders = await getCollection<Document>("orders");
    const users = await getCollection<Document>("users");

    const coupon = await coupons.findOne({ _id: id });

    if (!coupon) {
        throw new CouponError("Coupon not found", 404);
    }

    const skip = (page - 1) * limit;

    const [usageDocuments, total, summary] = await Promise.all([
        usages.find({ couponId: id })
            .sort({ createdAt: -1, _id: -1 })
            .skip(skip)
            .limit(limit)
            .toArray(),

        usages.countDocuments({ couponId: id }),

        usages.aggregate([
            { $match: { couponId: id } },
            { $lookup: { from: "orders", localField: "orderId", foreignField: "_id", as: "order" } },
            { $project: {
                couponDiscountMinor: {
                    $let: {
                        vars: {
                            matching: {
                                $filter: {
                                    input: { $ifNull: [{ $arrayElemAt: ["$order.couponDiscountBreakdown", 0] }, []] },
                                    as: "entry",
                                    cond: { $eq: ["$$entry.code", coupon.code] },
                                },
                            },
                            orderCode: { $arrayElemAt: ["$order.couponCode", 0] },
                            orderDiscount: { $arrayElemAt: ["$order.discountMinor", 0] },
                        },
                        in: { $ifNull: [{ $arrayElemAt: ["$$matching.discountMinor", 0] }, { $cond: [{ $eq: ["$$orderCode", coupon.code] }, "$$orderDiscount", 0] }] },
                    },
                },
            } },
            { $group: { _id: null, totalUses: { $sum: 1 }, totalDiscountMinor: { $sum: "$couponDiscountMinor" } } },
        ]).toArray(),
    ]);

    const orderIds = usageDocuments
        .map((usage) => usage.orderId)
        .filter((value): value is ObjectId => value instanceof ObjectId);

    const userIds = usageDocuments
        .map((usage) => usage.userId)
        .filter((value): value is ObjectId => value instanceof ObjectId);

    const [orderDocuments, userDocuments] = await Promise.all([
        orderIds.length
            ? orders.find({ _id: { $in: orderIds } })
                .project({ orderNumber: 1, couponCode: 1, couponDiscountBreakdown: 1, discountMinor: 1, totalMinor: 1 })
                .toArray()
            : [],

        userIds.length
            ? users.find({ _id: { $in: userIds } })
                .project({ firstName: 1, lastName: 1, email: 1 })
                .toArray()
            : [],
    ]);

    const orderMap = new Map(
        orderDocuments.map((order) => [order._id.toString(), order])
    );

    const userMap = new Map(
        userDocuments.map((user) => [user._id.toString(), user])
    );

    const report = summary[0] ?? { totalUses: 0, totalDiscountMinor: 0 };

    return {
        coupon: {
            id: coupon._id.toString(),
            code: coupon.code,
            usedCount: coupon.usedCount,
            usageLimit: coupon.usageLimit ?? null,
            isActive: coupon.isActive,
        },
        summary: {
            totalUses: report.totalUses,
            totalDiscountMinor: report.totalDiscountMinor,
            remainingUses:
                coupon.usageLimit == null
                    ? null
                    : Math.max(0, coupon.usageLimit - coupon.usedCount),
        },
        data: usageDocuments.map((usage) => {
            const order = usage.orderId instanceof ObjectId
                ? orderMap.get(usage.orderId.toString())
                : undefined;

            const user = usage.userId instanceof ObjectId
                ? userMap.get(usage.userId.toString())
                : undefined;

            return {
                orderId: usage.orderId?.toString() ?? null,
                orderNumber: order?.orderNumber ?? null,
                couponCode: order?.couponCode ?? coupon.code,
                discountMinor: (() => {
                    const breakdown = Array.isArray(order?.couponDiscountBreakdown) ? order.couponDiscountBreakdown as { code?: string; discountMinor?: number }[] : [];
                    return breakdown.find((entry) => entry.code === coupon.code)?.discountMinor ?? (order?.couponCode === coupon.code ? order.discountMinor : 0);
                })(),
                orderTotalMinor: order?.totalMinor ?? null,
                usedAt: usage.createdAt ?? null,
                customer: user
                    ? {
                        name: [user.firstName, user.lastName]
                            .filter(Boolean)
                            .join(" "),
                        email: user.email ?? null,
                    }
                    : null,
            };
        }),
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
}

