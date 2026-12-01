
import { NextRequest, NextResponse } from "next/server";

import { getAuthenticatedUser } from "@/lib/auth/auth-guard.service";
import {
    addCartItem,
    getCart,
    CartError,
} from "@/lib/cart/cart.service";
import { addCartItemSchema } from "@/lib/cart/cart-validation.schema";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
    try {
        const user = await getAuthenticatedUser(request);

        if (!user || user.role !== "MEMBER") {
            return NextResponse.json(
                { success: false, message: "Authentication required" },
                { status: 401 }
            );
        }

        const cart = await getCart(user.id);

        return NextResponse.json({
            success: true,
            cart,
        });
    } catch (error) {
        console.error("KINZO cart fetch error:", error);

        return NextResponse.json(
            { success: false, message: "Unable to fetch cart" },
            { status: 500 }
        );
    }
}

export async function POST(request: NextRequest) {
    try {
        const user = await getAuthenticatedUser(request);

        if (!user || user.role !== "MEMBER") {
            return NextResponse.json(
                { success: false, message: "Authentication required" },
                { status: 401 }
            );
        }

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

        return NextResponse.json(
            {
                success: true,
                message: "Product added to cart",
                cart,
            },
            { status: 200 }
        );
    } catch (error) {
        if (error instanceof CartError) {
            return NextResponse.json(
                { success: false, message: error.message },
                { status: error.statusCode }
            );
        }

        console.error("KINZO add to cart error:", error);

        return NextResponse.json(
            { success: false, message: "Unable to add product to cart" },
            { status: 500 }
        );
    }
}

