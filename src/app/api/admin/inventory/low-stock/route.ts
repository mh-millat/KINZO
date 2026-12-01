
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import {
    getAuthenticatedUser,
    hasAdminAccess,
} from "@/lib/auth/auth-guard.service";

import {
    getLowStockInventory,
    InventoryError,
} from "@/lib/inventory/inventory.service";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
    try {
        const user = await getAuthenticatedUser(request);

        if (!user) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Authentication required",
                },
                { status: 401 },
            );
        }

        if (!hasAdminAccess(user)) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Admin access required",
                },
                { status: 403 },
            );
        }

        const result = await getLowStockInventory();

        return NextResponse.json({
            success: true,
            ...result,
        });
    } catch (error) {
        return apiErrorResponse(error, error instanceof InventoryError ? error : undefined);
    }
}



