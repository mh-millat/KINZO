import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { getStorefrontCategories } from "@/lib/store/storefront.service";

export const dynamic = "force-dynamic";

export async function GET() {
    try {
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
