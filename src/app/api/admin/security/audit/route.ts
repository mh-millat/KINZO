import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { getAuthenticatedUser, hasOwnerRole } from "@/lib/auth/auth-guard.service";
import { getAdminAuditLogs } from "@/lib/admin/admin-audit.service";
import { adminAuditListSchema } from "@/lib/admin/admin-audit-validation.schema";

export const runtime = "nodejs";

function noStoreJson(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return noStoreJson({ success: false, message: "Authentication required" }, 401);
    }
    if (!hasOwnerRole(user)) {
      return noStoreJson({ success: false, message: "Owner access required" }, 403);
    }

    const parsed = adminAuditListSchema.safeParse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    if (!parsed.success) {
      return noStoreJson(
        { success: false, message: "Invalid audit filters", errors: parsed.error.flatten() },
        400
      );
    }

    const data = await getAdminAuditLogs(parsed.data);
    return noStoreJson({ success: true, data });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
