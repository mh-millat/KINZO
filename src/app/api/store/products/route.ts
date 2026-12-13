import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { enforceRateLimit } from "@/lib/security/rate-limit.service";
import { getStorefrontCategories } from "@/lib/store/storefront.service";
import { getStorefrontProductListing } from "@/lib/store/storefront-listing.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    try {
        const rateLimited = await enforceRateLimit(request, {
            prefix: "kinzo:store:products",
            limit: 120,
            window: "1 m",
        });
        if (rateLimited) return rateLimited;

        const q = request.nextUrl.searchParams.get("q")?.trim();
        if (q) {
            const result = await getStorefrontProductListing({
                search: q,
                limit: 6,
            });
            return NextResponse.json(
                {
                    success: true,
                    data: { products: result.products },
                },
                {
                    headers: {
                        "Cache-Control": "public, max-age=10, s-maxage=20, stale-while-revalidate=60",
                    },
                },
            );
        }

        const categories = await getStorefrontCategories();

        return NextResponse.json(
            {
                success: true,
                data: { categories },
            },
            {
                headers: {
                    "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
                },
            },
        );
    } catch (error) {
        return apiErrorResponse(error);
    }
}
