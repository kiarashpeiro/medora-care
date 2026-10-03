import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

/** Minimal public heartbeat — no infrastructure detail (no free recon).
 *  DB health surfaces only through the HTTP status code (503 = degraded). */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok" }, { headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ status: "degraded" }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
