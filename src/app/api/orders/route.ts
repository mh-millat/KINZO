
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import { getAuthenticatedUser } from "@/lib/auth/auth-guard.service";
import { enforceRateLimit } from "@/lib/security/rate-limit.service";
import {
    OrderError,
    createOrder,
    getUserOrders,
} from "@/lib/order/order.service";
import { createOrderSchema } from "@/lib/order/order-validation.schema";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
    try {
        const user = await getAuthenticatedUser(request);

        if (!user || !["MEMBER", "ADMIN"].includes(user.role)) {
            return NextResponse.json(
                { success: false, message: "Authentication required" },
                { status: 401 }
            );
        }

        const rateLimited = await enforceRateLimit(request, {
            prefix: "kinzo:orders:list",
            limit: 60,
            window: "1 m",
            identifier: `user:${user.id}`,
        });
        if (rateLimited) return rateLimited;

        const orders = await getUserOrders(user.id);

        return NextResponse.json({
            success: true,
            count: orders.length,
            orders,
        });
    } catch (error) {
        return apiErrorResponse(error, error instanceof OrderError ? error : undefined);
    }
}

export async function POST(request: NextRequest) {
    try {
        const user = await getAuthenticatedUser(request);

        if (!user || !["MEMBER", "ADMIN"].includes(user.role)) {
            return NextResponse.json(
                { success: false, message: "Authentication required" },
                { status: 401 }
            );
        }

        const rateLimited = await enforceRateLimit(request, {
            prefix: "kinzo:orders:create",
            limit: 10,
            window: "10 m",
            identifier: `user:${user.id}`,
        });
        if (rateLimited) return rateLimited;

        let body: unknown;

        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { success: false, message: "Invalid request body" },
                { status: 400 }
            );
        }

        const validation = createOrderSchema.safeParse(body);

        if (!validation.success) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Validation failed",
                    errors: validation.error.flatten().fieldErrors,
                },
                { status: 400 }
            );
        }

        const order = await createOrder(user.id, validation.data);

        return NextResponse.json(
            {
                success: true,
                message: "Order created successfully",
                order,
            },
            { status: 201 }
        );
    } catch (error) {
        return apiErrorResponse(error, error instanceof OrderError ? error : undefined);
    }
}



