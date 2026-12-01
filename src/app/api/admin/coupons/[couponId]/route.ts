
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import {
  getAuthenticatedUser,
  hasAdminAccess,
} from "@/lib/auth/auth-guard.service";
import {
  getCouponById,
  updateCoupon,
  deactivateCoupon,
  CouponError,
} from "@/lib/coupon/coupon.service";
import { updateCouponSchema } from "@/lib/coupon/coupon-validation.schema";

export const runtime = "nodejs";

function noStoreJson(body: unknown, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "private, no-store, max-age=0");
  return NextResponse.json(body, { ...init, headers });
}

type RouteContext = {
  params: Promise<{ couponId: string }>;
};

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const user = await getAuthenticatedUser(request);

    if (!user) {
      return noStoreJson(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    if (!hasAdminAccess(user)) {
      return noStoreJson(
        { success: false, message: "Admin access required" },
        { status: 403 }
      );
    }

    const { couponId } = await context.params;

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return noStoreJson(
        { success: false, message: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const validation = updateCouponSchema.safeParse(body);

    if (!validation.success) {
      return noStoreJson(
        {
          success: false,
          message: "Validation failed",
          errors: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    const coupon = await updateCoupon(couponId, validation.data, { actorUserId: user.id, request });

    return noStoreJson({
      success: true,
      message: "Coupon updated successfully",
      data: coupon,
    }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
  } catch (error) {
    return apiErrorResponse(error, error instanceof CouponError ? error : undefined);
  }
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const user = await getAuthenticatedUser(request);

    if (!user) {
      return noStoreJson(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    if (!hasAdminAccess(user)) {
      return noStoreJson(
        { success: false, message: "Admin access required" },
        { status: 403 }
      );
    }

    const { couponId } = await context.params;

    const coupon = await deactivateCoupon(couponId, { actorUserId: user.id, request });

    return noStoreJson({
      success: true,
      message: "Coupon deactivated successfully",
      data: coupon,
    }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
  } catch (error) {
    return apiErrorResponse(error, error instanceof CouponError ? error : undefined);
  }
}





export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const user = await getAuthenticatedUser(request);

    if (!user) {
      return noStoreJson(
        { success: false, message: "Authentication required" },
        { status: 401, headers: { "Cache-Control": "private, no-store, max-age=0" } }
      );
    }

    if (!hasAdminAccess(user)) {
      return noStoreJson(
        { success: false, message: "Admin access required" },
        { status: 403, headers: { "Cache-Control": "private, no-store, max-age=0" } }
      );
    }

    const { couponId } = await context.params;
    const coupon = await getCouponById(couponId);

    return noStoreJson(
      { success: true, data: coupon },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (error) {
    return apiErrorResponse(
      error,
      error instanceof CouponError ? error : undefined
    );
  }
}
