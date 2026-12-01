import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { getAuthenticatedUser, hasOwnerRole } from "@/lib/auth/auth-guard.service";
import { getAdminAuditLogs } from "@/lib/admin/admin-audit.service";
import { adminAuditListSchema } from "@/lib/admin/admin-audit-validation.schema";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ success: false, message: "Authentication required" }, { status: 401 });
    }
    if (!hasOwnerRole(user)) {
      return NextResponse.json({ success: false, message: "Owner access required" }, { status: 403 });
    }

    const parsed = adminAuditListSchema.safeParse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: "Invalid audit filters", errors: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = await getAdminAuditLogs(parsed.data);
    return NextResponse.json(
      { success: true, data },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}