import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import {
    getAuthenticatedUser,
    hasAdminAccess,
} from "@/lib/auth/auth-guard.service";
import {
    createCategory,
    getActiveCategories,
    getCategories,
    CategoryError,
} from "@/lib/category/category.service";
import { createCategorySchema } from "@/lib/category/category-validation.schema";

export const runtime = "nodejs";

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

export async function GET(request: NextRequest) {
    try {
        const auth = await authorizeAdmin(request);
        if (!auth.authorized) return auth.response;

        const includeInactive =
            request.nextUrl.searchParams.get("includeInactive") === "true";

        const categories = includeInactive
            ? await getCategories()
            : await getActiveCategories();

        return noStoreJson({ success: true, data: categories });
    } catch (error) {
        return noStoreError(error);
    }
}

export async function POST(request: NextRequest) {
    try {
        const auth = await authorizeAdmin(request);
        if (!auth.authorized) return auth.response;

        let body: unknown;

        try {
            body = await request.json();
        } catch {
            return noStoreJson(
                { success: false, message: "Invalid JSON body" },
                400,
            );
        }

        const validation = createCategorySchema.safeParse(body);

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

        const category = await createCategory(
            validation.data,
            auth.user.id,
            request,
        );

        return noStoreJson(
            {
                success: true,
                message: "Category created successfully",
                data: category,
            },
            201,
        );
    } catch (error) {
        return noStoreError(error);
    }
}
