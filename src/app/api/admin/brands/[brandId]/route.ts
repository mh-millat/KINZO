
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

async function authorizeAdmin(request: NextRequest) {
  const user = await getAuthenticatedUser(request);

  if (!user) {
    return {
      authorized: false as const,
      response: NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 }
      ),
    };
  }

  if (!hasAdminAccess(user)) {
    return {
      authorized: false as const,
      response: NextResponse.json(
        { success: false, message: "Admin access required" },
        { status: 403 }
      ),
    };
  }

  return { authorized: true as const };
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
      return NextResponse.json(
        { success: false, message: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const validation = updateBrandSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Validation failed",
          errors: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    const brand = await updateBrand(
      brandId,
      validation.data
    );

    return NextResponse.json({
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

    const result = await deleteBrand(brandId);

    return NextResponse.json({
      success: true,
      message: "Brand deleted successfully",
      data: result,
    });
  } catch (error) {
    return apiErrorResponse(error, error instanceof BrandError ? error : undefined);
  }
}



