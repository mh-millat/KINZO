import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { apiErrorResponse } from "@/lib/api-error";
import { getCollection, runMongoTransaction } from "@/lib/database/mongodb";
import { getAuthenticatedUser } from "@/lib/auth/auth-guard.service";
import { hashRefreshToken } from "@/lib/auth/auth-session.service";
import { createAccessToken } from "@/lib/auth/auth-token.service";
import { env } from "@/lib/config/env";
import { logUserActivity } from "@/lib/activity/user-activity.service";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);
    const refreshToken = request.cookies.get("kinzo_refresh")?.value;

    if (!user || !refreshToken) {
      return NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    if (user.tokenVersion >= 2147483647) {
      return NextResponse.json(
        { success: false, message: "Account security version limit reached" },
        { status: 409 }
      );
    }

    const userId = new ObjectId(user.id);
    const currentRefreshTokenHash = hashRefreshToken(refreshToken);
    const now = new Date();
    const nextTokenVersion = user.tokenVersion + 1;

    const users = await getCollection("users");
    const sessions = await getCollection("sessions");

    await runMongoTransaction(async (session) => {
      const currentSession = await sessions.findOne(
        {
          userId,
          refreshTokenHash: currentRefreshTokenHash,
          tokenVersion: user.tokenVersion,
          revokedAt: null,
          expiresAt: { $gt: now },
        },
        { session }
      );

      if (!currentSession) {
        throw new Error("CURRENT_SESSION_INVALID");
      }

      const versionUpdate = await users.updateOne(
        {
          _id: userId,
          status: "ACTIVE",
          tokenVersion: user.tokenVersion,
        },
        {
          $set: {
            tokenVersion: nextTokenVersion,
            updatedAt: now,
          },
        },
        { session }
      );

      if (versionUpdate.matchedCount !== 1) {
        throw new Error("ACCOUNT_VERSION_CHANGED");
      }

      const currentSessionUpdate = await sessions.updateOne(
        {
          _id: currentSession._id,
          userId,
          refreshTokenHash: currentRefreshTokenHash,
          tokenVersion: user.tokenVersion,
          revokedAt: null,
          expiresAt: { $gt: now },
        },
        {
          $set: {
            tokenVersion: nextTokenVersion,
            updatedAt: now,
          },
        },
        { session }
      );

      if (currentSessionUpdate.matchedCount !== 1) {
        throw new Error("CURRENT_SESSION_UPDATE_FAILED");
      }

      await sessions.updateMany(
        {
          userId,
          _id: { $ne: currentSession._id },
          revokedAt: null,
        },
        {
          $set: {
            revokedAt: now,
            updatedAt: now,
          },
        },
        { session }
      );
    });

    const accessToken = await createAccessToken({
      userId: user.id,
      role: user.role,
      tokenVersion: nextTokenVersion,
    });

    const response = NextResponse.json(
      {
        success: true,
        message: "Logged out from other devices successfully",
      },
      { status: 200 }
    );

    await logUserActivity({
      userId: user.id,
      action: "LOGOUT_ALL_DEVICES",
      category: "AUTH",
      description: "Signed out all other active devices",
      path: "/account",
      request,
    });

    response.cookies.set("kinzo_access", accessToken, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 15 * 60,
    });

    return response;
  } catch (error) {
    return apiErrorResponse(error);
  }
}
