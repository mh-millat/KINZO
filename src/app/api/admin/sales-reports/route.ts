import { NextRequest, NextResponse } from "next/server";

import { getAuthenticatedUser, hasAdminAccess } from "@/lib/auth/auth-guard.service";
import { apiErrorResponse } from "@/lib/api-error";
import { getAdminSalesReport } from "@/lib/admin/admin-sales-reports.service";
import { adminSalesReportFilterSchema } from "@/lib/admin/admin-sales-reports-validation.schema";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
    try {
        const user = await getAuthenticatedUser(request);

        if (!user) {
            return NextResponse.json(
                { success: false, message: "Authentication required" },
                { status: 401 }
            );
        }

        if (!hasAdminAccess(user)) {
            return NextResponse.json(
                { success: false, message: "Admin access required" },
                { status: 403 }
            );
        }

        const parsed = adminSalesReportFilterSchema.safeParse(
            Object.fromEntries(request.nextUrl.searchParams.entries())
        );

        if (!parsed.success) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid sales report filters",
                    errors: parsed.error.flatten(),
                },
                { status: 400 }
            );
        }

        const data = await getAdminSalesReport(parsed.data);

        return NextResponse.json({
            success: true,
            data,
        });
    } catch (error) {
        return apiErrorResponse(error);
    }
}
