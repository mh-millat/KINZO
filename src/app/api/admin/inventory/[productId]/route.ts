
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import {
    getAuthenticatedUser,
    hasAdminAccess,
} from "@/lib/auth/auth-guard.service";

import {
    inventoryAdjustmentSchema,
} from "@/lib/inventory/inventory-validation.schema";

import {
    adjustInventory,
    getInventoryByProduct,
    InventoryError,
} from "@/lib/inventory/inventory.service";

export const runtime = "nodejs";

type RouteContext = {
    params: Promise<{
        productId: string;
    }>;
};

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

function handleError(error: unknown) {
    return apiErrorResponse(
        error,
        error instanceof InventoryError ? error : undefined
    );
}

export async function GET(
    request: NextRequest,
    context: RouteContext,
) {
    try {
        const auth = await authorizeAdmin(request);

        if (auth.error) return auth.error;

        const { productId } = await context.params;

        const inventory = await getInventoryByProduct(productId);

        return NextResponse.json({
            success: true,
            data: inventory,
        });
    } catch (error) {
        return handleError(error);
    }
}

export async function PATCH(
    request: NextRequest,
    context: RouteContext,
) {
    try {
        const auth = await authorizeAdmin(request);

        if (auth.error) return auth.error;

        const { productId } = await context.params;

        const body: unknown = await request.json();

        const validation =
            inventoryAdjustmentSchema.safeParse(body);

        if (!validation.success) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Validation failed",
                    errors: validation.error.flatten(),
                },
                { status: 422 },
            );
        }

        const result = await adjustInventory(
            productId,
            auth.user.id,
            validation.data,
        );

        return NextResponse.json({
            success: true,
            message: "Inventory adjusted successfully",
            data: result,
        });
    } catch (error) {
        return handleError(error);
    }
}



