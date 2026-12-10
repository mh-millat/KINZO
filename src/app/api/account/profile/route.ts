
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import {
  getAuthenticatedUser,
  hasRole,
} from "@/lib/auth/auth-guard.service";

import {
  profileUpdateSchema,
} from "@/lib/account/profile-update.schema";

import {
  getAccountProfile,
  updateAccountProfile,
  ProfileError,
} from "@/lib/account/profile.service";
import { logUserActivity, touchLatestSessionActivity } from "@/lib/activity/user-activity.service";

export const runtime = "nodejs";

function handleError(error: unknown) {
  return apiErrorResponse(error, error instanceof ProfileError ? error : undefined);
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    if (!hasRole(user, ["MEMBER", "ADMIN", "OWNER"])) {
      return NextResponse.json(
        { success: false, message: "Access denied" },
        { status: 403 }
      );
    }

    const profile = await getAccountProfile(user.id);

    return NextResponse.json({
      success: true,
      profile,
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    if (!hasRole(user, ["MEMBER", "ADMIN", "OWNER"])) {
      return NextResponse.json(
        { success: false, message: "Access denied" },
        { status: 403 }
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const validation = profileUpdateSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid profile information",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 422 }
      );
    }

    const profile = await updateAccountProfile(
      user.id,
      validation.data
    );

    await Promise.all([
      logUserActivity({
        userId: user.id,
        action: "PROFILE_UPDATED",
        category: "PROFILE",
        description: "Updated account profile details",
        path: "/profile",
        request,
      }),
      touchLatestSessionActivity(user.id),
    ]);

    return NextResponse.json({
      success: true,
      message: "Profile updated successfully",
      profile,
    });
  } catch (error) {
    return handleError(error);
  }
}


