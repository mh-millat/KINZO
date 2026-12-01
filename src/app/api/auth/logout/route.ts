
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import { getCollection } from "@/lib/database";
import { hashRefreshToken } from "@/lib/auth/auth-session.service";
import { env } from "@/lib/config/env";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const refreshToken = request.cookies.get("kinzo_refresh")?.value;

    if (refreshToken) {
      const sessions = await getCollection("sessions");
      const now = new Date();

      await sessions.updateOne(
        {
          refreshTokenHash: hashRefreshToken(refreshToken),
        },
        {
          $set: {
            revokedAt: now,
            updatedAt: now,
          },
        }
      );
    }

    const response = NextResponse.json(
      {
        success: true,
        message: "Logout successful",
      },
      { status: 200 }
    );

    const cookieOptions = {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax" as const,
      path: "/",
      maxAge: 0,
      expires: new Date(0),
    };

    response.cookies.set("kinzo_access", "", cookieOptions);
    response.cookies.set("kinzo_refresh", "", cookieOptions);

    return response;
  } catch (error) {
    return apiErrorResponse(error);
  }
}


