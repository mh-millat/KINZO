import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import { getAuthenticatedUser } from "@/lib/auth/auth-guard.service";
import {
  WishlistError,
  getWishlist,
  addWishlistItem,
  clearWishlist,
} from "@/lib/wishlist/wishlist.service";
import { addWishlistItemSchema } from "@/lib/wishlist/wishlist-validation.schema";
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

    const wishlist = await getWishlist(user.id);

    return NextResponse.json({ success: true, wishlist });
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

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid request body" },
        { status: 400 }
      );
    }

    const validation = addWishlistItemSchema.safeParse(body);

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

    const wishlist = await addWishlistItem(user.id, validation.data);

    await Promise.all([
      logUserActivity({
        userId: user.id,
        action: "WISHLIST_ADD",
        category: "WISHLIST",
        description: "Added product to wishlist",
        path: "/wishlist",
        request,
        metadata: { productId: validation.data.productId },
      }),
      touchLatestSessionActivity(user.id),
    ]);

    return NextResponse.json(
      { success: true, message: "Product added to wishlist", wishlist },
      { status: 200 }
    );
  } catch (error) {
    return apiErrorResponse(error, error instanceof WishlistError ? error : undefined);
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

    const wishlist = await clearWishlist(user.id);

    return NextResponse.json({
      success: true,
      message: "Wishlist cleared successfully",
      wishlist,
    });
  } catch (error) {
    return apiErrorResponse(error, error instanceof WishlistError ? error : undefined);
  }
}
