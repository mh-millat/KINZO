import { NextRequest, NextResponse } from "next/server";

import { apiErrorResponse } from "@/lib/api-error";
import {
    getAuthenticatedUser,
    hasAdminAccess,
} from "@/lib/auth/auth-guard.service";
import {
    AdminCustomerError,
    updateAdminCustomerStatus,
} from "@/lib/customer/admin-customer.service";
import { adminCustomerStatusSchema } from "@/lib/customer/admin-customer-validation.schema";

export const runtime = "nodejs";

type RouteContext = {
    params: Promise<{ customerId: string }>;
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
                { success: false, message: "Invalid JSON body" },
                { status: 400 }
            );
        }

        const parsed = adminCustomerStatusSchema.safeParse(body);

        if (!parsed.success) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid customer status request",
                    errors: parsed.error.flatten(),
                },
                { status: 400 }
            );
        }

        const { customerId } = await params;

        const data = await updateAdminCustomerStatus(
            customerId,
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
                    ? "Customer status updated successfully"
                    : "Customer status is already up to date",
                data,
            },
            { headers: { "Cache-Control": "no-store" } }
        );
    } catch (error) {
        return apiErrorResponse(
            error,
            error instanceof AdminCustomerError ? error : undefined
        );
    }
}
