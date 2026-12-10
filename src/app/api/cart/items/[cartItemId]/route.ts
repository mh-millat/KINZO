
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import { getAuthenticatedUser } from "@/lib/auth/auth-guard.service";
import { enforceRateLimit } from "@/lib/security/rate-limit.service";
import {
  CartError,
  removeCartItem,
} from "@/lib/cart/cart.service";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{
    cartItemId: string;
  }>;
};

export async function DELETE(
  request: NextRequest,
  context: RouteContext
) {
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

    const { cartItemId } = await context.params;

    const cart = await removeCartItem(user.id, cartItemId);

    return NextResponse.json({
      success: true,
      message: "Cart item removed successfully",
      cart,
    });
  } catch (error) {
    return apiErrorResponse(error, error instanceof CartError ? error : undefined);
  }
}


