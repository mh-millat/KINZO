
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import {
    getAuthenticatedUser,
    hasAdminAccess,
} from "@/lib/auth/auth-guard.service";

import {
    getStockMovementHistory,
    InventoryError,
} from "@/lib/inventory/inventory.service";

export const runtime = "nodejs";

type RouteContext = {
    params: Promise<{
        productId: string;
    }>;
};

export async function GET(
    request: NextRequest,
    context: RouteContext,
) {
    try {
        const user = await getAuthenticatedUser(request);

        if (!user) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Authentication required",
                },
                { status: 401 },
            );
        }

        if (!hasAdminAccess(user)) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Admin access required",
                },
                { status: 403 },
            );
        }

        const { productId } = await context.params;

        const pageParam = request.nextUrl.searchParams.get("page");
        const limitParam = request.nextUrl.searchParams.get("limit");

        const page = pageParam === null ? 1 : Number(pageParam);
        const limit = limitParam === null ? 20 : Number(limitParam);

        const data = await getStockMovementHistory(
            productId,
            page,
            limit,
        );

        return NextResponse.json({
            success: true,
            data,
        });
    } catch (error) {
        return apiErrorResponse(error, error instanceof InventoryError ? error : undefined);
    }
}



