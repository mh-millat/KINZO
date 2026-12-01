
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import { getAuthenticatedUser } from "@/lib/auth/auth-guard.service";
import {
    createSslCommerzSession,
    SslCommerzError,
} from "@/lib/payments/sslcommerz-session.service";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
    try {
        const user = await getAuthenticatedUser(request);

        if (!user || !["MEMBER", "ADMIN"].includes(user.role)) {
            return NextResponse.json(
                { success: false, message: "Authentication required" },
                { status: 401 }
            );
        }

        let body: unknown;

        try {
            body = await request.json();
        } catch {
            return NextResponse.json(
                { success: false, message: "Invalid request body" },
                { status: 400 }
            );
        }

        if (
            typeof body !== "object" ||
            body === null ||
            !("orderId" in body) ||
            typeof body.orderId !== "string" ||
            !/^[a-f\d]{24}$/i.test(body.orderId)
        ) {
            return NextResponse.json(
                {
                    success: false,
                    message: "A valid orderId is required",
                },
                { status: 400 }
            );
        }

        const session = await createSslCommerzSession(
            body.orderId,
            user.id
        );

        return NextResponse.json({
            success: true,
            message: "Payment session created",
            session,
        });
    } catch (error) {
        return apiErrorResponse(error, error instanceof SslCommerzError ? error : undefined);
    }
}

