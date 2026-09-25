import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const res = NextResponse.redirect(new URL("/", request.url));
  res.cookies.set("mc_cookie_ok", "1", { maxAge: 60 * 60 * 24 * 365, path: "/", sameSite: "lax" });
  return res;
}
