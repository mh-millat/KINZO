import { NextRequest, NextResponse } from "next/server";
import { getDeliveryCharge } from "@/lib/shipping/delivery-settings.service";
import { isBangladeshDivision } from "@/lib/shipping/bangladesh-divisions";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const division = (request.nextUrl.searchParams.get("division") ?? request.nextUrl.searchParams.get("district"))?.trim();
  if (!division || !isBangladeshDivision(division)) {
    return NextResponse.json(
      { success: false, message: "Select one of the eight Bangladesh divisions to calculate delivery." },
      { status: 400 },
    );
  }

  const delivery = await getDeliveryCharge(division);
  return NextResponse.json({ success: true, division, delivery });
}
