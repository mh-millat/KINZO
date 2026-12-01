import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser, hasOwnerRole } from "@/lib/auth/auth-guard.service";
import { apiErrorResponse } from "@/lib/api-error";
import { adminManagementListSchema } from "@/lib/admin/admin-management-validation.schema";
import { getAdminManagementMembers, AdminManagementError } from "@/lib/admin/admin-management.service";

export async function GET(request: NextRequest) {
    try {
        const user = await getAuthenticatedUser(request);
        if (!user || !hasOwnerRole(user)) {
            return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
        }

        const parsed = adminManagementListSchema.safeParse(
            Object.fromEntries(request.nextUrl.searchParams)
        );
        if (!parsed.success) {
            return NextResponse.json({ success: false, message: "Invalid query parameters" }, { status: 400 });
        }

        const data = await getAdminManagementMembers(parsed.data);
        return NextResponse.json({ success: true, data }, {
            headers: { "Cache-Control": "no-store" },
        });
    } catch (error) {
        if (error instanceof AdminManagementError) {
            return apiErrorResponse(error, error instanceof AdminManagementError ? error : undefined);
        }
        return apiErrorResponse(error, error instanceof AdminManagementError ? error : undefined);
    }
}