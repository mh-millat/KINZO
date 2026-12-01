import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import {
  getAuthenticatedUser,
  hasAdminAccess,
} from "@/lib/auth/auth-guard.service";

import {
  updateBrand,
  deleteBrand,
  BrandError,
} from "@/lib/brand/brand.service";

import { updateBrandSchema } from "@/lib/brand/brand-validation.schema";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ brandId: string }>;
};

function noStoreJson(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}

async function authorizeAdmin(request: NextRequest) {
  const user = await getAuthenticatedUser(request);

  if (!user) {
    return {
      authorized: false as const,
      response: noStoreJson(
        { success: false, message: "Authentication required" },
        401
      ),
    };
  }

  if (!hasAdminAccess(user)) {
    return {
      authorized: false as const,
      response: noStoreJson(
        { success: false, message: "Admin access required" },
        403
      ),
    };
  }

  return { authorized: true as const, user };
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const auth = await authorizeAdmin(request);
    if (!auth.authorized) return auth.response;

    const { brandId } = await context.params;

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return noStoreJson(
        { success: false, message: "Invalid JSON body" },
        400
      );
    }

    const validation = updateBrandSchema.safeParse(body);

    if (!validation.success) {
      return noStoreJson(
        {
          success: false,
          message: "Validation failed",
          errors: validation.error.flatten(),
        },
        400
      );
    }

    const brand = await updateBrand(
      brandId,
      validation.data,
      {
        actorUserId: auth.user.id,
        request,
      }
    );

    return noStoreJson({
      success: true,
      message: "Brand updated successfully",
      data: brand,
    });
  } catch (error) {
    return apiErrorResponse(error, error instanceof BrandError ? error : undefined);
  }
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const auth = await authorizeAdmin(request);
    if (!auth.authorized) return auth.response;

    const { brandId } = await context.params;

    const result = await deleteBrand(brandId, {
      actorUserId: auth.user.id,
      request,
    });

    return noStoreJson({
      success: true,
      message: "Brand deleted successfully",
      data: result,
    });
  } catch (error) {
    return apiErrorResponse(error, error instanceof BrandError ? error : undefined);
  }
}
