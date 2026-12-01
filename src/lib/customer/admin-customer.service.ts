import "server-only";

import { ObjectId, type Document } from "mongodb";
import { getCollection, runMongoTransaction } from "@/lib/database";
import type {
    AdminCustomerListInput,
    AdminCustomerStatusInput,
} from "./admin-customer-validation.schema";

export class AdminCustomerError extends Error {
    constructor(message: string, public statusCode = 400) {
        super(message);
        this.name = "AdminCustomerError";
    }
}

type CustomerDocument = Document & {
    _id: ObjectId;
    email: string;
    firstName: string;
    lastName?: string | null;
    phone?: string | null;
    role: string;
    status: string;
    tokenVersion: number;
    emailVerified: boolean;
    phoneVerified: boolean;
    avatarUrl?: string | null;
    lastLoginAt?: Date | null;
    suspensionReason?: string | null;
    createdAt: Date;
    updatedAt: Date;
};

function escapeRegex(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function dateRange(fromDate?: string, toDate?: string) {
    if (!fromDate && !toDate) return undefined;

    const range: Record<string, Date> = {};
    if (fromDate) range.$gte = new Date(`${fromDate}T00:00:00.000Z`);
    if (toDate) range.$lt = new Date(
        new Date(`${toDate}T00:00:00.000Z`).getTime() + 86400000
    );
    return range;
}

export async function getAdminCustomers(filters: AdminCustomerListInput) {
    const users = await getCollection<CustomerDocument>("users");
    const baseFilter: Record<string, unknown> = { role: "MEMBER" };
    const filter: Record<string, unknown> = { ...baseFilter };

    if (filters.status) filter.status = filters.status;

    if (filters.verification === "VERIFIED") {
        filter.emailVerified = true;
        filter.phoneVerified = true;
    } else if (filters.verification === "UNVERIFIED") {
        filter.$or = [
            { emailVerified: { $ne: true } },
            { phoneVerified: { $ne: true } },
        ];
    }

    const createdAt = dateRange(filters.fromDate, filters.toDate);
    if (createdAt) filter.createdAt = createdAt;

    if (filters.search) {
        const pattern = new RegExp(escapeRegex(filters.search), "i");
        const searchConditions = [
            { firstName: pattern },
            { lastName: pattern },
            { email: pattern },
            { phone: pattern },
        ];

        if (filter.$or) {
            filter.$and = [
                { $or: filter.$or as Document[] },
                { $or: searchConditions },
            ];
            delete filter.$or;
        } else {
            filter.$or = searchConditions;
        }
    }

    const skip = (filters.page - 1) * filters.limit;

    const [customers, total, summaryRows] = await Promise.all([
        users.find(filter, {
            projection: {
                passwordHash: 0,
                tokenVersion: 0,
            },
        })
            .sort({ createdAt: -1, _id: -1 })
            .skip(skip)
            .limit(filters.limit)
            .toArray(),

        users.countDocuments(filter),

        users.aggregate([
            { $match: baseFilter },
            {
                $group: {
                    _id: "$status",
                    count: { $sum: 1 },
                    verified: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $eq: ["$emailVerified", true] },
                                        { $eq: ["$phoneVerified", true] },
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

    const summary = {
        total: 0,
        active: 0,
        suspended: 0,
        verified: 0,
    };

    for (const row of summaryRows) {
        summary.total += row.count ?? 0;
        summary.verified += row.verified ?? 0;
        if (row._id === "ACTIVE") summary.active = row.count ?? 0;
        if (row._id === "SUSPENDED") summary.suspended = row.count ?? 0;
    }

    return {
        data: customers.map((customer) => ({
            id: String(customer._id),
            firstName: customer.firstName,
            lastName: customer.lastName ?? null,
            name: [customer.firstName, customer.lastName].filter(Boolean).join(" "),
            email: customer.email,
            phone: customer.phone ?? null,
            status: customer.status,
            emailVerified: customer.emailVerified,
            phoneVerified: customer.phoneVerified,
            avatarUrl: customer.avatarUrl ?? null,
            createdAt: customer.createdAt,
            lastLoginAt: customer.lastLoginAt ?? null,
        })),
        pagination: {
            page: filters.page,
            limit: filters.limit,
            total,
            totalPages: Math.ceil(total / filters.limit),
        },
        summary,
    };
}

export async function getAdminCustomerDetails(customerId: string) {
    if (!ObjectId.isValid(customerId)) {
        throw new AdminCustomerError("Invalid customer ID", 400);
    }

    const id = new ObjectId(customerId);
    const users = await getCollection<CustomerDocument>("users");
    const customer = await users.findOne(
        { _id: id, role: "MEMBER" },
        {
            projection: {
                passwordHash: 0,
                tokenVersion: 0,
            },
        }
    );

    if (!customer) {
        throw new AdminCustomerError("Customer not found", 404);
    }

    const addressesCollection = await getCollection("addresses");
    const ordersCollection = await getCollection("orders");
    const reviewsCollection = await getCollection("reviews");
    const wishlistsCollection = await getCollection("wishlists");
    const wishlistItemsCollection = await getCollection("wishlist_items");

    const [addresses, orders, orderCount, spendingRows, reviews, wishlist] =
        await Promise.all([
            addressesCollection.find(
                { userId: id },
                {
                    projection: {
                        userId: 0,
                    },
                }
            ).sort({ isDefault: -1, createdAt: -1 }).limit(30).toArray(),

            ordersCollection.find(
                { userId: id },
                {
                    projection: {
                        userId: 0,
                        customerNote: 0,
                        adminNote: 0,
                        shippingAddressSnapshot: 0,
                        billingAddressSnapshot: 0,
                    },
                }
            ).sort({ createdAt: -1 }).limit(20).toArray(),

            ordersCollection.countDocuments({ userId: id }),

            ordersCollection.aggregate([
                {
                    $match: {
                        userId: id,
                        paymentStatus: "PAID",
                        status: { $ne: "CANCELLED" },
                    },
                },
                {
                    $group: {
                        _id: null,
                        totalSpentMinor: { $sum: "$totalMinor" },
                    },
                },
            ]).toArray(),

            reviewsCollection.find(
                { userId: id },
                {
                    projection: {
                        userId: 0,
                        comment: 0,
                    },
                }
            ).sort({ createdAt: -1 }).limit(20).toArray(),

            wishlistsCollection.findOne(
                { userId: id },
                { projection: { _id: 1 } }
            ),
        ]);

    const wishlistCount = wishlist
        ? await wishlistItemsCollection.countDocuments({
            wishlistId: wishlist._id,
        })
        : 0;

    return {
        customer: {
            id: String(customer._id),
            firstName: customer.firstName,
            lastName: customer.lastName ?? null,
            name: [customer.firstName, customer.lastName].filter(Boolean).join(" "),
            email: customer.email,
            phone: customer.phone ?? null,
            status: customer.status,
            suspensionReason: customer.suspensionReason ?? null,
            emailVerified: customer.emailVerified,
            phoneVerified: customer.phoneVerified,
            avatarUrl: customer.avatarUrl ?? null,
            createdAt: customer.createdAt,
            updatedAt: customer.updatedAt,
            lastLoginAt: customer.lastLoginAt ?? null,
        },
        addresses: addresses.map((address) => ({
            id: String(address._id),
            fullName: address.fullName,
            phone: address.phone,
            addressLine1: address.addressLine1,
            addressLine2: address.addressLine2 ?? null,
            area: address.area,
            city: address.city,
            district: address.district,
            postalCode: address.postalCode ?? null,
            country: address.country,
            addressType: address.addressType,
            isDefault: address.isDefault,
            createdAt: address.createdAt,
        })),
        orders: orders.map((order) => ({
            id: String(order._id),
            orderNumber: order.orderNumber,
            status: order.status,
            paymentStatus: order.paymentStatus,
            totalMinor: order.totalMinor,
            currency: order.currency,
            placedAt: order.placedAt,
            createdAt: order.createdAt,
            deliveredAt: order.deliveredAt ?? null,
            cancelledAt: order.cancelledAt ?? null,
        })),
        orderSummary: {
            totalOrders: orderCount,
            totalSpentMinor: spendingRows[0]?.totalSpentMinor ?? 0,
        },
        reviews: reviews.map((review) => ({
            id: String(review._id),
            productId: String(review.productId),
            orderId: review.orderId ? String(review.orderId) : null,
            rating: review.rating,
            title: review.title ?? null,
            isVerifiedPurchase: review.isVerifiedPurchase,
            status: review.status,
            createdAt: review.createdAt,
        })),
        reviewCount: await reviewsCollection.countDocuments({ userId: id }),
        wishlistCount,
    };
}

export async function updateAdminCustomerStatus(
    customerId: string,
    adminId: string,
    input: AdminCustomerStatusInput,
    requestMeta?: {
        ipAddress?: string | null;
        userAgent?: string | null;
    }
) {
    if (!ObjectId.isValid(customerId) || !ObjectId.isValid(adminId)) {
        throw new AdminCustomerError("Invalid customer or admin ID", 400);
    }

    const id = new ObjectId(customerId);
    const actorId = new ObjectId(adminId);
    const now = new Date();

    return runMongoTransaction(async (session) => {
        const users = await getCollection<CustomerDocument>("users");
        const sessions = await getCollection("sessions");
        const adminLogs = await getCollection("admin_logs");

        const customer = await users.findOne(
            { _id: id, role: "MEMBER" },
            { session }
        );

        if (!customer) {
            throw new AdminCustomerError("Customer not found", 404);
        }

        if (customer.status === input.status) {
            if (
                input.status === "SUSPENDED" &&
                customer.suspensionReason !== input.reason
            ) {
                throw new AdminCustomerError(
                    "Customer is already suspended. Reactivate before changing the reason.",
                    409
                );
            }

            return {
                id: String(id),
                status: customer.status,
                changed: false,
            };
        }

        if (
            customer.status !== "ACTIVE" &&
            customer.status !== "SUSPENDED"
        ) {
            throw new AdminCustomerError(
                "Customer has an unsupported account status",
                409
            );
        }

        if (
            !Number.isSafeInteger(customer.tokenVersion) ||
            customer.tokenVersion < 0 ||
            customer.tokenVersion >= 2147483647
        ) {
            throw new AdminCustomerError(
                "Customer session version cannot be safely updated",
                409
            );
        }

        const nextTokenVersion = customer.tokenVersion + 1;
        const nextStatus = input.status;

        const updateResult = await users.updateOne(
            {
                _id: id,
                role: "MEMBER",
                status: customer.status,
                tokenVersion: customer.tokenVersion,
            },
            nextStatus === "SUSPENDED"
                ? {
                    $set: {
                        status: nextStatus,
                        suspensionReason: input.reason,
                        tokenVersion: nextTokenVersion,
                        updatedAt: now,
                    },
                }
                : {
                    $set: {
                        status: nextStatus,
                        tokenVersion: nextTokenVersion,
                        updatedAt: now,
                    },
                    $unset: {
                        suspensionReason: "",
                    },
                },
            { session }
        );

        if (updateResult.modifiedCount !== 1) {
            throw new AdminCustomerError(
                "Customer account changed concurrently. Refresh and try again.",
                409
            );
        }

        await sessions.updateMany(
            {
                userId: id,
                revokedAt: null,
            },
            {
                $set: {
                    revokedAt: now,
                    updatedAt: now,
                },
            },
            { session }
        );

        const action = nextStatus === "SUSPENDED"
            ? "CUSTOMER_SUSPENDED"
            : "CUSTOMER_REACTIVATED";

        await adminLogs.insertOne(
            {
                _id: new ObjectId(),
                adminId: actorId,
                action,
                resourceType: "CUSTOMER",
                resourceId: id,
                description: nextStatus === "SUSPENDED"
                    ? `Admin suspended customer ${String(id)}`
                    : `Admin reactivated customer ${String(id)}`,
                ipAddress: requestMeta?.ipAddress?.slice(0, 100) ?? null,
                userAgent: requestMeta?.userAgent?.slice(0, 300) ?? null,
                metadata: {
                    previousStatus: customer.status,
                    newStatus: nextStatus,
                    reason: nextStatus === "SUSPENDED" ? input.reason : null,
                    revokedSessionCount: "all active sessions",
                },
                createdAt: now,
            },
            { session }
        );

        return {
            id: String(id),
            status: nextStatus,
            changed: true,
        };
    });
}
