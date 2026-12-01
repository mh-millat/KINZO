import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { getAuthenticatedUser, hasAdminAccess } from "@/lib/auth/auth-guard.service";
import {
  ProductImageUploadError,
  verifyUploadedProductImage,
} from "@/lib/upload/cloudinary.service";
import {
  createHomepageBanner,
  getAdminBanners,
  HomepageManagementError,
} from "@/lib/admin/admin-homepage.service";
import { homepageBannerSchema } from "@/lib/admin/admin-homepage-validation.schema";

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
    return noStoreJson({ success: true, data: await getAdminBanners() });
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
      return noStoreJson({ success: false, message: "Invalid JSON body." }, 400);
    }

    const validation = homepageBannerSchema.safeParse(body);
    if (!validation.success) {
      return noStoreJson(
        {
          success: false,
          message: "Please check the banner details.",
          errors: validation.error.flatten(),
        },
        422,
      );
    }

    await verifyUploadedProductImage(
      validation.data.imagePublicId,
      validation.data.imageUrl,
      auth.user.id,
    );

    const banner = await createHomepageBanner(validation.data, {
      actorUserId: auth.user.id,
      request,
    });
    return noStoreJson(
      { success: true, message: "Banner created successfully.", data: banner },
      201,
    );
  } catch (error) {
    const knownError =
      error instanceof HomepageManagementError || error instanceof ProductImageUploadError
        ? error
        : undefined;
    return apiErrorResponse(error, knownError);
  }
}
