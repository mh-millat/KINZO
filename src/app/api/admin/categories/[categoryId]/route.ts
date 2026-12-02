import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import {
    getAuthenticatedUser,
    hasAdminAccess,
} from "@/lib/auth/auth-guard.service";
import {
    getCategoryById,
    updateCategory,
    deleteCategory,
    CategoryError,
} from "@/lib/category/category.service";
import { updateCategorySchema } from "@/lib/category/category-validation.schema";
import {
    ProductImageUploadError,
    verifyUploadedProductImage,
} from "@/lib/upload/cloudinary.service";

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
    const knownError =
        error instanceof CategoryError || error instanceof ProductImageUploadError
            ? error
            : undefined;
    const response = apiErrorResponse(error, knownError);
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

        const existing = await getCategoryById(categoryId);

        if (validation.data.imagePublicId && validation.data.imageUrl) {
            const imageUnchanged =
                validation.data.imagePublicId === existing.imagePublicId &&
                validation.data.imageUrl === existing.imageUrl;

            if (!imageUnchanged) {
                await verifyUploadedProductImage(
                    validation.data.imagePublicId,
                    validation.data.imageUrl,
                    auth.user.id,
                );
            }
        }

        if (validation.data.bannerPublicId && validation.data.bannerUrl) {
            const bannerUnchanged =
                validation.data.bannerPublicId === existing.bannerPublicId &&
                validation.data.bannerUrl === existing.bannerUrl;

            if (!bannerUnchanged) {
                await verifyUploadedProductImage(
                    validation.data.bannerPublicId,
                    validation.data.bannerUrl,
                    auth.user.id,
                );
            }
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
