
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import {
  getAuthenticatedUser,
  hasAdminAccess,
} from "@/lib/auth/auth-guard.service";

import {
  createProductVariant,
} from "@/lib/product/product-variant.service";

import { ProductError } from "@/lib/product/product.service";

import {
  createProductVariantSchema,
} from "@/lib/product/product-variant-validation.schema";

function noStore(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  return response;
}
export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ productId: string }>;
};

export async function POST(
  request: NextRequest,
  context: RouteContext,
) {
  try {
    const user = await getAuthenticatedUser(request);

    if (!user) {
      return noStore(NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 },
      ));
    }

    if (!hasAdminAccess(user)) {
      return noStore(NextResponse.json(
        { success: false, message: "Admin access required" },
        { status: 403 },
      ));
    }

    const { productId } = await context.params;

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return noStore(NextResponse.json(
        { success: false, message: "Invalid JSON body" },
        { status: 400 },
      ));
    }

    const validation = createProductVariantSchema.safeParse(body);

    if (!validation.success) {
      return noStore(NextResponse.json(
        {
          success: false,
          message: "Validation failed",
          errors: validation.error.flatten(),
        },
        { status: 400 },
      ));
    }

    const variant = await createProductVariant(
      productId,
      user.id,
      validation.data,
      request,
    );

    return noStore(NextResponse.json(
      {
        success: true,
        message: "Product variant created successfully",
        data: variant,
      },
      { status: 201 },
    ));
  } catch (error) {
    return noStore(apiErrorResponse(error, error instanceof ProductError ? error : undefined));
  }
}



