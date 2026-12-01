import "server-only";

import { NextResponse } from "next/server";

type KnownApiError = Error & {
  statusCode: number;
};

export function apiErrorResponse(
  error: unknown,
  knownError?: KnownApiError
) {
  if (
    knownError &&
    Number.isInteger(knownError.statusCode) &&
    knownError.statusCode >= 400 &&
    knownError.statusCode <= 599
  ) {
    return NextResponse.json(
      { success: false, message: knownError.message },
      { status: knownError.statusCode, headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  }

  console.error("KINZO API error:", error);

  return NextResponse.json(
    { success: false, message: "Something went wrong. Please try again." },
    { status: 500, headers: { "Cache-Control": "private, no-store, max-age=0" } }
  );
}
