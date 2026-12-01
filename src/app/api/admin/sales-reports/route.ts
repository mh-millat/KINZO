import { NextRequest, NextResponse } from "next/server";

import { getAuthenticatedUser, hasAdminAccess } from "@/lib/auth/auth-guard.service";
import { apiErrorResponse } from "@/lib/api-error";
import { getAdminSalesReport } from "@/lib/admin/admin-sales-reports.service";
import { adminSalesReportFilterSchema } from "@/lib/admin/admin-sales-reports-validation.schema";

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

        if (!hasAdminAccess(user)) {
            return noStoreJson(
                { success: false, message: "Admin access required" },
                403
            );
        }

        const parsed = adminSalesReportFilterSchema.safeParse(
            Object.fromEntries(request.nextUrl.searchParams.entries())
        );

        if (!parsed.success) {
            return noStoreJson(
                {
                    success: false,
                    message: "Invalid sales report filters",
                    errors: parsed.error.flatten(),
                },
                400
            );
        }

        const data = await getAdminSalesReport(parsed.data);

        return noStoreJson({
            success: true,
            data,
        });
    } catch (error) {
        return apiErrorResponse(error);
    }
}
