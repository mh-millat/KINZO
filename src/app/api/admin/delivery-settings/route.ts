import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getAuthenticatedUser,
  hasAdminAccess,
  hasOwnerRole,
} from "@/lib/auth/auth-guard.service";
import { apiErrorResponse } from "@/lib/api-error";
import {
  getDeliverySettings,
  updateDeliverySettings,
} from "@/lib/shipping/delivery-settings.service";

export const runtime = "nodejs";

const chargeSchema = z.number().int().min(0).max(100000000).safe();

const settingsSchema = z
  .object({
    insideDhakaChargeMinor: chargeSchema.optional(),
    outsideDhakaChargeMinor: chargeSchema.optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.insideDhakaChargeMinor !== undefined ||
      data.outsideDhakaChargeMinor !== undefined,
    "At least one delivery charge field is required"
  );

function noStoreJson(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}

async function authorizeRead(request: NextRequest) {
  const user = await getAuthenticatedUser(request);

  if (!user) {
    return {
      authorized: false as const,
      response: noStoreJson(
        { success: false, message: "Authentication required" },
        401
      ),
    };
  }

  if (!hasAdminAccess(user)) {
    return {
      authorized: false as const,
      response: noStoreJson(
        { success: false, message: "Admin access required" },
        403
      ),
    };
  }

  return { authorized: true as const, user };
}

async function authorizeOwner(request: NextRequest) {
  const user = await getAuthenticatedUser(request);

  if (!user) {
    return {
      authorized: false as const,
      response: noStoreJson(
        { success: false, message: "Authentication required" },
        401
      ),
    };
  }

  if (!hasOwnerRole(user)) {
    return {
      authorized: false as const,
      response: noStoreJson(
        { success: false, message: "Owner access required" },
        403
      ),
    };
  }

  return { authorized: true as const, user };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await authorizeRead(request);
    if (!auth.authorized) return auth.response;

    const data = await getDeliverySettings();

    return noStoreJson({ success: true, data });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await authorizeOwner(request);
    if (!auth.authorized) return auth.response;

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return noStoreJson(
        { success: false, message: "Invalid JSON body" },
        400
      );
    }

    const validation = settingsSchema.safeParse(body);

    if (!validation.success) {
      return noStoreJson(
        {
          success: false,
          message: "Validation failed",
          errors: validation.error.flatten(),
        },
        400
      );
    }

    const data = await updateDeliverySettings(validation.data, {
      actorUserId: auth.user.id,
      request,
    });

    return noStoreJson({
      success: true,
      message: "Delivery charges updated successfully",
      data,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
