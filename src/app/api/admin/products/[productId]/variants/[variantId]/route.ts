
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import {
  getAuthenticatedUser,
  hasAdminAccess,
} from "@/lib/auth/auth-guard.service";

import {
  updateProductVariant,
  deleteProductVariant,
} from "@/lib/product/product-variant.service";

import {
  ProductError,
} from "@/lib/product/product.service";

import {
  updateProductVariantSchema,
  productVariantParamsSchema,
} from "@/lib/product/product-variant-validation.schema";

function noStore(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  return response;
}
export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{
    productId: string;
    variantId: string;
  }>;
};

async function authorizeAdmin(request: NextRequest) {
  const user = await getAuthenticatedUser(request);

  if (!user) {
    return {
      authorized: false as const,
      response: noStore(NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 },
      )),
    };
  }

  if (!hasAdminAccess(user)) {
    return {
      authorized: false as const,
      response: noStore(NextResponse.json(
        { success: false, message: "Admin access required" },
        { status: 403 },
      )),
    };
  }

  return { authorized: true as const, user };
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext,
) {
  try {
    const auth = await authorizeAdmin(request);

    if (!auth.authorized) {
      return auth.response;
    }

    const params = await context.params;
    const paramsValidation = productVariantParamsSchema.safeParse(params);

    if (!paramsValidation.success) {
      return noStore(NextResponse.json(
        { success: false, message: "Invalid product or variant ID" },
        { status: 400 },
      ));
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return noStore(NextResponse.json(
        { success: false, message: "Invalid JSON body" },
        { status: 400 },
      ));
    }

    const validation = updateProductVariantSchema.safeParse(body);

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

    const variant = await updateProductVariant(
      paramsValidation.data.productId,
      paramsValidation.data.variantId,
      validation.data,
      auth.user.id,
      request,
    );

    return noStore(NextResponse.json({
      success: true,
      message: "Product variant updated successfully",
      data: variant,
    }));
  } catch (error) {
    return noStore(apiErrorResponse(error, error instanceof ProductError ? error : undefined));
  }
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext,
) {
  try {
    const auth = await authorizeAdmin(request);

    if (!auth.authorized) {
      return auth.response;
    }

    const params = await context.params;
    const paramsValidation = productVariantParamsSchema.safeParse(params);

    if (!paramsValidation.success) {
      return noStore(NextResponse.json(
        { success: false, message: "Invalid product or variant ID" },
        { status: 400 },
      ));
    }

    const result = await deleteProductVariant(
      paramsValidation.data.productId,
      paramsValidation.data.variantId,
      auth.user.id,
      request,
    );

    return noStore(NextResponse.json({
      success: true,
      message: "Variant operation completed successfully",
      data: result,
    }));
  } catch (error) {
    return noStore(apiErrorResponse(error, error instanceof ProductError ? error : undefined));
  }
}



