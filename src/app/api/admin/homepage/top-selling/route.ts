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

async function authorize(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 });
  if (!hasAdminAccess(user)) return NextResponse.json({ success: false, message: "Admin access required." }, { status: 403 });
  return null;
}

export async function GET(request: NextRequest) {
  try {
    const error = await authorize(request);
    if (error) return error;
    return NextResponse.json({ success: true, data: await getTopSellingProductIds() });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const error = await authorize(request);
    if (error) return error;

    let body: unknown;
    try { body = await request.json(); } catch {
      return NextResponse.json({ success: false, message: "Invalid JSON body." }, { status: 400 });
    }

    const validation = z.object({
      productIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).max(12),
    }).strict().safeParse(body);

    if (!validation.success || new Set(validation.data?.productIds ?? []).size !== (validation.data?.productIds.length ?? 0)) {
      return NextResponse.json({ success: false, message: "Select up to 12 unique published products.", errors: validation.success ? undefined : validation.error.flatten() }, { status: 422 });
    }

    const productIds = await saveTopSellingProducts(validation.data.productIds);
    return NextResponse.json({ success: true, message: "Top Selling products saved.", data: productIds });
  } catch (error) {
    return apiErrorResponse(error, error instanceof HomepageManagementError ? error : undefined);
  }
}

