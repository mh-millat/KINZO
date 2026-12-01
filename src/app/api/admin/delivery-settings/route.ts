import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser, hasAdminAccess } from "@/lib/auth/auth-guard.service";
import { apiErrorResponse } from "@/lib/api-error";
import {
  getDeliverySettings,
  updateDeliverySettings,
} from "@/lib/shipping/delivery-settings.service";

export const runtime = "nodejs";

const settingsSchema = z.object({
  insideDhakaChargeMinor: z.number().int().min(0).max(100000000).safe(),
  outsideDhakaChargeMinor: z.number().int().min(0).max(100000000).safe(),
}).strict();

async function authorize(request: NextRequest) {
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

  return null;
}

export async function GET(request: NextRequest) {
  try {
    const denied = await authorize(request);
    if (denied) return denied;

    const data = await getDeliverySettings();

    return NextResponse.json({ success: true, data });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const denied = await authorize(request);
    if (denied) return denied;

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const validation = settingsSchema.safeParse(body);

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

    const data = await updateDeliverySettings(validation.data);

    return NextResponse.json({
      success: true,
      message: "Delivery charges updated successfully",
      data,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
