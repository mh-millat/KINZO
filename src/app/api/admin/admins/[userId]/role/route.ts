import { NextRequest, NextResponse } from "next/server";

import { apiErrorResponse } from "@/lib/api-error";
import {
    getAuthenticatedUser,
    hasOwnerRole,
} from "@/lib/auth/auth-guard.service";
import {
    AdminManagementError,
    updateManagedAdminRole,
} from "@/lib/admin/admin-management.service";
import { adminRoleUpdateSchema } from "@/lib/admin/admin-management-validation.schema";

export const runtime = "nodejs";

type RouteContext = {
    params: Promise<{ userId: string }>;
};

export async function PATCH(
    request: NextRequest,
    { params }: RouteContext
) {
    try {
        const user = await getAuthenticatedUser(request);

        if (!user) {
            return NextResponse.json(
                { success: false, message: "Authentication required" },
                { status: 401 }
            );
        }

        if (!hasOwnerRole(user)) {
            return NextResponse.json(
                { success: false, message: "Owner access required" },
                { status: 403 }
            );
        }

        let body: unknown;

        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { success: false, message: "Invalid JSON body" },
                { status: 400 }
            );
        }

        const parsed = adminRoleUpdateSchema.safeParse(body);

        if (!parsed.success) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid admin role request",
                    errors: parsed.error.flatten(),
                },
                { status: 400 }
            );
        }

        const { userId } = await params;

        const data = await updateManagedAdminRole(
            userId,
            user.id,
            parsed.data,
            {
                ipAddress: request.headers.get("x-real-ip"),
                userAgent: request.headers.get("user-agent"),
            }
        );

        return NextResponse.json(
            {
                success: true,
                message: data.changed
                    ? "Admin role updated successfully"
                    : "User already has this role",
                data,
            },
            { headers: { "Cache-Control": "no-store" } }
        );
    } catch (error) {
        return apiErrorResponse(
            error,
            error instanceof AdminManagementError ? error : undefined
        );
    }
}
