
import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { getActiveBrands } from "@/lib/brand/brand.service";

export const runtime = "nodejs";

export async function GET() {
  try {
    const brands = await getActiveBrands();

    return NextResponse.json({
      success: true,
      data: brands,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

