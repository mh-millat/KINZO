import { NextResponse } from "next/server";
import { getActiveCoupons } from "@/lib/coupon/active-coupons.service";

export const runtime = "nodejs";

export async function GET() {
  const coupons = await getActiveCoupons();
  return NextResponse.json({ success: true, coupons }, {
    headers: { "Cache-Control": "no-store" },
  });
}
