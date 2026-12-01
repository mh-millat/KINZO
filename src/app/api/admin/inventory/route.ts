
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import {
    getAuthenticatedUser,
    hasAdminAccess,
} from "@/lib/auth/auth-guard.service";

import {
    getInventoryList,
    InventoryError,
} from "@/lib/inventory/inventory.service";

export const runtime = "nodejs";

async function authorizeAdmin(request: NextRequest) {
    const user = await getAuthenticatedUser(request);

    if (!user) {
        return {
            error: NextResponse.json(
                {
                    success: false,
                    message: "Authentication required",
                },
                { status: 401 },
            ),
        };
    }

    if (!hasAdminAccess(user)) {
        return {
            error: NextResponse.json(
                {
                    success: false,
                    message: "Admin access required",
                },
                { status: 403 },
            ),
        };
    }

    return { user };
}

export async function GET(request: NextRequest) {
    try {
        const auth = await authorizeAdmin(request);

        if (auth.error) return auth.error;

        const inventory = await getInventoryList();

        return NextResponse.json({
            success: true,
            count: inventory.length,
            data: inventory,
        });
    } catch (error) {
        return apiErrorResponse(error, error instanceof InventoryError ? error : undefined);
    }
}


