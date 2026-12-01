import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { getAuthenticatedUser, hasAdminAccess } from "@/lib/auth/auth-guard.service";
import {
  deleteHomepageBanner,
  getAdminBannerById,
  updateHomepageBanner,
  HomepageManagementError,
} from "@/lib/admin/admin-homepage.service";
import { updateHomepageBannerSchema } from "@/lib/admin/admin-homepage-validation.schema";
import {
  ProductImageUploadError,
  verifyUploadedProductImage,
} from "@/lib/upload/cloudinary.service";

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

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ bannerId: string }> },
) {
  try {
    const auth = await authorize(request);
    if ("error" in auth) return auth.error;

    const { bannerId } = await params;
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return noStoreJson({ success: false, message: "Invalid JSON body." }, 400);
    }

    const validation = updateHomepageBannerSchema.safeParse(body);
    if (!validation.success || Object.keys(validation.data ?? {}).length === 0) {
      return noStoreJson(
        {
          success: false,
          message: "Please provide valid banner changes.",
          errors: validation.success ? undefined : validation.error.flatten(),
        },
        422,
      );
    }

    const existing = await getAdminBannerById(bannerId);

    if (validation.data.imagePublicId || validation.data.imageUrl) {
      if (!validation.data.imagePublicId || !validation.data.imageUrl) {
        return noStoreJson(
          { success: false, message: "Both image reference and URL are required." },
          422,
        );
      }

      const imageUnchanged =
        validation.data.imagePublicId === existing.imagePublicId &&
        validation.data.imageUrl === existing.imageUrl;

      if (!imageUnchanged) {
        await verifyUploadedProductImage(
          validation.data.imagePublicId,
          validation.data.imageUrl,
          auth.user.id,
        );
      }
    }

    const banner = await updateHomepageBanner(bannerId, validation.data, {
      actorUserId: auth.user.id,
      request,
    });
    return noStoreJson({ success: true, message: "Banner updated successfully.", data: banner });
  } catch (error) {
    const knownError =
      error instanceof HomepageManagementError || error instanceof ProductImageUploadError
        ? error
        : undefined;
    return apiErrorResponse(error, knownError);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ bannerId: string }> },
) {
  try {
    const auth = await authorize(request);
    if ("error" in auth) return auth.error;

    const { bannerId } = await params;
    await deleteHomepageBanner(bannerId, {
      actorUserId: auth.user.id,
      request,
    });
    return noStoreJson({ success: true, message: "Banner deleted successfully." });
  } catch (error) {
    return apiErrorResponse(error, error instanceof HomepageManagementError ? error : undefined);
  }
}
