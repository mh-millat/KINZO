import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-error";
import {
  getAuthenticatedUser,
  hasAdminAccess,
} from "@/lib/auth/auth-guard.service";
import {
  bulkUpdateProductFlashSale,
  ProductError,
} from "@/lib/product/product.service";

export const runtime = "nodejs";

const bulkFlashSaleSchema = z
  .object({
    productIds: z
      .array(z.string().regex(/^[a-f\d]{24}$/i, "Invalid product ID"))
      .min(1)
      .max(100),
    isFlashSale: z.boolean(),
  })
  .strict();

function noStore(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  return response;
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);

    if (!user) {
      return noStore(
        NextResponse.json(
          { success: false, message: "Authentication required" },
          { status: 401 },
        ),
      );
    }

    if (!hasAdminAccess(user)) {
      return noStore(
        NextResponse.json(
          { success: false, message: "Admin access required" },
          { status: 403 },
        ),
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return noStore(
        NextResponse.json(
          { success: false, message: "Invalid JSON body" },
          { status: 400 },
        ),
      );
    }

    const validation = bulkFlashSaleSchema.safeParse(body);
    if (!validation.success) {
      return noStore(
        NextResponse.json(
          {
            success: false,
            message: "Validation failed",
            errors: validation.error.flatten(),
          },
          { status: 400 },
        ),
      );
    }

    const result = await bulkUpdateProductFlashSale(
      validation.data.productIds,
      validation.data.isFlashSale,
      user.id,
      request,
    );

    return noStore(
      NextResponse.json({
        success: true,
        message: validation.data.isFlashSale
          ? "Selected products added to Flash Sale."
          : "Selected products removed from Flash Sale.",
        data: result,
      }),
    );
  } catch (error) {
    return noStore(
      apiErrorResponse(error, error instanceof ProductError ? error : undefined),
    );
  }
}
