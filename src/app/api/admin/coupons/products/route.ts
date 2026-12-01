import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import {
    getAuthenticatedUser,
    hasAdminAccess,
} from "@/lib/auth/auth-guard.service";
import {
    ProductError,
    searchPublishedProductsForCoupon,
} from "@/lib/product/product.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function response(data: unknown, status = 200) {
    return NextResponse.json(data, {
        status,
        headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
}

export async function GET(request: NextRequest) {
    try {
        const user = await getAuthenticatedUser(request);

        if (!user) {
            return response(
                { success: false, message: "Authentication required" },
                401
            );
        }

        if (!hasAdminAccess(user)) {
            return response(
                { success: false, message: "Admin access required" },
                403
            );
        }

        const params = request.nextUrl.searchParams;
        const pageValue = params.get("page") ?? "1";
        const limitValue = params.get("limit") ?? "20";

        if (
            !/^[1-9]\d*$/.test(pageValue) ||
            !/^[1-9]\d*$/.test(limitValue)
        ) {
            return response(
                { success: false, message: "Invalid pagination parameters" },
                400
            );
        }

        const page = Number(pageValue);
        const limit = Number(limitValue);

        if (
            !Number.isSafeInteger(page) ||
            !Number.isSafeInteger(limit) ||
            limit > 50
        ) {
            return response(
                { success: false, message: "Page must be positive and limit must be between 1 and 50" },
                400
            );
        }

        const result = await searchPublishedProductsForCoupon({
            search: params.get("search") ?? undefined,
            categoryId: params.get("categoryId") ?? undefined,
            page,
            limit,
        });

        return response({ success: true, ...result });
    } catch (error) {
        return apiErrorResponse(
            error,
            error instanceof ProductError ? error : undefined
        );
    }
}
