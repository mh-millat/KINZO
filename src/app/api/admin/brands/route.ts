import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import {
  getAuthenticatedUser,
  hasAdminAccess,
} from "@/lib/auth/auth-guard.service";

import {
  createBrand,
  getBrands,
  BrandError,
} from "@/lib/brand/brand.service";

import { createBrandSchema } from "@/lib/brand/brand-validation.schema";

export const runtime = "nodejs";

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

export async function GET(request: NextRequest) {
  try {
    const auth = await authorizeAdmin(request);
    if (!auth.authorized) return auth.response;

    const brands = await getBrands();

    return noStoreJson({
      success: true,
      data: brands,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await authorizeAdmin(request);
    if (!auth.authorized) return auth.response;

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return noStoreJson(
        { success: false, message: "Invalid JSON body" },
        400
      );
    }

    const validation = createBrandSchema.safeParse(body);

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

    const brand = await createBrand(validation.data, {
      actorUserId: auth.user.id,
      request,
    });

    return noStoreJson(
      {
        success: true,
        message: "Brand created successfully",
        data: brand,
      },
      201
    );
  } catch (error) {
    return apiErrorResponse(error, error instanceof BrandError ? error : undefined);
  }
}
