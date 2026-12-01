import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import { getActiveDeliveryAreasGrouped } from "@/lib/shipping/delivery-area.service";

export async function GET() {
  try {
    const deliveryAreas = await getActiveDeliveryAreasGrouped();

    return NextResponse.json(
      {
        success: true,
        data: deliveryAreas,
      },
      { status: 200 }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
