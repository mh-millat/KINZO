import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { getActiveCategories } from "@/lib/category/category.service";
import {
  getCachedStorefrontData,
  STOREFRONT_CACHE_KEYS,
} from "@/lib/cache/storefront-cache.service";

export const runtime = "nodejs";

export async function GET() {
  try {
    const categories = await getCachedStorefrontData(
      STOREFRONT_CACHE_KEYS.CATEGORIES,
      60,
      () => getActiveCategories(),
    );

    return NextResponse.json(
      {
        success: true,
        data: categories,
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
