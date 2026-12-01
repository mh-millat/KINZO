
import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import {
  createRemoteJWKSet,
  jwtVerify,
} from "jose";

import { env } from "@/lib/config/env";
import { db } from "@/prisma/db";
import { hashPassword } from "@/lib/auth/auth-password.service";
import { createAccessToken } from "@/lib/auth/auth-token.service";
import {
  generateRefreshToken,
  hashRefreshToken,
  getRefreshTokenExpiry,
} from "@/lib/auth/auth-session.service";

export const runtime = "nodejs";

const ACCESS_TOKEN_MAX_AGE = 15 * 60;
const REFRESH_TOKEN_MAX_AGE = 7 * 24 * 60 * 60;

const GOOGLE_JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs")
);

function loginError(message: string) {
  return NextResponse.redirect(
    new URL(`/login?error=${message}`, env.NEXT_PUBLIC_APP_URL)
  );
}

function clearGoogleCookies(response: NextResponse) {
  const cookieOptions = {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/api/auth/google",
    maxAge: 0,
  };

  response.cookies.set("kinzo_google_state", "", cookieOptions);
  response.cookies.set("kinzo_google_nonce", "", cookieOptions);
  response.cookies.set("kinzo_google_verifier", "", cookieOptions);

  return response;
}

export async function GET(request: NextRequest) {
  try {
    const clientId = env.GOOGLE_CLIENT_ID;
    const clientSecret = env.GOOGLE_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      return loginError("google_not_configured");
    }

    const code = request.nextUrl.searchParams.get("code");
    const returnedState = request.nextUrl.searchParams.get("state");
    const googleError = request.nextUrl.searchParams.get("error");

    const savedState = request.cookies.get("kinzo_google_state")?.value;
    const nonce = request.cookies.get("kinzo_google_nonce")?.value;
    const codeVerifier = request.cookies.get("kinzo_google_verifier")?.value;

    if (googleError) {
      return clearGoogleCookies(loginError("google_cancelled"));
    }

    if (
      !code ||
      !returnedState ||
      !savedState ||
      returnedState !== savedState ||
      !nonce ||
      !codeVerifier
    ) {
      return clearGoogleCookies(loginError("google_invalid_request"));
    }

    const redirectUri = new URL(
      "/api/auth/google/callback",
      env.NEXT_PUBLIC_APP_URL
    ).toString();

    const tokenResponse = await fetch(
      "https://oauth2.googleapis.com/token",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
          code_verifier: codeVerifier,
        }),
        cache: "no-store",
      }
    );

    if (!tokenResponse.ok) {
      return clearGoogleCookies(loginError("google_token_failed"));
    }

    const tokenData: unknown = await tokenResponse.json();

    if (
      typeof tokenData !== "object" ||
      tokenData === null ||
      !("id_token" in tokenData) ||
      typeof tokenData.id_token !== "string"
    ) {
      return clearGoogleCookies(loginError("google_invalid_token"));
    }

    const { payload } = await jwtVerify(
      tokenData.id_token,
      GOOGLE_JWKS,
      {
        issuer: [
          "https://accounts.google.com",
          "accounts.google.com",
        ],
        audience: clientId,
        algorithms: ["RS256"],
      }
    );

    if (
      payload.nonce !== nonce ||
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      payload.email_verified !== true
    ) {
      return clearGoogleCookies(loginError("google_verification_failed"));
    }

    const email = payload.email.trim().toLowerCase();

    const fullName =
      typeof payload.name === "string"
        ? payload.name.trim()
        : "";

    const firstName =
      typeof payload.given_name === "string"
        ? payload.given_name.trim()
        : fullName.split(/\s+/)[0] || "Google";

    const lastName =
      typeof payload.family_name === "string"
        ? payload.family_name.trim()
        : fullName.split(/\s+/).slice(1).join(" ") || undefined;

    const avatarUrl =
      typeof payload.picture === "string"
        ? payload.picture
        : undefined;

    let user = await db.orm.users.where({ email }).first();

    if (user) {
      if (user.status !== "ACTIVE") {
        return clearGoogleCookies(loginError("account_unavailable"));
      }
    } else {
      const randomPassword = randomBytes(48).toString("base64url");
      const passwordHash = await hashPassword(randomPassword);

      try {
        user = await db.orm.users.create({
          email,
          passwordHash,
          firstName,
          ...(lastName ? { lastName } : {}),
          ...(avatarUrl ? { avatarUrl } : {}),
          role: "MEMBER",
        tokenVersion: 0,
          status: "ACTIVE",
          emailVerified: true,
          phoneVerified: false,
        });
      } catch (error) {
        if (
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === 11000
        ) {
          user = await db.orm.users.where({ email }).first();
        } else {
          throw error;
        }
      }

      if (!user || user.status !== "ACTIVE") {
        return clearGoogleCookies(loginError("account_unavailable"));
      }
    }

    const refreshToken = generateRefreshToken();

    await db.orm.sessions.create({
      userId: user.id,
        tokenVersion: user.tokenVersion,
      refreshTokenHash: hashRefreshToken(refreshToken),
      expiresAt: getRefreshTokenExpiry(),
      ipAddress:
        request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        null,
      userAgent: request.headers.get("user-agent") || null,
    });

    const accessToken = await createAccessToken({
      userId: user.id,
      role: user.role,
        tokenVersion: user.tokenVersion,
    });

    const response = NextResponse.redirect(
      new URL("/account/orders", env.NEXT_PUBLIC_APP_URL)
    );

    clearGoogleCookies(response);

    const cookieOptions = {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax" as const,
      path: "/",
    };

    response.cookies.set("kinzo_access", accessToken, {
      ...cookieOptions,
      maxAge: ACCESS_TOKEN_MAX_AGE,
    });

    response.cookies.set("kinzo_refresh", refreshToken, {
      ...cookieOptions,
      maxAge: REFRESH_TOKEN_MAX_AGE,
    });

    return response;
  } catch (error) {
    console.error("KINZO Google authentication error:", error);
    return clearGoogleCookies(loginError("google_login_failed"));
  }
}
