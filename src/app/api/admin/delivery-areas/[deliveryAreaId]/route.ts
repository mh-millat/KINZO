
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";

import {
  getAuthenticatedUser,
  hasAdminAccess,
} from "@/lib/auth/auth-guard.service";

import {
  updateDeliveryArea,
  DeliveryAreaError,
} from "@/lib/shipping/delivery-area.service";

import { updateDeliveryAreaSchema } from "@/lib/shipping/delivery-area-validation.schema";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ deliveryAreaId: string }>;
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

    const { deliveryAreaId } = await context.params;

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const validation = updateDeliveryAreaSchema.safeParse(body);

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

    const area = await updateDeliveryArea(
      deliveryAreaId,
      validation.data
    );

    return NextResponse.json({
      success: true,
      message: "Delivery area updated successfully",
      data: area,
    });
  } catch (error) {
    return apiErrorResponse(error, error instanceof DeliveryAreaError ? error : undefined);
  }
}



