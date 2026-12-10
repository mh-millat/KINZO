import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth/auth-guard.service";
import {
  logUserActivity,
  touchLatestSessionActivity,
} from "@/lib/activity/user-activity.service";

export const runtime = "nodejs";

const activitySchema = z
  .object({
    action: z.enum(["PRODUCT_VIEW", "CATEGORY_VIEW", "SEARCH_QUERY"]),
    description: z.string().trim().min(1).max(240),
    path: z.string().trim().max(240).optional(),
  })
  .strict();

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json({ success: true, skipped: true });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid JSON body" },
      { status: 400 },
    );
  }

  const parsed = activitySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Invalid activity payload" },
      { status: 400 },
    );
  }

  await Promise.all([
    logUserActivity({
      userId: user.id,
      action: parsed.data.action,
      category: "BROWSE",
      description: parsed.data.description,
      path: parsed.data.path ?? null,
      request,
    }),
    touchLatestSessionActivity(user.id),
  ]);

  return NextResponse.json({ success: true });
}
