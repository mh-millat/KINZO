import { NextRequest, NextResponse } from "next/server";

import { apiErrorResponse } from "@/lib/api-error";
import {
    getAuthenticatedUser,
    hasAdminAccess,
} from "@/lib/auth/auth-guard.service";
import {
    AdminCustomerError,
    getAdminCustomers,
} from "@/lib/customer/admin-customer.service";
import { adminCustomerListSchema } from "@/lib/customer/admin-customer-validation.schema";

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

        const parsed = adminCustomerListSchema.safeParse(
            Object.fromEntries(request.nextUrl.searchParams.entries())
        );

        if (!parsed.success) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid customer filters",
                    errors: parsed.error.flatten(),
                },
                { status: 400 }
            );
        }

        const data = await getAdminCustomers(parsed.data);

        return NextResponse.json(
            { success: true, data },
            { headers: { "Cache-Control": "no-store" } }
        );
    } catch (error) {
        return apiErrorResponse(
            error,
            error instanceof AdminCustomerError ? error : undefined
        );
    }
}
