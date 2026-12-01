import "server-only";

import { SignJWT, jwtVerify } from "jose";
import { env } from "@/lib/config/env";
import {
  isUserRole,
  type UserRole,
} from "@/lib/auth/auth-role.service";

export type AuthTokenPayload = {
  userId: string;
  role: UserRole;
  tokenVersion: number;
};

const secret = new TextEncoder().encode(env.AUTH_SECRET);

export async function createAccessToken(payload: {
  userId: string;
  role: string;
  tokenVersion: number;
}): Promise<string> {
  if (!isUserRole(payload.role)) {
    throw new Error("Cannot create access token with an invalid user role");
  }

  if (
    !Number.isSafeInteger(payload.tokenVersion) ||
    payload.tokenVersion < 0
  ) {
    throw new Error("Cannot create access token with an invalid token version");
  }

  return new SignJWT({
    role: payload.role,
    tokenVersion: payload.tokenVersion,
    type: "access",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime(env.AUTH_ACCESS_TOKEN_EXPIRES_IN)
    .sign(secret);
}

export async function verifyAccessToken(
  token: string
): Promise<AuthTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ["HS256"],
    });

    if (
      typeof payload.sub !== "string" ||
      !isUserRole(payload.role) ||
      payload.type !== "access" ||
      typeof payload.tokenVersion !== "number" ||
      !Number.isSafeInteger(payload.tokenVersion) ||
      payload.tokenVersion < 0
    ) {
      return null;
    }

    return {
      userId: payload.sub,
      role: payload.role,
      tokenVersion: payload.tokenVersion,
    };
  } catch {
    return null;
  }
}