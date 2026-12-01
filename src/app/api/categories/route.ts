
import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api-error";
import { getActiveCategories } from "@/lib/category/category.service";

export const runtime = "nodejs";

export async function GET() {
  try {
    const categories = await getActiveCategories();

    return NextResponse.json({
      success: true,
      data: categories,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

