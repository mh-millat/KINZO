import { NextRequest, NextResponse } from "next/server";

import { apiErrorResponse } from "@/lib/api-error";
import { writeAdminAuditLog } from "@/lib/admin/admin-audit-log.service";
import {
    getAuthenticatedUser,
    hasAdminAccess,
} from "@/lib/auth/auth-guard.service";
import {
    AdminOrderError,
    getAdminOrderDetails,
} from "@/lib/order/admin-order.service";
import { updateAdminOrder } from "@/lib/order/admin-order-status.service";
import { adminOrderUpdateSchema } from "@/lib/order/admin-order-validation.schema";

export const runtime = "nodejs";

type RouteContext = {
    params: Promise<{ orderId: string }>;
};

export async function GET(
    request: NextRequest,
    context: RouteContext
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

        const { orderId } = await context.params;
        const data = await getAdminOrderDetails(orderId);

        const response = NextResponse.json({ success: true, data });
        response.headers.set("Cache-Control", "no-store");
        return response;
    } catch (error) {
        return apiErrorResponse(
            error,
            error instanceof AdminOrderError ? error : undefined
        );
    }
}

export async function PATCH(
    request: NextRequest,
    context: RouteContext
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

        let body: unknown;

        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { success: false, message: "Invalid JSON request body" },
                { status: 400 }
            );
        }

        const parsed = adminOrderUpdateSchema.safeParse(body);

        if (!parsed.success) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid order update data",
                    errors: parsed.error.flatten(),
                },
                { status: 400 }
            );
        }

        const { orderId } = await context.params;

        const data = await updateAdminOrder(
            orderId,
            user.id,
            parsed.data,
            {
                ipAddress: request.headers.get("x-real-ip"),
                userAgent: request.headers.get("user-agent"),
            }
        );


        const response = NextResponse.json({ success: true, data });
        response.headers.set("Cache-Control", "no-store");
        return response;
    } catch (error) {
        return apiErrorResponse(
            error,
            error instanceof AdminOrderError ? error : undefined
        );
    }
}
