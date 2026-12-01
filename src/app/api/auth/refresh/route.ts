import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { refreshAuthSession } from "@/lib/auth/auth-refresh.service";
import { env } from "@/lib/config/env";
import { enforceRateLimit } from "@/lib/security/rate-limit.service";

export const runtime = "nodejs";

const ACCESS_TOKEN_MAX_AGE = 15 * 60;

export async function POST(request: NextRequest) {
  try {
    const rateLimited = await enforceRateLimit(request, {
      prefix: "kinzo:auth:refresh",
      limit: 30,
      window: "15 m",
    });
    if (rateLimited) return rateLimited;

    const currentRefreshToken =
      request.cookies.get("kinzo_refresh")?.value;

    if (!currentRefreshToken) {
      return NextResponse.json(
        { success: false, message: "Refresh token missing" },
        { status: 401 }
      );
    }

    const result = await refreshAuthSession(currentRefreshToken);

    if (!result.success) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: 401 }
      );
    }

    const response = NextResponse.json(
      {
        success: true,
        message: "Token refreshed successfully",
      },
      { status: 200 }
    );

    const cookieOptions = {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax" as const,
      path: "/",
    };

    response.cookies.set("kinzo_access", result.accessToken, {
      ...cookieOptions,
      maxAge: ACCESS_TOKEN_MAX_AGE,
    });

    response.cookies.set("kinzo_refresh", result.refreshToken, {
      ...cookieOptions,
      maxAge: Math.max(
        0,
        Math.floor((result.expiresAt.getTime() - Date.now()) / 1000)
      ),
    });

    return response;
  } catch (error) {
    return apiErrorResponse(error);
  }
}
