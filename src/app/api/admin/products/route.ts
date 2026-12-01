
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { verifyUploadedProductImage } from "@/lib/upload/cloudinary.service";

import {
    getAuthenticatedUser,
    hasAdminAccess,
} from "@/lib/auth/auth-guard.service";

import {
    createProductSchema,
} from "@/lib/product/product-validation.schema";

import {
    createProduct,
    getProducts,
    getPublishedProducts,
    ProductError,
} from "@/lib/product/product.service";

export const runtime = "nodejs";

async function authorizeAdmin(request: NextRequest) {
    const user = await getAuthenticatedUser(request);

    if (!user) {
        return {
            error: noStore(NextResponse.json(
                {
                    success: false,
                    message: "Authentication required",
                },
                { status: 401 }
            )),
        };
    }

    if (!hasAdminAccess(user)) {
        return {
            error: noStore(NextResponse.json(
                {
                    success: false,
                    message: "Admin access required",
                },
                { status: 403 }
            )),
        };
    }

    return { user };
}

function noStore(response: NextResponse) {
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    return response;
}

function handleError(error: unknown) {
    return noStore(apiErrorResponse(
        error,
        error instanceof ProductError ? error : undefined
    ));
}

export async function GET(request: NextRequest) {
    try {
        const auth = await authorizeAdmin(request);

        if (auth.error) return auth.error;

        const status = request.nextUrl.searchParams.get("status");
        const products = status === "PUBLISHED"
            ? await getPublishedProducts()
            : await getProducts();

        return noStore(NextResponse.json({
            success: true,
            count: products.length,
            data: products,
        }));
    } catch (error) {
        return handleError(error);
    }
}

export async function POST(request: NextRequest) {
    try {
        const auth = await authorizeAdmin(request);

        if (auth.error) return auth.error;

        let body: unknown;
        try {
            body = await request.json();
        } catch {
            return noStore(NextResponse.json(
                { success: false, message: "Invalid JSON body" },
                { status: 400 }
            ));
        }
        const validation = createProductSchema.safeParse(body);

        if (!validation.success) {
            return noStore(NextResponse.json(
                {
                    success: false,
                    message: "Validation failed",
                    errors: validation.error.flatten(),
                },
                { status: 422 }
            ));
        }

        for (const image of validation.data.images ?? []) {
            if (image.publicId) {
                await verifyUploadedProductImage(
                    image.publicId,
                    image.imageUrl,
                    auth.user.id
                );
            }
        }

        const product = await createProduct(validation.data, auth.user.id, request);

        return noStore(NextResponse.json(
            {
                success: true,
                message: "Product created successfully",
                data: product,
            },
            { status: 201 }
        ));
    } catch (error) {
        return handleError(error);
    }
}




