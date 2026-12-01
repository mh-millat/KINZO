import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/database";
import { logError } from "@/lib/observability/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = Date.now();

  try {
    const db = await connectMongo();
    await db.command({ ping: 1 });

    return NextResponse.json(
      {
        ok: true,
        status: "healthy",
        db: "connected",
        latencyMs: Date.now() - startedAt,
        uptimeSeconds: Math.floor(process.uptime()),
      },
      {
        status: 200,
        headers: { "Cache-Control": "private, no-store, max-age=0" },
      },
    );
  } catch (error) {
    logError("healthcheck_failed", error);

    return NextResponse.json(
      {
        ok: false,
        status: "unhealthy",
        db: "disconnected",
        latencyMs: Date.now() - startedAt,
      },
      {
        status: 503,
        headers: { "Cache-Control": "private, no-store, max-age=0" },
      },
    );
  }
}
