import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { registerSchema } from "@/lib/auth/auth-validation.schema";

import { hashPassword } from "@/lib/auth/auth-password.service";
import { createAccessToken } from "@/lib/auth/auth-token.service";
import {
    generateRefreshToken,
    hashRefreshToken,
    getRefreshTokenExpiry,
} from "@/lib/auth/auth-session.service";

import { db } from "@/prisma/db";
import { env } from "@/lib/config/env";
import { enforceRateLimit } from "@/lib/security/rate-limit.service";

export const runtime = "nodejs";

const ACCESS_TOKEN_MAX_AGE = 15 * 60;
const REFRESH_TOKEN_MAX_AGE = 7 * 24 * 60 * 60;


export async function POST(request: NextRequest) {
    try {
        const rateLimited = await enforceRateLimit(request, {
            prefix: "kinzo:auth:register",
            limit: 5,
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

        const validation = registerSchema.safeParse(body);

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

        const {
            firstName,
            lastName,
            email,
            password,
            phone,
        } = validation.data;

        const existingUser = await db.orm.users
            .where({ email })
            .first();

        if (existingUser) {
            return NextResponse.json(
                { success: false, message: "Email already registered" },
                { status: 409 }
            );
        }

        const passwordHash = await hashPassword(password);

        const user = await db.orm.users.create({
            email,
            passwordHash,
            firstName,
            ...(lastName ? { lastName } : {}),
            ...(phone ? { phone } : {}),
            role: "MEMBER",
            tokenVersion: 0,
            status: "ACTIVE",
            emailVerified: false,
            phoneVerified: false,
        });

        const refreshToken = generateRefreshToken();
        const refreshTokenHash = hashRefreshToken(refreshToken);
        const expiresAt = getRefreshTokenExpiry();

        const forwardedFor = request.headers.get("x-forwarded-for");
        const ipAddress =
            forwardedFor?.split(",")[0]?.trim() || null;

        const userAgent =
            request.headers.get("user-agent") || null;

        await db.orm.sessions.create({
            userId: user.id,
            tokenVersion: user.tokenVersion,
            refreshTokenHash,
            expiresAt,
            ipAddress,
            userAgent,
        });

        const accessToken = await createAccessToken({
            userId: user.id,
            role: user.role,
            tokenVersion: user.tokenVersion,
        });

        const response = NextResponse.json(
            {
                success: true,
                message: "Registration successful",
                user: {
                    id: user.id,
                    firstName: user.firstName,
                    lastName: user.lastName,
                    email: user.email,
                    role: user.role,
                },
            },
            { status: 201 }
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
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === 11000
        ) {
            return NextResponse.json(
                { success: false, message: "Email already registered" },
                { status: 409 }
            );
        }

        return apiErrorResponse(error);
    }
}


