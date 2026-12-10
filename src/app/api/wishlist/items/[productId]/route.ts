
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import { getAuthenticatedUser } from "@/lib/auth/auth-guard.service";
import {
  WishlistError,
  removeWishlistItem,
} from "@/lib/wishlist/wishlist.service";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{
    productId: string;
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

    const { productId } = await context.params;

    const wishlist = await removeWishlistItem(
      user.id,
      productId
    );

    return NextResponse.json({
      success: true,
      message: "Product removed from wishlist",
      wishlist,
    });
  } catch (error) {
    return apiErrorResponse(error, error instanceof WishlistError ? error : undefined);
  }
}


