import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { getAuthenticatedUser, hasAdminAccess } from "@/lib/auth/auth-guard.service";
import { verifyUploadedProductImage } from "@/lib/upload/cloudinary.service";
import {
  createHomepageBanner,
  getAdminBanners,
  HomepageManagementError,
} from "@/lib/admin/admin-homepage.service";
import { homepageBannerSchema } from "@/lib/admin/admin-homepage-validation.schema";

export const runtime = "nodejs";

async function authorize(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return { error: NextResponse.json({ success: false, message: "Authentication required." }, { status: 401 }) };
  }
  if (!hasAdminAccess(user)) {
    return { error: NextResponse.json({ success: false, message: "Admin access required." }, { status: 403 }) };
  }
  return { user };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await authorize(request);
    if ("error" in auth) return auth.error;
    return NextResponse.json({ success: true, data: await getAdminBanners() });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await authorize(request);
    if ("error" in auth) return auth.error;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ success: false, message: "Invalid JSON body." }, { status: 400 });
    }

    const validation = homepageBannerSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ success: false, message: "Please check the banner details.", errors: validation.error.flatten() }, { status: 422 });
    }

    await verifyUploadedProductImage(
      validation.data.imagePublicId,
      validation.data.imageUrl,
      auth.user.id,
    );

    const banner = await createHomepageBanner(validation.data);
    return NextResponse.json({ success: true, message: "Banner created successfully.", data: banner }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, error instanceof HomepageManagementError ? error : undefined);
  }
}
