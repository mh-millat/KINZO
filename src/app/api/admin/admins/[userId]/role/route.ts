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

function noStoreJson(body: unknown, status = 200) {
    return NextResponse.json(body, {
        status,
        headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
}

export async function PATCH(
    request: NextRequest,
    { params }: RouteContext
) {
    try {
        const user = await getAuthenticatedUser(request);

        if (!user) {
            return noStoreJson(
                { success: false, message: "Authentication required" },
                401
            );
        }

        if (!hasOwnerRole(user)) {
            return noStoreJson(
                { success: false, message: "Owner access required" },
                403
            );
        }

        let body: unknown;

        try {
            body = await request.json();
        } catch {
            return noStoreJson(
                { success: false, message: "Invalid JSON body" },
                400
            );
        }

        const parsed = adminRoleUpdateSchema.safeParse(body);

        if (!parsed.success) {
            return noStoreJson(
                {
                    success: false,
                    message: "Invalid admin role request",
                    errors: parsed.error.flatten(),
                },
                400
            );
        }

        const { userId } = await params;

        const data = await updateManagedAdminRole(
            userId,
            user.id,
            parsed.data,
            request
        );

        return noStoreJson({
            success: true,
            message: data.changed
                ? "Admin role updated successfully"
                : "User already has this role",
            data,
        });
    } catch (error) {
        return apiErrorResponse(
            error,
            error instanceof AdminManagementError ? error : undefined
        );
    }
}
