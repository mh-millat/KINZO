import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { getActiveDeliveryAreasGrouped } from "@/lib/shipping/delivery-area.service";
import {
  getCachedStorefrontData,
  STOREFRONT_CACHE_KEYS,
} from "@/lib/cache/storefront-cache.service";

export const runtime = "nodejs";

export async function GET() {
  try {
    const deliveryAreas = await getCachedStorefrontData(
      STOREFRONT_CACHE_KEYS.DELIVERY_AREAS,
      60,
      () => getActiveDeliveryAreasGrouped(),
    );

    return NextResponse.json(
      {
        success: true,
        data: deliveryAreas,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
