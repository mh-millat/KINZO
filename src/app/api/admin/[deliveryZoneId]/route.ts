
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { getAuthenticatedUser, hasAdminAccess } from "@/lib/auth/auth-guard.service";
import {
  updateDeliveryZone,
  DeliveryZoneError,
} from "@/lib/shipping/delivery-zone.service";
import { updateDeliveryZoneSchema } from "@/lib/shipping/delivery-zone-validation.schema";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ deliveryZoneId: string }>;
};

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const user = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    if (!hasAdminAccess(user)) {
      return NextResponse.json(
        { success: false, message: "Admin access required" },
        { status: 403 }
      );
    }

    const { deliveryZoneId } = await context.params;

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const validation = updateDeliveryZoneSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Validation failed",
          errors: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    const zone = await updateDeliveryZone(
      deliveryZoneId,
      validation.data
    );

    return NextResponse.json({
      success: true,
      message: "Delivery zone updated successfully",
      data: zone,
    });
  } catch (error) {
    return apiErrorResponse(error, error instanceof DeliveryZoneError ? error : undefined);
  }
}




