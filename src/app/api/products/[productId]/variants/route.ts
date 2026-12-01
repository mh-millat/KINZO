
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import {
    getAuthenticatedUser,
    hasRole,
} from "@/lib/auth/auth-guard.service";

import {
    getProductVariants,
} from "@/lib/product/product-variant.service";

import {
    ProductError,
} from "@/lib/product/product.service";

export const runtime = "nodejs";

type RouteContext = {
    params: Promise<{ productId: string }>;
};

export async function GET(
    request: NextRequest,
    context: RouteContext,
) {
    try {
        const user = await getAuthenticatedUser(request);

        if (!user) {
            return NextResponse.json(
                { success: false, message: "Authentication required" },
                { status: 401 },
            );
        }

        if (!hasRole(user, ["MEMBER", "ADMIN", "OWNER"])) {
            return NextResponse.json(
                { success: false, message: "Access denied" },
                { status: 403 },
            );
        }

        const { productId } = await context.params;

        const variants = await getProductVariants(
            productId,
            (user.role === "ADMIN" || user.role === "OWNER"),
        );

        return NextResponse.json({
            success: true,
            data: variants,
        });
    } catch (error) {
        return apiErrorResponse(error, error instanceof ProductError ? error : undefined);
    }
}


