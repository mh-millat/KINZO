import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { getActiveBrands } from "@/lib/brand/brand.service";
import {
  getCachedStorefrontData,
  STOREFRONT_CACHE_KEYS,
} from "@/lib/cache/storefront-cache.service";

export const runtime = "nodejs";

export async function GET() {
  try {
    const brands = await getCachedStorefrontData(
      STOREFRONT_CACHE_KEYS.BRANDS,
      60,
      () => getActiveBrands(),
    );

    return NextResponse.json(
      {
        success: true,
        data: brands,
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
