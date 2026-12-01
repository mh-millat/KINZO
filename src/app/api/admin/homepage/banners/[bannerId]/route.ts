import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { getAuthenticatedUser, hasAdminAccess } from "@/lib/auth/auth-guard.service";
import {
  deleteHomepageBanner,
  updateHomepageBanner,
  HomepageManagementError,
} from "@/lib/admin/admin-homepage.service";
import { updateHomepageBannerSchema } from "@/lib/admin/admin-homepage-validation.schema";
import { verifyUploadedProductImage } from "@/lib/upload/cloudinary.service";

export const runtime = "nodejs";

async function authorize(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) return { error: NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 }) };
  if (!hasAdminAccess(user)) return { error: NextResponse.json({ success: false, message: "Admin access required." }, { status: 403 }) };
  return { user };
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ bannerId: string }> }) {
  try {
    const auth = await authorize(request);
    if ("error" in auth) return auth.error;

    const { bannerId } = await params;
    let body: unknown;
    try { body = await request.json(); } catch {
      return NextResponse.json({ success: false, message: "Invalid JSON body." }, { status: 400 });
    }

    const validation = updateHomepageBannerSchema.safeParse(body);
    if (!validation.success || Object.keys(validation.data ?? {}).length === 0) {
      return NextResponse.json({ success: false, message: "Please provide valid banner changes.", errors: validation.success ? undefined : validation.error.flatten() }, { status: 422 });
    }

    if (validation.data.imagePublicId || validation.data.imageUrl) {
      if (!validation.data.imagePublicId || !validation.data.imageUrl) {
        return NextResponse.json({ success: false, message: "Both image reference and URL are required." }, { status: 422 });
      }
      await verifyUploadedProductImage(validation.data.imagePublicId, validation.data.imageUrl, auth.user.id);
    }

    const banner = await updateHomepageBanner(bannerId, validation.data);
    return NextResponse.json({ success: true, message: "Banner updated successfully.", data: banner });
  } catch (error) {
    return apiErrorResponse(error, error instanceof HomepageManagementError ? error : undefined);
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ bannerId: string }> }) {
  try {
    const auth = await authorize(request);
    if ("error" in auth) return auth.error;
    const { bannerId } = await params;
    await deleteHomepageBanner(bannerId);
    return NextResponse.json({ success: true, message: "Banner deleted successfully." });
  } catch (error) {
    return apiErrorResponse(error, error instanceof HomepageManagementError ? error : undefined);
  }
}
