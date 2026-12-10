
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import { getAuthenticatedUser } from "@/lib/auth/auth-guard.service";
import { enforceRateLimit } from "@/lib/security/rate-limit.service";
import {
  CartError,
  updateCartItem,
} from "@/lib/cart/cart.service";
import { updateCartItemSchema } from "@/lib/cart/cart-validation.schema";

export const runtime = "nodejs";

export async function PATCH(request: NextRequest) {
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

    const validation = updateCartItemSchema.safeParse(body);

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

    const cart = await updateCartItem(user.id, validation.data);

    return NextResponse.json({
      success: true,
      message: "Cart item updated successfully",
      cart,
    });
  } catch (error) {
    return apiErrorResponse(error, error instanceof CartError ? error : undefined);
  }
}


