import { NextResponse } from "next/server";
import { issueCaptcha } from "@/lib/captcha";

/** Issues a fresh signed captcha challenge for client-side refresh. */
export async function GET() {
  return NextResponse.json(issueCaptcha(), { headers: { "cache-control": "no-store" } });
}
