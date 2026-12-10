
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { getAuthenticatedUser } from "@/lib/auth/auth-guard.service";
import { enforceRateLimit } from "@/lib/security/rate-limit.service";
import { CouponError } from "@/lib/coupon/coupon.service";
import { applyCoupon } from "@/lib/coupon/coupon-application.service";
import { applyCouponSchema } from "@/lib/coupon/coupon-validation.schema";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
    try {
        const user = await getAuthenticatedUser(request);

        if (
            !user ||
            !["MEMBER", "ADMIN", "OWNER"].includes(user.role)
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Unauthorized",
                },
                { status: 401 }
            );
        }

        const rateLimited = await enforceRateLimit(request, {
            prefix: "kinzo:cart:coupon",
            limit: 20,
            window: "10 m",
            identifier: `user:${user.id}`,
        });
        if (rateLimited) return rateLimited;

        let body: unknown;

        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid JSON body",
                },
                { status: 400 }
            );
        }

        const validation = applyCouponSchema.safeParse(body);

        if (!validation.success) {
            return NextResponse.json(
                {
                    success: false,
                    message:
                        validation.error.issues[0]?.message ??
                        "Invalid coupon data",
                },
                { status: 400 }
            );
        }

        const result = await applyCoupon(
            user.id,
            validation.data.code
        );

        return NextResponse.json({
            success: true,
            message: "Coupon applied successfully",
            result,
        });
    } catch (error) {
        return apiErrorResponse(error, error instanceof CouponError ? error : undefined);
    }
}


