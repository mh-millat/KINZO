import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { getAuthenticatedUser, hasAdminAccess } from "@/lib/auth/auth-guard.service";
import {
  getTopSellingProductIds,
  saveTopSellingProducts,
  HomepageManagementError,
} from "@/lib/admin/admin-homepage.service";

export const runtime = "nodejs";

function noStoreJson(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}

async function authorize(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return {
      error: noStoreJson({ success: false, message: "Authentication required." }, 401),
    };
  }
  if (!hasAdminAccess(user)) {
    return {
      error: noStoreJson({ success: false, message: "Admin access required." }, 403),
    };
  }
  return { user };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await authorize(request);
    if ("error" in auth) return auth.error;
    return noStoreJson({ success: true, data: await getTopSellingProductIds() });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await authorize(request);
    if ("error" in auth) return auth.error;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return noStoreJson({ success: false, message: "Invalid JSON body." }, 400);
    }

    const validation = z
      .object({
        productIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).max(12),
      })
      .strict()
      .safeParse(body);

    if (
      !validation.success ||
      new Set(validation.data?.productIds ?? []).size !== (validation.data?.productIds.length ?? 0)
    ) {
      return noStoreJson(
        {
          success: false,
          message: "Select up to 12 unique published products.",
          errors: validation.success ? undefined : validation.error.flatten(),
        },
        422,
      );
    }

    const productIds = await saveTopSellingProducts(validation.data.productIds, {
      actorUserId: auth.user.id,
      request,
    });
    return noStoreJson({
      success: true,
      message: "Top Selling products saved.",
      data: productIds,
    });
  } catch (error) {
    return apiErrorResponse(error, error instanceof HomepageManagementError ? error : undefined);
  }
}
