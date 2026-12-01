import "server-only";

import { ObjectId, type Document } from "mongodb";
import { getCollection, runMongoTransaction } from "@/lib/database";
import type {
    AdminManagementListInput,
    AdminRoleUpdateInput,
} from "./admin-management-validation.schema";

export class AdminManagementError extends Error {
    constructor(message: string, public statusCode = 400) {
        super(message);
        this.name = "AdminManagementError";
    }
}

type ManagedUser = Document & {
    _id: ObjectId;
    firstName: string;
    lastName?: string | null;
    email: string;
    phone?: string | null;
    role: string;
    status: string;
    tokenVersion: number;
    createdAt: Date;
    lastLoginAt?: Date | null;
};

function escapeRegex(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function getAdminManagementList(
    filters: AdminManagementListInput
) {
    const users = await getCollection<ManagedUser>("users");
    const filter: Record<string, unknown> = { role: "ADMIN" };

    if (filters.search) {
        const pattern = new RegExp(escapeRegex(filters.search), "i");
        filter.$or = [
            { firstName: pattern },
            { lastName: pattern },
            { email: pattern },
            { phone: pattern },
        ];
    }

    const skip = (filters.page - 1) * filters.limit;

    const [admins, total] = await Promise.all([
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
    ]);

    return {
        data: admins.map((admin) => ({
            id: String(admin._id),
            firstName: admin.firstName,
            lastName: admin.lastName ?? null,
            name: [admin.firstName, admin.lastName].filter(Boolean).join(" "),
            email: admin.email,
            phone: admin.phone ?? null,
            status: admin.status,
            createdAt: admin.createdAt,
            lastLoginAt: admin.lastLoginAt ?? null,
        })),
        pagination: {
            page: filters.page,
            limit: filters.limit,
            total,
            totalPages: Math.ceil(total / filters.limit),
        },
    };
}

export async function updateManagedAdminRole(
    targetUserId: string,
    actorUserId: string,
    input: AdminRoleUpdateInput,
    requestMeta?: {
        ipAddress?: string | null;
        userAgent?: string | null;
    }
) {
    if (
        !ObjectId.isValid(targetUserId) ||
        !ObjectId.isValid(actorUserId)
    ) {
        throw new AdminManagementError("Invalid user ID", 400);
    }

    if (targetUserId === actorUserId) {
        throw new AdminManagementError(
            "You cannot change your own role",
            403
        );
    }

    const id = new ObjectId(targetUserId);
    const actorId = new ObjectId(actorUserId);
    const now = new Date();

    return runMongoTransaction(async (session) => {
        const users = await getCollection<ManagedUser>("users");
        const sessions = await getCollection("sessions");
        const adminLogs = await getCollection("admin_logs");

        const target = await users.findOne(
            {
                _id: id,
                role: { $in: ["MEMBER", "ADMIN"] },
            },
            { session }
        );

        if (!target) {
            throw new AdminManagementError(
                "User not found or role cannot be managed",
                404
            );
        }

        if (target.role === input.role) {
            return {
                id: String(id),
                previousRole: target.role,
                role: target.role,
                changed: false,
            };
        }

        if (input.role === "ADMIN" && target.status !== "ACTIVE") {
            throw new AdminManagementError(
                "Only active users can be promoted to admin",
                409
            );
        }

        if (
            !Number.isSafeInteger(target.tokenVersion) ||
            target.tokenVersion < 0 ||
            target.tokenVersion >= 2147483647
        ) {
            throw new AdminManagementError(
                "User session version cannot be safely updated",
                409
            );
        }

        const updateResult = await users.updateOne(
            {
                _id: id,
                role: target.role,
                status: target.status,
                tokenVersion: target.tokenVersion,
            },
            {
                $set: {
                    role: input.role,
                    tokenVersion: target.tokenVersion + 1,
                    updatedAt: now,
                },
            },
            { session }
        );

        if (updateResult.modifiedCount !== 1) {
            throw new AdminManagementError(
                "User account changed concurrently. Refresh and try again.",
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

        const action = input.role === "ADMIN"
            ? "ADMIN_ROLE_GRANTED"
            : "ADMIN_ROLE_REVOKED";

        await adminLogs.insertOne(
            {
                _id: new ObjectId(),
                adminId: actorId,
                action,
                resourceType: "USER",
                resourceId: id,
                description: input.role === "ADMIN"
                    ? `Admin access granted to user ${String(id)}`
                    : `Admin access revoked from user ${String(id)}`,
                ipAddress: requestMeta?.ipAddress?.slice(0, 100) ?? null,
                userAgent: requestMeta?.userAgent?.slice(0, 300) ?? null,
                metadata: {
                    previousRole: target.role,
                    newRole: input.role,
                    revokedSessionCount: "all active sessions",
                },
                createdAt: now,
            },
            { session }
        );

        return {
            id: String(id),
            previousRole: target.role,
            role: input.role,
            changed: true,
        };
    });
}

export async function getAdminManagementMembers(
    filters: AdminManagementListInput
) {
    const users = await getCollection<ManagedUser>("users");
    const filter: Record<string, unknown> = { role: "MEMBER" };

    if (filters.search) {
        const pattern = new RegExp(escapeRegex(filters.search), "i");
        filter.$or = [
            { firstName: pattern },
            { lastName: pattern },
            { email: pattern },
            { phone: pattern },
        ];
    }

    const skip = (filters.page - 1) * filters.limit;

    const [members, total] = await Promise.all([
        users.find(filter, {
            projection: { passwordHash: 0, tokenVersion: 0 },
        }).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(filters.limit).toArray(),
        users.countDocuments(filter),
    ]);

    return {
        data: members.map((member) => ({
            id: String(member._id),
            firstName: member.firstName,
            lastName: member.lastName ?? null,
            name: [member.firstName, member.lastName].filter(Boolean).join(" "),
            email: member.email,
            phone: member.phone ?? null,
            status: member.status,
            createdAt: member.createdAt,
            lastLoginAt: member.lastLoginAt ?? null,
        })),
        pagination: {
            page: filters.page,
            limit: filters.limit,
            total,
            totalPages: Math.ceil(total / filters.limit),
        },
    };
}