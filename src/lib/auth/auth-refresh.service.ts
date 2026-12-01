import "server-only";

import { getCollection } from "@/lib/database";
import {
  generateRefreshToken,
  hashRefreshToken,
  getRefreshTokenExpiry,
} from "@/lib/auth/auth-session.service";
import { createAccessToken } from "@/lib/auth/auth-token.service";
import { isUserRole } from "@/lib/auth/auth-role.service";

type RefreshSessionResult =
  | {
      success: true;
      accessToken: string;
      refreshToken: string;
      expiresAt: Date;
    }
  | {
      success: false;
      message: string;
    };

export async function refreshAuthSession(
  currentRefreshToken: string
): Promise<RefreshSessionResult> {
  if (!currentRefreshToken) {
    return { success: false, message: "Refresh token missing" };
  }

  const sessions = await getCollection("sessions");
  const users = await getCollection("users");

  const currentTokenHash = hashRefreshToken(currentRefreshToken);
  const now = new Date();

  const session = await sessions.findOne({
    refreshTokenHash: currentTokenHash,
    revokedAt: null,
    expiresAt: { $gt: now },
  });

  if (!session) {
    return { success: false, message: "Invalid or expired session" };
  }

  const user = await users.findOne({
    _id: session.userId,
  });

  if (!user || user.status !== "ACTIVE" || !isUserRole(user.role)) {
    await sessions.updateOne(
      { _id: session._id, refreshTokenHash: currentTokenHash },
      { $set: { revokedAt: now, updatedAt: now } }
    );

    return { success: false, message: "Account is not active" };
  }

  if (
    !Number.isSafeInteger(user.tokenVersion) ||
    user.tokenVersion < 0 ||
    !Number.isSafeInteger(session.tokenVersion) ||
    session.tokenVersion < 0 ||
    session.tokenVersion !== user.tokenVersion
  ) {
    await sessions.updateOne(
      { _id: session._id, refreshTokenHash: currentTokenHash },
      { $set: { revokedAt: now, updatedAt: now } }
    );

    return { success: false, message: "Session is no longer valid" };
  }

  const newRefreshToken = generateRefreshToken();
  const newRefreshTokenHash = hashRefreshToken(newRefreshToken);
  const newExpiresAt = getRefreshTokenExpiry();

  const accessToken = await createAccessToken({
    userId: session.userId.toString(),
    role: user.role,
    tokenVersion: user.tokenVersion,
  });

  const updateResult = await sessions.updateOne(
    {
      _id: session._id,
      tokenVersion: user.tokenVersion,
      refreshTokenHash: currentTokenHash,
      revokedAt: null,
      expiresAt: { $gt: now },
    },
    {
      $set: {
        refreshTokenHash: newRefreshTokenHash,
        expiresAt: newExpiresAt,
        updatedAt: now,
      },
    }
  );

  if (updateResult.matchedCount !== 1) {
    return {
      success: false,
      message: "Session already used or expired",
    };
  }

  return {
    success: true,
    accessToken,
    refreshToken: newRefreshToken,
    expiresAt: newExpiresAt,
  };
}
