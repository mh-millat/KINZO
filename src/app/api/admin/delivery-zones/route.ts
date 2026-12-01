
import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { getAuthenticatedUser, hasAdminAccess } from "@/lib/auth/auth-guard.service";
import {
  createDeliveryZone,
  getDeliveryZones,
  DeliveryZoneError,
} from "@/lib/shipping/delivery-zone.service";
import { createDeliveryZoneSchema } from "@/lib/shipping/delivery-zone-validation.schema";

export const runtime = "nodejs";

async function authorizeAdmin(request: NextRequest) {
  const user = await getAuthenticatedUser(request);

  if (!user) {
    return {
      authorized: false as const,
      response: NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 }
      ),
    };
  }

  if (!hasAdminAccess(user)) {
    return {
      authorized: false as const,
      response: NextResponse.json(
        { success: false, message: "Admin access required" },
        { status: 403 }
      ),
    };
  }

  return { authorized: true as const };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await authorizeAdmin(request);
    if (!auth.authorized) return auth.response;

    const zones = await getDeliveryZones();

    return NextResponse.json({
      success: true,
      data: zones,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
export async function POST(request: NextRequest) {
  try {
    const auth = await authorizeAdmin(request);
    if (!auth.authorized) return auth.response;

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const validation = createDeliveryZoneSchema.safeParse(body);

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

    const zone = await createDeliveryZone(validation.data);

    return NextResponse.json(
      {
        success: true,
        message: "Delivery zone created successfully",
        data: zone,
      },
      { status: 201 }
    );
  } catch (error) {
    return apiErrorResponse(error, error instanceof DeliveryZoneError ? error : undefined);
  }
}
