
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import { loginSchema } from "@/lib/auth/auth-validation.schema";
import { verifyPassword } from "@/lib/auth/auth-password.service";
import { createAccessToken } from "@/lib/auth/auth-token.service";
import {
  generateRefreshToken,
  hashRefreshToken,
  getRefreshTokenExpiry,
} from "@/lib/auth/auth-session.service";

import { db } from "@/prisma/db";
import { env } from "@/lib/config/env";
import { enforceRateLimit } from "@/lib/security/rate-limit.service";
import {
  extractClientIp,
  logUserActivity,
  parseUserAgent,
  resolveIpLocation,
} from "@/lib/activity/user-activity.service";
import { getCollection } from "@/lib/database";
import { ObjectId } from "mongodb";

export const runtime = "nodejs";

const ACCESS_TOKEN_MAX_AGE = 15 * 60;
const REFRESH_TOKEN_MAX_AGE = 7 * 24 * 60 * 60;

export async function POST(request: NextRequest) {
  try {
    const rateLimited = await enforceRateLimit(request, {
      prefix: "kinzo:auth:login",
      limit: 10,
      window: "15 m",
    });
    if (rateLimited) return rateLimited;

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid request body" },
        { status: 400 }
      );
    }

    const validation = loginSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Validation failed",
          errors: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { email, password } = validation.data;

    const user = await db.orm.users.where({ email }).first();

    if (!user || user.status !== "ACTIVE") {
      return NextResponse.json(
        { success: false, message: "Invalid email or password" },
        { status: 401 }
      );
    }

    const passwordIsValid = await verifyPassword(
      password,
      user.passwordHash
    );

    if (!passwordIsValid) {
      return NextResponse.json(
        { success: false, message: "Invalid email or password" },
        { status: 401 }
      );
    }

    const refreshToken = generateRefreshToken();
    const refreshTokenHash = hashRefreshToken(refreshToken);
    const expiresAt = getRefreshTokenExpiry();
    const now = new Date();
    const ipAddress = extractClientIp(request);
    const userAgent = request.headers.get("user-agent") || null;
    const device = parseUserAgent(userAgent);
    const location = await resolveIpLocation(ipAddress, request.headers);

    await db.orm.sessions.create({
      userId: user.id,
      tokenVersion: user.tokenVersion,
      refreshTokenHash,
      expiresAt,
      ipAddress,
      country: location.country,
      city: location.city,
      region: location.region,
      locationSource: location.source,
      userAgent,
      deviceType: device.deviceType,
      browser: device.browser,
      os: device.os,
      lastActiveAt: now,
    });

    const usersCollection = await getCollection("users");
    await usersCollection.updateOne(
      { _id: new ObjectId(user.id) },
      { $set: { lastLoginAt: now, updatedAt: now } },
    );

    await logUserActivity({
      userId: user.id,
      action: "LOGIN",
      category: "AUTH",
      description: `Signed in from ${location.display} (${device.summary})`,
      path: "/login",
      request,
    });

    const accessToken = await createAccessToken({
      userId: user.id,
      role: user.role,
      tokenVersion: user.tokenVersion,
    });

    const response = NextResponse.json(
      {
        success: true,
        message: "Login successful",
        user: {
          id: user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          role: user.role,
        },
      },
      { status: 200 }
    );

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
    return apiErrorResponse(error);
  }
}


