import { NextRequest, NextResponse } from "next/server";

import { apiErrorResponse } from "@/lib/api-error";
import {
    getAuthenticatedUser,
    hasAdminAccess,
} from "@/lib/auth/auth-guard.service";
import {
    adminOrderListSchema,
} from "@/lib/order/admin-order-validation.schema";
import {
    getAdminOrders,
    AdminOrderError,
} from "@/lib/order/admin-order.service";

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

        const parsed = adminOrderListSchema.safeParse(
            Object.fromEntries(request.nextUrl.searchParams.entries())
        );

        if (!parsed.success) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid order filters",
                    errors: parsed.error.flatten(),
                },
                { status: 400 }
            );
        }

        const result = await getAdminOrders(parsed.data);

        const response = NextResponse.json({ success: true, ...result });
        response.headers.set("Cache-Control", "no-store");
        return response;
    } catch (error) {
        return apiErrorResponse(
            error,
            error instanceof AdminOrderError ? error : undefined
        );
    }
}
