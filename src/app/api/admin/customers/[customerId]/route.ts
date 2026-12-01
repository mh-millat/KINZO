import { NextRequest, NextResponse } from "next/server";

import { apiErrorResponse } from "@/lib/api-error";
import {
    getAuthenticatedUser,
    hasAdminAccess,
} from "@/lib/auth/auth-guard.service";
import {
    AdminCustomerError,
    getAdminCustomerDetails,
} from "@/lib/customer/admin-customer.service";

export const runtime = "nodejs";

type RouteContext = {
    params: Promise<{ customerId: string }>;
};

export async function GET(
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

        if (!hasAdminAccess(user)) {
            return NextResponse.json(
                { success: false, message: "Admin access required" },
                { status: 403 }
            );
        }

        const { customerId } = await params;
        const data = await getAdminCustomerDetails(customerId);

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
