import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { getAuthenticatedUser } from "@/lib/auth/auth-guard.service";
import { enforceRateLimit } from "@/lib/security/rate-limit.service";
import {
    CartError,
    getCart,
    addCartItem,
    clearCart,
} from "@/lib/cart/cart.service";
import { addCartItemSchema } from "@/lib/cart/cart-validation.schema";
import { logUserActivity, touchLatestSessionActivity } from "@/lib/activity/user-activity.service";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
    try {
        const user = await getAuthenticatedUser(request);

        if (!user || !["MEMBER", "ADMIN", "OWNER"].includes(user.role)) {
            return NextResponse.json(
                { success: false, message: "Authentication required" },
                { status: 401 }
            );
        }

        const rateLimited = await enforceRateLimit(request, {
            prefix: "kinzo:cart",
            limit: 60,
            window: "1 m",
            identifier: `user:${user.id}`,
        });
        if (rateLimited) return rateLimited;

        const cart = await getCart(user.id);

        return NextResponse.json({
            success: true,
            cart,
        });
    } catch (error) {
        return apiErrorResponse(error);
    }
}

export async function POST(request: NextRequest) {
    try {
        const user = await getAuthenticatedUser(request);

        if (!user || !["MEMBER", "ADMIN", "OWNER"].includes(user.role)) {
            return NextResponse.json(
                { success: false, message: "Authentication required" },
                { status: 401 }
            );
        }

        const rateLimited = await enforceRateLimit(request, {
            prefix: "kinzo:cart",
            limit: 60,
            window: "1 m",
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

        const validation = addCartItemSchema.safeParse(body);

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

        const cart = await addCartItem(user.id, validation.data);

        await Promise.all([
            logUserActivity({
                userId: user.id,
                action: "CART_ADD",
                category: "CART",
                description: `Added item to cart (qty ${validation.data.quantity})`,
                path: "/cart",
                request,
                metadata: { productId: validation.data.productId, variantId: validation.data.variantId ?? null },
            }),
            touchLatestSessionActivity(user.id),
        ]);

        return NextResponse.json(
            {
                success: true,
                message: "Product added to cart",
                cart,
            },
            { status: 200 }
        );
    } catch (error) {
        return apiErrorResponse(error, error instanceof CartError ? error : undefined);
    }
}

export async function DELETE(request: NextRequest) {
    try {
        const user = await getAuthenticatedUser(request);

        if (!user || !["MEMBER", "ADMIN", "OWNER"].includes(user.role)) {
            return NextResponse.json(
                { success: false, message: "Authentication required" },
                { status: 401 }
            );
        }

        const rateLimited = await enforceRateLimit(request, {
            prefix: "kinzo:cart",
            limit: 60,
            window: "1 m",
            identifier: `user:${user.id}`,
        });
        if (rateLimited) return rateLimited;

        const cart = await clearCart(user.id);

        return NextResponse.json({
            success: true,
            message: "Cart cleared successfully",
            cart,
        });
    } catch (error) {
        return apiErrorResponse(error, error instanceof CartError ? error : undefined);
    }
}
