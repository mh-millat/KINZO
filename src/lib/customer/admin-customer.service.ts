import "server-only";

import { ObjectId, type Document } from "mongodb";
import { getCollection, runMongoTransaction } from "@/lib/database";
import type {
    AdminCustomerListInput,
    AdminCustomerStatusInput,
} from "./admin-customer-validation.schema";
import {
    parseUserAgent,
    resolveIpLocation,
} from "@/lib/activity/user-activity.service";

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
    const baseFilter: Record<string, unknown> = {};
    const filter: Record<string, unknown> = {};

    if (filters.role) filter.role = filters.role;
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
            role: customer.role,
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
        { _id: id },
        {
            projection: {
                passwordHash: 0,
                tokenVersion: 0,
            },
        }
    );

    if (!customer) {
        throw new AdminCustomerError("User not found", 404);
    }

    const sessionsCollection = await getCollection("sessions");
    const activitiesCollection = await getCollection("user_activities");

    const [sessionRows, activityRows] = await Promise.all([
        sessionsCollection
            .find(
                { userId: id },
                {
                    projection: {
                        refreshTokenHash: 0,
                    },
                },
            )
            .sort({ createdAt: -1 })
            .limit(20)
            .toArray(),
        activitiesCollection
            .find({ userId: id })
            .sort({ createdAt: -1 })
            .limit(60)
            .toArray(),
    ]);

    const now = Date.now();
    const enrichedSessions = await Promise.all(
        sessionRows.map(async (sessionDoc) => {
            const ipAddress =
                typeof sessionDoc.ipAddress === "string"
                    ? sessionDoc.ipAddress
                    : null;
            const userAgent =
                typeof sessionDoc.userAgent === "string"
                    ? sessionDoc.userAgent
                    : null;
            const parsedDevice = parseUserAgent(userAgent);

            const hasStoredGeo =
                typeof sessionDoc.country === "string" ||
                typeof sessionDoc.city === "string";

            const resolvedLocation = hasStoredGeo
                ? {
                    country: (sessionDoc.country as string | null) ?? null,
                    city: (sessionDoc.city as string | null) ?? null,
                    region: (sessionDoc.region as string | null) ?? null,
                    source: (sessionDoc.locationSource as string | null) ?? "stored",
                    display:
                        [sessionDoc.city, sessionDoc.region, sessionDoc.country]
                            .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
                            .join(", ") || "Localhost / Local Network",
                }
                : await resolveIpLocation(ipAddress, null);

            const isRevoked = Boolean(sessionDoc.revokedAt);
            const expiresAt =
                sessionDoc.expiresAt instanceof Date
                    ? sessionDoc.expiresAt
                    : new Date(sessionDoc.expiresAt as string);
            const isExpired = Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= now;

            return {
                id: String(sessionDoc._id),
                ipAddress,
                location: resolvedLocation.display,
                country: resolvedLocation.country,
                city: resolvedLocation.city,
                region: resolvedLocation.region,
                locationSource: resolvedLocation.source,
                deviceType: (sessionDoc.deviceType as string | null) ?? parsedDevice.deviceType,
                browser: (sessionDoc.browser as string | null) ?? parsedDevice.browser,
                os: (sessionDoc.os as string | null) ?? parsedDevice.os,
                userAgent,
                status: isRevoked ? "REVOKED" : isExpired ? "EXPIRED" : "ACTIVE",
                lastActiveAt: sessionDoc.lastActiveAt ?? sessionDoc.updatedAt ?? sessionDoc.createdAt,
                createdAt: sessionDoc.createdAt,
                expiresAt: sessionDoc.expiresAt,
                revokedAt: sessionDoc.revokedAt ?? null,
            };
        }),
    );

    const activeSessionsCount = enrichedSessions.filter(
        (item) => item.status === "ACTIVE",
    ).length;

    return {
        customer: {
            id: String(customer._id),
            firstName: customer.firstName,
            lastName: customer.lastName ?? null,
            name: [customer.firstName, customer.lastName].filter(Boolean).join(" "),
            email: customer.email,
            phone: customer.phone ?? null,
            role: customer.role,
            status: customer.status,
            suspensionReason: customer.suspensionReason ?? null,
            emailVerified: customer.emailVerified,
            phoneVerified: customer.phoneVerified,
            avatarUrl: customer.avatarUrl ?? null,
            createdAt: customer.createdAt,
            updatedAt: customer.updatedAt,
            lastLoginAt: customer.lastLoginAt ?? null,
        },
        accessSummary: {
            totalSessions: enrichedSessions.length,
            activeSessions: activeSessionsCount,
            latestIp: enrichedSessions[0]?.ipAddress ?? null,
            latestLocation: enrichedSessions[0]?.location ?? "No session recorded",
            latestDevice: enrichedSessions[0]
                ? `${enrichedSessions[0].deviceType} · ${enrichedSessions[0].browser} on ${enrichedSessions[0].os}`
                : "No device recorded",
        },
        sessions: enrichedSessions,
        activities: activityRows.map((row) => ({
            id: String(row._id),
            action: String(row.action ?? "ACTIVITY"),
            category: String(row.category ?? "BROWSE"),
            description: String(row.description ?? ""),
            path: typeof row.path === "string" ? row.path : null,
            ipAddress: typeof row.ipAddress === "string" ? row.ipAddress : null,
            location: typeof row.location === "string" ? row.location : null,
            device: typeof row.device === "string" ? row.device : null,
            createdAt: row.createdAt,
        })),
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
