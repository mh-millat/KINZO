
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import {
  getAuthenticatedUser,
  hasAdminAccess,
} from "@/lib/auth/auth-guard.service";
import {
  createCoupon,
  getCoupons,
  CouponError,
} from "@/lib/coupon/coupon.service";
import { createCouponSchema } from "@/lib/coupon/coupon-validation.schema";

export const runtime = "nodejs";

function noStoreJson(body: unknown, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "private, no-store, max-age=0");
  return NextResponse.json(body, { ...init, headers });
}

async function authorizeAdmin(request: NextRequest) {
  const user = await getAuthenticatedUser(request);

  if (!user) {
    return {
      authorized: false as const,
      response: noStoreJson(
        { success: false, message: "Authentication required" },
        { status: 401 }
      ),
    };
  }

  if (!hasAdminAccess(user)) {
    return {
      authorized: false as const,
      response: noStoreJson(
        { success: false, message: "Admin access required" },
        { status: 403 }
      ),
    };
  }

  return { authorized: true as const, user };
}


export async function GET(request: NextRequest) {
  try {
    const auth = await authorizeAdmin(request);

    if (!auth.authorized) {
      return auth.response;
    }

    const searchParams = request.nextUrl.searchParams;

    const pageValue = searchParams.get("page") ?? "1";
    const limitValue = searchParams.get("limit") ?? "20";

    if (
      !/^[1-9]\d*$/.test(pageValue) ||
      !/^[1-9]\d*$/.test(limitValue)
    ) {
      return noStoreJson(
        {
          success: false,
          message: "Invalid pagination parameters",
        },
        { status: 400 }
      );
    }

    const page = Number(pageValue);
    const limit = Number(limitValue);

    if (
      !Number.isSafeInteger(page) ||
      !Number.isSafeInteger(limit) ||
      limit > 50
    ) {
      return noStoreJson(
        {
          success: false,
          message: "Page must be a positive safe integer and limit must be between 1 and 50",
        },
        { status: 400 }
      );
    }

    const search = searchParams.get("search") ?? "";
    const status = searchParams.get("status") ?? "ALL";

    if (search.length > 100) {
      return noStoreJson(
        { success: false, message: "Search query is too long" },
        { status: 400 }
      );
    }

    const allowedStatuses = ["ALL", "ACTIVE", "INACTIVE", "SCHEDULED", "EXPIRED", "LIMIT_REACHED"];
    if (!allowedStatuses.includes(status)) {
      return noStoreJson(
        { success: false, message: "Invalid coupon status filter" },
        { status: 400 }
      );
    }

    const result = await getCoupons(page, limit, { search, status });

    return noStoreJson({
      success: true,
      data: result.data,
      pagination: result.pagination,
    }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
  } catch (error) {
    return apiErrorResponse(error, error instanceof CouponError ? error : undefined);
  }
}


export async function POST(request: NextRequest) {
  try {
    const auth = await authorizeAdmin(request);

    if (!auth.authorized) {
      return auth.response;
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return noStoreJson(
        {
          success: false,
          message: "Invalid JSON body",
        },
        { status: 400 }
      );
    }

    const validation = createCouponSchema.safeParse(body);

    if (!validation.success) {
      const fieldErrors = validation.error.issues.reduce<
        Record<string, string[]>
      >((errors, issue) => {
        const field = issue.path.join(".") || "general";

        if (!errors[field]) {
          errors[field] = [];
        }

        errors[field].push(issue.message);

        return errors;
      }, {});

      return noStoreJson(
        {
          success: false,
          message: "Please check the highlighted fields and try again.",
          errors: fieldErrors,
        },
        { status: 400 }
      );
    }

    const coupon = await createCoupon(validation.data, { actorUserId: auth.user.id, request });

    return noStoreJson(
      {
        success: true,
        message: "Coupon created successfully",
        data: coupon,
      },
      { status: 201, headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (error) {
    return apiErrorResponse(error, error instanceof CouponError ? error : undefined);
  }
}



