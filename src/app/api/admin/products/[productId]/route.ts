
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import {
  getAuthenticatedUser,
  hasAdminAccess,
} from "@/lib/auth/auth-guard.service";

import {
  updateProduct,
  deleteProduct,
  getAdminProductDetails,
  ProductError,
} from "@/lib/product/product.service";

import {
  updateProductSchema,
} from "@/lib/product/product-validation.schema";
import { verifyUploadedProductImage, deleteUploadedProductImage } from "@/lib/upload/cloudinary.service";

export const runtime = "nodejs";

function noStore(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  return response;
}
type RouteContext = {
  params: Promise<{ productId: string }>;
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

export async function GET(
  request: NextRequest,
  context: RouteContext,
) {
  try {
    const auth = await authorizeAdmin(request);

    if (!auth.authorized) {
      return auth.response;
    }

    const { productId } = await context.params;
    const product = await getAdminProductDetails(productId);

    return noStore(NextResponse.json({
      success: true,
      data: product,
    }));
  } catch (error) {
    return noStore(apiErrorResponse(error, error instanceof ProductError ? error : undefined));
  }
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

    const validation = updateProductSchema.safeParse(body);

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

    for (const image of validation.data.images ?? []) {
      if (!("id" in image) && image.publicId) {
        await verifyUploadedProductImage(image.publicId, image.imageUrl, auth.user.id);
      }
    }

    const result = await updateProduct(productId, validation.data, auth.user.id, request);

    for (const image of result.removedImages) {
      if (image.publicId && image.uploadedBy) {
        try {
          await deleteUploadedProductImage(image.publicId, image.uploadedBy);
        } catch (cleanupError) {
          console.error("Product image cleanup failed:", cleanupError);
        }
      }
    }

    const product = result.product;

    return noStore(NextResponse.json({
      success: true,
      message: "Product updated successfully",
      data: product,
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

    const { productId } = await context.params;

    const result = await deleteProduct(productId, auth.user.id, request);

    return noStore(NextResponse.json({
      success: true,
      message: "Product deleted successfully",
      data: result,
    }));
  } catch (error) {
    return noStore(apiErrorResponse(error, error instanceof ProductError ? error : undefined));
  }
}




