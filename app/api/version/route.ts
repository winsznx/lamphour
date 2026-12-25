import { NextResponse } from "next/server";

/** The commit this deployment was built from, set at deploy time, so evidence can name the code it ran against. */
export function GET(): NextResponse {
  return NextResponse.json({ commit: process.env.LAMPHOUR_COMMIT ?? null }, { headers: { "Cache-Control": "no-store" } });
}
