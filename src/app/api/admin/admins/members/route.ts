import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser, hasOwnerRole } from "@/lib/auth/auth-guard.service";
import { apiErrorResponse } from "@/lib/api-error";
import { adminManagementListSchema } from "@/lib/admin/admin-management-validation.schema";
import { getAdminManagementMembers, AdminManagementError } from "@/lib/admin/admin-management.service";

export const runtime = "nodejs";

function noStoreJson(body: unknown, status = 200) {
    return NextResponse.json(body, {
        status,
        headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
}

export async function GET(request: NextRequest) {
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

        const parsed = adminManagementListSchema.safeParse(
            Object.fromEntries(request.nextUrl.searchParams.entries())
        );
        if (!parsed.success) {
            return noStoreJson(
                {
                    success: false,
                    message: "Invalid query parameters",
                    errors: parsed.error.flatten(),
                },
                400
            );
        }

        const data = await getAdminManagementMembers(parsed.data);
        return noStoreJson({ success: true, data });
    } catch (error) {
        return apiErrorResponse(
            error,
            error instanceof AdminManagementError ? error : undefined
        );
    }
}
