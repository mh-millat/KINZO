import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import {
    getAuthenticatedUser,
    hasAdminAccess,
} from "@/lib/auth/auth-guard.service";
import {
    updateCategory,
    deleteCategory,
    CategoryError,
} from "@/lib/category/category.service";
import { updateCategorySchema } from "@/lib/category/category-validation.schema";

export const runtime = "nodejs";

type RouteContext = {
    params: Promise<{ categoryId: string }>;
};

function noStoreJson(body: unknown, status = 200) {
    return NextResponse.json(body, {
        status,
        headers: { "Cache-Control": "no-store, max-age=0" },
    });
}

function noStoreError(error: unknown) {
    const response = apiErrorResponse(
        error,
        error instanceof CategoryError ? error : undefined,
    );
    response.headers.set("Cache-Control", "no-store, max-age=0");
    return response;
}

async function authorizeAdmin(request: NextRequest) {
    const user = await getAuthenticatedUser(request);

    if (!user) {
        return {
            authorized: false as const,
            response: noStoreJson(
                { success: false, message: "Authentication required" },
                401,
            ),
        };
    }

    if (!hasAdminAccess(user)) {
        return {
            authorized: false as const,
            response: noStoreJson(
                { success: false, message: "Admin access required" },
                403,
            ),
        };
    }

    return { authorized: true as const, user };
}

export async function PATCH(
    request: NextRequest,
    context: RouteContext,
) {
    try {
        const auth = await authorizeAdmin(request);
        if (!auth.authorized) return auth.response;

        const { categoryId } = await context.params;

        let body: unknown;

        try {
            body = await request.json();
        } catch {
            return noStoreJson(
                { success: false, message: "Invalid JSON body" },
                400,
            );
        }

        const validation = updateCategorySchema.safeParse(body);

        if (!validation.success) {
            return noStoreJson(
                {
                    success: false,
                    message: "Validation failed",
                    errors: validation.error.flatten(),
                },
                400,
            );
        }

        const category = await updateCategory(
            categoryId,
            validation.data,
            auth.user.id,
            request,
        );

        return noStoreJson({
            success: true,
            message: "Category updated successfully",
            data: category,
        });
    } catch (error) {
        return noStoreError(error);
    }
}

export async function DELETE(
    request: NextRequest,
    context: RouteContext,
) {
    try {
        const auth = await authorizeAdmin(request);
        if (!auth.authorized) return auth.response;

        const { categoryId } = await context.params;

        const result = await deleteCategory(
            categoryId,
            auth.user.id,
            request,
        );

        return noStoreJson({
            success: true,
            message: "Category deleted successfully",
            data: result,
        });
    } catch (error) {
        return noStoreError(error);
    }
}
